import { MAP, OBJECT_TYPES, START_RESOURCES, UNIT_TYPES } from '@/game/config'
import { snapTo8Directions } from '@/game/coords'
import { SCENARIOS } from '@/game/scenarios'
import { getScenarioNations } from '@/game/nations'
import { advanceUnits, facingTo, orderUnit } from '@/game/movement'
import { getBuildingError, getBuildingType } from '@/game/building'
import { bridgesOf, buildTerrainMap, isFootprintTerrainPassable } from '@/game/terrain'
import { canAfford, mine, spend } from '@/game/mining'
import { exchangeQuote, isMarket, isResourceType } from '@/game/market'
import { aliveGroups } from '@/game/modes'
import { findNearestFreePosition, isAreaFree, staticFootprint, unitFootprint } from '@/game/spatial'

const findItem = (state, id) => state.objects.find((o) => o.id === id) ?? state.units.find((u) => u.id === id) ?? null

const withUnit = (state, id, update) => {
  const unit = state.units.find((u) => u.id === id)
  if (unit) {
    update(unit)
  }
}

const isKilled = (item) => item.hp !== undefined && item.hp <= 0
const isDepleted = (item) => item.amount !== undefined && item.amount <= 0

const fitsTerrain = (state, kind, object, area) =>
  isFootprintTerrainPassable(area, state.terrainMap,
    kind === 'unit' ? UNIT_TYPES[object.type].terrain : 'land', bridgesOf(state.objects))

const nextId = (objects, units) => Math.max(0, ...objects.map((object) => object.id), ...units.map((unit) => unit.id)) + 1

const canAddObject = (state, { kind, object }) => {
  if (kind === 'unit' && Object.hasOwn(UNIT_TYPES, object.type)) {
    const area = unitFootprint(object)
    return isAreaFree(state, area) && fitsTerrain(state, kind, object, area)
  }
  if (kind !== 'static' || !Object.hasOwn(OBJECT_TYPES, object.type)) {
    return false
  }
  const area = staticFootprint(object)
  return 'size' in OBJECT_TYPES[object.type]
    ? getBuildingError(state, area) === ''
    : isAreaFree(state, area) && fitsTerrain(state, kind, object, area)
}

const isActive = (rootState, rootGetters) => rootGetters['game/isRunning'] && !rootState.game.paused

const makeSpawnedUnit = (state, building, unitType) => {
  const unitStats = UNIT_TYPES[unitType]
  const offset = OBJECT_TYPES[building.type].width / 2 + unitStats.width / 2 + MAP.cell / 2
  const unit = {
    id: state.nextObjectId,
    type: unitType,
    group: building.group,
    hp: unitStats.maxHp,
    position: { x: building.position.x + offset, y: building.position.y + offset },
    target: null,
    facing: Math.PI / 4,
  }
  const position = findNearestFreePosition(state, unitFootprint(unit), {
    accept: (point) => fitsTerrain(state, 'unit', unit, unitFootprint({ ...unit, position: point })),
  })
  return position ? { ...unit, position } : null
}

