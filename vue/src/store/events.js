import { toRaw } from 'vue'
import { UNIT_TYPES } from '@/game/config'
import { ATTACK_RANGE, CLICK_RADIUS, attackRange, canAutoAttack, distanceToBuilding, isAttackableBuilding, nearestEnemy } from '@/game/combat'
import { MINING_RANGE, canMine, carryCapacity, isDeposit, nearestWarehouse, resourceOf } from '@/game/mining'
import { REPATH_SECONDS, clampUnitTarget } from '@/game/movement'
import { isInsideFootprint, unitFootprint } from '@/game/spatial'

const FORMATION_STEP = 40
const ROUTES_PER_TICK = 4

const samePoint = (a, b) => !!a && a.x === b.x && a.y === b.y

const orderedUnits = (rootGetters, actorIds) => !rootGetters['game/isRunning'] ? []
  : actorIds.map((id) => rootGetters['world/getById'](id)).filter((unit) => unit && unit.type in UNIT_TYPES)

const findClickTarget = (rootGetters, point, objectId) => {
  const objects = rootGetters['world/getObjects']
  const isUnitVisible = rootGetters['fog/isUnitVisible']
  const isObjectKnown = rootGetters['fog/isObjectKnown']
  const isUnderCursor = (unit) => Math.abs(unit.position.x - point.x) < CLICK_RADIUS && Math.abs(unit.position.y - point.y) < CLICK_RADIUS
  return rootGetters['world/getUnits'].find((u) => isUnitVisible(u) && isUnderCursor(u)) ??
    objects.find((o) => o.id === objectId && isDeposit(o) && isObjectKnown(o)) ??
    objects.find((o) => (isAttackableBuilding(o) || isDeposit(o)) && isObjectKnown(o) && isInsideFootprint(o, point))
}

const stopAttacking = (commit, unitId) => {
  commit('world/STOP_UNIT', unitId, { root: true })
  commit('world/STOP_ATTACK', unitId, { root: true })
}

const formationTargets = (units, point) => {
  const columns = Math.ceil(Math.sqrt(units.length))
  const rows = Math.ceil(units.length / columns)
  const spacing = Math.max(FORMATION_STEP, ...units.map((unit) => UNIT_TYPES[unit.type].width + 8))
  return units.map((unit, index) => {
    const column = index % columns
    const row = Math.floor(index / columns)
    return clampUnitTarget(unit, {
      x: point.x + (column - (columns - 1) / 2) * spacing,
      y: point.y + (row - (rows - 1) / 2) * spacing,
    })
  })
}