export default {
  namespaced: true,
  state: () => ({
    objects: [],
    units: [],
    nextObjectId: 1,
    terrainMap: buildTerrainMap(SCENARIOS[0].terrain),
    production: [],
    constructions: [],
    resources: {},
  }),
  getters: {
    getObjects: (state) => state.objects,
    getUnits: (state) => state.units,
    getTerrainMap: (state) => state.terrainMap,
    getById: (state) => (id) => findItem(state, id),
    getResources: (state) => (group) => state.resources[group],
    getAliveGroups: (state) => aliveGroups([...state.objects, ...state.units]),
    getProductionByBuilding: (state) => (buildingId) =>
      state.production.find((job) => job.buildingId === buildingId) ?? null,
    getConstructionByObject: (state) => (objectId) =>
      state.constructions.find((job) => job.objectId === objectId) ?? null,
    countUnitsOfType: (state) => (group, unitType) =>
      state.units.filter((u) => u.group === group && u.type === unitType).length,
    countObjectsOfType: (state) => (group, objectType) =>
      state.objects.filter((o) => o.group === group && o.type === objectType).length,
  },
  mutations: {
    LOAD: (state, scenario) => {
      const cols = scenario.size ?? (MAP.width / MAP.cell)
      state.objects = structuredClone(scenario.objects).map((object) => {
        const type = OBJECT_TYPES[object.type]
        return type?.resource && object.amount === undefined ? { ...object, amount: type.resourceAmount } : object
      })
      state.units = structuredClone(scenario.units)
      state.nextObjectId = nextId(scenario.objects, scenario.units)
      state.terrainMap = buildTerrainMap(scenario.terrain, cols, cols)
      state.production = []
      state.constructions = []
      state.resources = {}
      for (const nation of getScenarioNations(scenario)) {
        state.resources[nation.id] = { ...START_RESOURCES, ...scenario.resources?.[nation.id] }
      }
    },
    ADD_OBJECT: (state, { kind, object }) => {
      const item = { ...object, position: { ...object.position } }
      if (kind === 'unit') {
        state.units.push({ ...item, target: null, path: null, blockedFor: 0 })
      } else {
        state.objects.push(item)
      }
      state.nextObjectId = Math.max(state.nextObjectId, item.id + 1)
    },
    REMOVE_OBJECT: (state, id) => {
      state.units = state.units.filter((u) => u.id !== id)
      state.objects = state.objects.filter((o) => o.id !== id)
    },
    SET_UNIT_TARGET: (state, { id, target, targetId, isAttacking, reserved = [] }) => withUnit(state, id, (unit) => {
      orderUnit(state, unit, target, reserved)
      unit.targetId = targetId ?? null
      unit.isAttacking = isAttacking ?? false
      unit.isMining = false
      unit.miningProgress = 0
    }),
    MOVE_UNITS: (state, secondsPassed) => {
      advanceUnits(state, secondsPassed)
    },
    APPLY_DAMAGE: (state, { targetId, damage }) => {
      const target = findItem(state, targetId)
      if (target) {
        target.hp -= damage
      }
    },
    STOP_UNIT: (state, id) => withUnit(state, id, (unit) => {
      unit.target = null
      unit.path = null
      const goal = findItem(state, unit.targetId)
      if (goal) {
        unit.facing = facingTo(unit, Math.atan2(goal.position.y - unit.position.y, goal.position.x - unit.position.x))
      }
    }),
    STOP_ATTACK: (state, id) => withUnit(state, id, (unit) => {
      unit.isAttacking = false
      unit.targetId = null
    }),
    STOP_MINING: (state, id) => withUnit(state, id, (unit) => {
      unit.isMining = false
      unit.miningProgress = 0
    }),
    WAIT_UNIT: (state, { id, secondsPassed }) => withUnit(state, id, (unit) => {
      unit.blockedFor = (unit.blockedFor ?? 0) + secondsPassed
    }),
    MINE_RESOURCE: (state, { unitId, depositId, secondsPassed }) => {
      const unit = state.units.find((u) => u.id === unitId)
      const deposit = state.objects.find((o) => o.id === depositId)
      if (!unit || !deposit) {
        return
      }
      mine(unit, deposit, secondsPassed)
      unit.isMining = deposit.amount > 0
      unit.facing = snapTo8Directions(Math.atan2(deposit.position.y - unit.position.y, deposit.position.x - unit.position.x))
    },
    STORE_CARGO: (state, id) => {
      const unit = state.units.find((u) => u.id === id)
      const stock = unit && state.resources[unit.group]
      if (!stock || !unit.cargo || !unit.cargoType) {
        return
      }
      stock[unit.cargoType] += unit.cargo
      unit.cargo = 0
      unit.cargoType = null
    },
    SPEND_RESOURCES: (state, { group, cost }) => {
      const stock = state.resources[group]
      if (stock && canAfford(stock, cost)) {
        spend(stock, cost)
      }
    },
    EXCHANGE_RESOURCES: (state, { group, from, to, give, receive }) => {
      const stock = state.resources[group]
      stock[from] -= give
      stock[to] += receive
    },
    START_PRODUCTION: (state, job) => {
      state.production.push({ ...job })
    },
    TICK_PRODUCTION: (state, secondsPassed) => {
      state.production.forEach((job) => {
        job.elapsed += secondsPassed
      })
    },
    REMOVE_PRODUCTION: (state, buildingId) => {
      state.production = state.production.filter((job) => job.buildingId !== buildingId)
    },
    START_CONSTRUCTION: (state, job) => {
      state.constructions.push({ ...job })
    },
    TICK_CONSTRUCTION: (state, secondsPassed) => {
      state.constructions.forEach((job) => {
        job.elapsed += secondsPassed
      })
    },
    REMOVE_CONSTRUCTION: (state, objectId) => {
      state.constructions = state.constructions.filter((job) => job.objectId !== objectId)
    },
    RESTORE: (state, saved) => Object.assign(state, saved),
  },
  actions: {
    load: ({ commit }, scenario) => {
      commit('LOAD', scenario)
    },
    addObject: ({ state, commit, rootState, rootGetters }, payload) => {
      if (!isActive(rootState, rootGetters) || !canAddObject(state, payload)) {
        return false
      }
      commit('ADD_OBJECT', payload)
      return true
    },
    spawnUnit: ({ state, commit, getters, rootGetters }, unitType) => {
      const building = rootGetters['selection/getSelected']
      const { cost, maxPerGroup, buildSeconds } = UNIT_TYPES[unitType]
      if (!building || !(getBuildingType(building.type)?.spawns ?? []).includes(unitType) ||
          getters.getProductionByBuilding(building.id) || getters.getConstructionByObject(building.id) ||
          getters.countUnitsOfType(building.group, unitType) >= maxPerGroup || !canAfford(state.resources[building.group], cost)) {
        return false
      }
      commit('START_PRODUCTION', { buildingId: building.id, unitType, elapsed: 0, duration: buildSeconds })
      commit('SPEND_RESOURCES', { group: building.group, cost })
      return true
    },
    exchangeResources: ({ state, commit, getters, rootState, rootGetters }, { marketId, from, to, amount } = {}) => {
      if (!isActive(rootState, rootGetters) || !isResourceType(from) || !isResourceType(to)) {
        return false
      }
      const market = state.objects.find((o) => o.id === marketId)
      if (!isMarket(market) || market.group <= 0 || getters.getConstructionByObject(market.id)) {
        return false
      }
      const stock = state.resources[market.group]
      const quote = exchangeQuote(from, to, amount)
      if (!stock || quote.receive <= 0 || stock[from] < quote.give) {
        return false
      }
      commit('EXCHANGE_RESOURCES', { group: market.group, from, to, give: quote.give, receive: quote.receive })
      return true
    },
    updateProduction: ({ state, commit, getters }, secondsPassed) => {
      commit('TICK_PRODUCTION', secondsPassed)
      for (const job of state.production.filter((item) => item.elapsed >= item.duration)) {
        const building = state.objects.find((o) => o.id === job.buildingId)
        if (getters.countUnitsOfType(building.group, job.unitType) < UNIT_TYPES[job.unitType].maxPerGroup) {
          const unit = makeSpawnedUnit(state, building, job.unitType)
          if (unit && canAddObject(state, { kind: 'unit', object: unit })) {
            commit('ADD_OBJECT', { kind: 'unit', object: unit })
            commit('REMOVE_PRODUCTION', job.buildingId)
          }
        }
      }
    },
    destroyObject: ({ commit, dispatch, rootGetters }, id) => {
      commit('REMOVE_OBJECT', id)
      commit('REMOVE_PRODUCTION', id)
      commit('REMOVE_CONSTRUCTION', id)
      dispatch('selection/deselect', id, { root: true })
      dispatch('events/cancelActor', id, { root: true })
      if (!rootGetters['game/isRunning']) {
        dispatch('construction/cancel', null, { root: true })
      }
    },
    startConstruction: ({ state, commit }, objectId) => {
      const object = state.objects.find((o) => o.id === objectId)
      const type = object ? getBuildingType(object.type) : null
      if (type) {
        commit('START_CONSTRUCTION', { objectId, elapsed: 0, duration: type.buildSeconds })
      }
    },
    updateConstruction: ({ state, commit }, secondsPassed) => {
      commit('TICK_CONSTRUCTION', secondsPassed)
      state.constructions
        .filter((job) => job.elapsed >= job.duration)
        .forEach((job) => commit('REMOVE_CONSTRUCTION', job.objectId))
    },
    destroySelectedUnits: ({ dispatch, rootGetters }) => {
      rootGetters['selection/getSelectedUnits'].forEach((unit) => dispatch('destroyObject', unit.id))
    },
    removeDead: ({ state, dispatch }) => {
      const dead = [...state.units, ...state.objects].filter((item) => isKilled(item) || isDepleted(item))
      dead.filter(isKilled).forEach((item) => dispatch('stats/recordKill', item, { root: true }))
      dead.forEach((item) => dispatch('destroyObject', item.id))
    },
    moveUnits: ({ state, commit }, secondsPassed) => {
      if (state.units.some((u) => u.target)) {
        commit('MOVE_UNITS', secondsPassed)
      }
    },
  },
}