export default {
  namespaced: true,
  state: () => ({
    list: [],
    nextId: 1,
  }),
  getters: {
    getActive: (state) => state.list.filter((e) => e.status === 'active'),
    getCurrent: (state) => (actorId) => state.list.find((e) => e.actorId === actorId && e.status === 'active') ?? null,
    getByActor: (state) => (actorId) => {
      const events = state.list.filter((e) => e.actorId === actorId)
      const byId = new Map(events.map((e) => [e.id, e]))
      const referenced = new Set(events.map((e) => e.nextId))
      let event = events.find((e) => !referenced.has(e.id))
      const result = []
      while (event) {
        result.push(event)
        event = byId.get(event.nextId)
      }
      return result
    },
  },
  mutations: {
    ADD: (state, event) => {
      state.list.push({ ...event, id: state.nextId })
      state.nextId++
    },
    UPDATE: (state, { id, ...changes }) => {
      const event = state.list.find((e) => e.id === id)
      if (event) {
        Object.assign(event, changes)
      }
    },
    REMOVE: (state, id) => {
      state.list = state.list.filter((e) => e.id !== id)
    },
    REMOVE_BY_ACTOR: (state, actorId) => {
      state.list = state.list.filter((e) => e.actorId !== actorId)
    },
    CLEAR: (state) => {
      state.list = []
    },
    RESTORE: (state, saved) => Object.assign(state, saved),
  },
  actions: {
    stopAlliedAttacks: ({ state, rootGetters, commit, dispatch }) => {
      for (const event of state.list.filter((e) => e.type === 'attack')) {
        const unit = rootGetters['world/getById'](event.actorId)
        const target = rootGetters['world/getById'](event.targetId)
        if (unit && target && rootGetters['nations/areAllies'](unit.group, target.group)) {
          if (event.status === 'active') {
            stopAttacking(commit, unit.id)
            dispatch('complete', event.id)
          } else {
            const previous = state.list.find((item) => item.nextId === event.id)
            if (previous) {
              commit('UPDATE', { id: previous.id, nextId: event.nextId })
            }
            commit('REMOVE', event.id)
          }
        }
      }
    },
    create: ({ state, commit, getters }, { type, actorId, target = null, targetId = null, append = false }) => {
      const id = state.nextId
      if (!append) {
        commit('REMOVE_BY_ACTOR', actorId)
      }
      const queue = append ? getters.getByActor(actorId) : []
      const last = queue[queue.length - 1]
      commit('ADD', { type, actorId, target, targetId, status: last ? 'waiting' : 'active', started: false, nextId: null })
      if (last) {
        commit('UPDATE', { id: last.id, nextId: id })
      }
      return id
    },
    retargetMove: ({ getters, commit, dispatch, rootGetters }, { actorIds, point }) => {
      const units = orderedUnits(rootGetters, actorIds)
      if (!units.length) {
        return
      }
      const targets = formationTargets(units, point)
      units.forEach((unit, index) => {
        const queue = getters.getByActor(unit.id)
        const last = queue[queue.length - 1]
        if (last?.type === 'move') {
          commit('UPDATE', { id: last.id, target: targets[index], started: false })
        } else {
          dispatch('create', { type: 'move', actorId: unit.id, target: targets[index], append: true })
        }
      })
      dispatch('startPending')
    },
    orderByClick: ({ dispatch, rootGetters }, { actorIds, point, append = false, objectId = null }) => {
      const units = orderedUnits(rootGetters, actorIds)
      if (!units.length) {
        return
      }
      const target = findClickTarget(rootGetters, point, objectId)
      const mining = isDeposit(target)
      const canAct = (unit) => mining ? canMine(unit) : rootGetters['nations/areEnemies'](unit.group, target.group)
      const actors = target ? units.filter(canAct) : []
      const movers = units.filter((unit) => !actors.includes(unit))
      actors.forEach((unit) => {
        dispatch('create', { type: mining ? 'mining' : 'attack', actorId: unit.id, target: { ...target.position }, targetId: target.id, append })
      })
      formationTargets(movers, point).forEach((goal, index) => {
        dispatch('create', { type: 'move', actorId: movers[index].id, target: goal, append })
      })
      dispatch('startPending')
    },
    updateAutoAttack: ({ state, dispatch, rootGetters }) => {
      const units = toRaw(rootGetters['world/getUnits'])
      const busy = new Set(state.list.map((e) => e.actorId))
      for (const unit of units) {
        if (!busy.has(unit.id) && canAutoAttack(unit)) {
          const enemy = nearestEnemy(unit, units, rootGetters['nations/areEnemies'])
          if (enemy) {
            dispatch('create', { type: 'attack', actorId: unit.id, target: { ...enemy.position }, targetId: enemy.id })
          }
        }
      }
    },
    startPending: ({ getters, commit, dispatch, rootGetters }) => {
      const reserved = []
      for (const event of getters.getActive.filter((e) => !e.started).slice(0, ROUTES_PER_TICK)) {
        const unit = rootGetters['world/getById'](event.actorId)
        const target = rootGetters['world/getById'](event.targetId)
        if (event.type === 'attack' && (!unit || !target || !rootGetters['nations/areEnemies'](unit.group, target.group))) {
          stopAttacking(commit, event.actorId)
          dispatch('complete', event.id)
        } else {
          commit('world/SET_UNIT_TARGET', {
            id: event.actorId, target: event.target, targetId: event.targetId, isAttacking: event.type === 'attack', reserved,
          }, { root: true })
          commit('UPDATE', { id: event.id, started: true })
          if (unit?.target) {
            reserved.push({ ...unitFootprint(unit), position: unit.target })
          }
        }
      }
    },
    updateAttacks: ({ getters, commit, dispatch, rootGetters }, secondsPassed) => {
      for (const event of getters.getActive.filter((e) => e.type === 'attack')) {
        const unit = rootGetters['world/getById'](event.actorId)
        const target = rootGetters['world/getById'](event.targetId)
        const isUnitTarget = !!target && target.type in UNIT_TYPES
        const isBuildingTarget = !!target && isAttackableBuilding(target)
        if (!unit || !(isUnitTarget || isBuildingTarget) || !rootGetters['nations/areEnemies'](unit.group, target.group)) {
          if (unit) {
            stopAttacking(commit, unit.id)
          }
          dispatch('complete', event.id)
        } else {
          const inRange = isUnitTarget
            ? Math.hypot(unit.position.x - target.position.x, unit.position.y - target.position.y) <= attackRange(unit, target)
            : distanceToBuilding(unit, target) <= ATTACK_RANGE
          if (inRange) {
            if (unit.target) {
              commit('world/STOP_UNIT', unit.id, { root: true })
            }
            const stats = UNIT_TYPES[unit.type]
            commit('world/APPLY_DAMAGE', { targetId: target.id, damage: stats.strength * stats.attackSpeed * secondsPassed }, { root: true })
            commit('stats/NOTE_HIT', { targetId: target.id, group: unit.group }, { root: true })
          } else if (!event.target || Math.hypot(target.position.x - event.target.x, target.position.y - event.target.y) > ATTACK_RANGE) {
            commit('UPDATE', { id: event.id, target: { ...target.position } })
            commit('world/SET_UNIT_TARGET', { id: unit.id, target: { ...target.position }, targetId: target.id, isAttacking: true }, { root: true })
          }
        }
      }
    },
    updateMining: ({ getters, commit, dispatch, rootGetters }, secondsPassed) => {
      const objects = rootGetters['world/getObjects']
      const isBuilt = (object) => !rootGetters['world/getConstructionByObject'](object.id)
      for (const event of getters.getActive.filter((e) => e.type === 'mining' && e.started)) {
        const unit = rootGetters['world/getById'](event.actorId)
        const deposit = rootGetters['world/getById'](event.targetId)
        const depleted = !isDeposit(deposit)
        if (!unit || (depleted && !unit.cargo)) {
          if (unit) {
            commit('world/STOP_MINING', unit.id, { root: true })
          }
          dispatch('complete', event.id)
        } else {
          const delivering = unit.cargo > 0 &&
            (depleted || unit.cargo >= carryCapacity(unit) || unit.cargoType !== resourceOf(deposit))
          const goal = delivering ? nearestWarehouse(objects, unit, isBuilt) : deposit
          if (!goal || distanceToBuilding(unit, goal) <= MINING_RANGE) {
            if (unit.target) {
              commit('world/STOP_UNIT', unit.id, { root: true })
            }
            if (!goal) {
              commit('world/STOP_MINING', unit.id, { root: true })
            } else if (delivering) {
              commit('world/STORE_CARGO', unit.id, { root: true })
            } else {
              commit('world/MINE_RESOURCE', { unitId: unit.id, depositId: deposit.id, secondsPassed }, { root: true })
            }
          } else if (!samePoint(event.target, goal.position)) {
            commit('UPDATE', { id: event.id, target: { ...goal.position } })
            commit('world/SET_UNIT_TARGET', { id: unit.id, target: { ...goal.position } }, { root: true })
          } else if (!unit.target) {
            commit('world/WAIT_UNIT', { id: unit.id, secondsPassed }, { root: true })
            if ((unit.blockedFor ?? 0) + secondsPassed >= REPATH_SECONDS) {
              commit('world/SET_UNIT_TARGET', { id: unit.id, target: { ...goal.position } }, { root: true })
            }
          }
        }
      }
    },
    finishArrived: ({ getters, dispatch, rootGetters }) => {
      const arrived = getters.getActive.filter((e) => e.type === 'move' && e.started && !rootGetters['world/getById'](e.actorId)?.target)
      arrived.forEach((event) => dispatch('complete', event.id))
      if (arrived.length) {
        dispatch('startPending')
      }
    },
    complete: ({ state, commit }, id) => {
      const event = state.list.find((e) => e.id === id)
      if (!event) {
        return
      }
      commit('REMOVE', id)
      if (event.nextId !== null) {
        commit('UPDATE', { id: event.nextId, status: 'active' })
      }
    },
    cancelActor: ({ commit }, actorId) => commit('REMOVE_BY_ACTOR', actorId),
    clear: ({ commit }) => commit('CLEAR'),
  },
}
