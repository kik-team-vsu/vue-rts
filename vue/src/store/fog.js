import { markRaw, toRaw } from 'vue'
import { OBJECT_TYPES, PLAYER_GROUP, UNIT_TYPES } from '@/game/config'
import { createFogGrid, isAreaExplored, isAreaVisible, updateFogGrid, updateMemory } from '@/game/fog'
import { staticFootprint, unitFootprint } from '@/game/spatial'

// Туман войны (логика - в game/fog.ts).
// У каждой группы своя сетка секций карты с флагами «разведано» и «видно сейчас» и своя память о зданиях.
// Показываем карту глазами группы viewer: свои юниты и здания видны всегда, чужие юниты - только в обзоре,
// чужие здания и месторождения - в обзоре или такими, какими их запомнили.
// Сетки и память - обычные (не реактивные) массивы: обновляются каждый кадр на месте,
// а компоненты подписываются на счётчик version

const MUTATIONS = {
  RESET: 'RESET',
  UPDATE: 'UPDATE',
  SET_ENABLED: 'SET_ENABLED',
  SET_VIEWER: 'SET_VIEWER',
}

const gridOf = (state, group) => {
  if (!state.grids[group]) {
    state.grids[group] = createFogGrid()
  }
  return state.grids[group]
}

// Подписка геттера на кадр тумана: сетки не реактивны, поэтому читаем счётчик кадров
const track = (state) => state.version

const memoryOf = (state, group) => {
  if (!state.memory[group]) {
    state.memory[group] = new Map()
  }
  return state.memory[group]
}

export default {
  namespaced: true,
  state () {
    return {
      enabled: true,
      viewer: PLAYER_GROUP,
      version: 0,
      grids: markRaw({}), // группа -> Uint8Array FOG_COLS × FOG_ROWS
      memory: markRaw({}), // группа -> Map(id объекта -> запомненный снимок)
    }
  },
  getters: {
    isEnabled: (state) => state.enabled,
    getViewer: (state) => state.viewer,
    getVersion: (state) => state.version,
    // Туман действует только в идущей партии: в меню видна вся карта
    isActive: (state, getters, rootState) => state.enabled && rootState.game.started,
    // Сетка группы (null - группа ещё ничего не видела); version - подписка на обновление
    getGrid: (state) => (group) => {
      track(state)
      return state.grids[group] ?? null
    },
    // Виден ли юнит группе viewer прямо сейчас
    isUnitVisible: (state, getters) => (unit) => {
      track(state)
      if (!getters.isActive || unit.group === state.viewer) {
        return true
      }
      const grid = state.grids[state.viewer]
      return !!grid && isAreaVisible(grid, unitFootprint(unit))
    },
    // Виден ли статичный объект группе viewer прямо сейчас (не по памяти)
    isObjectVisible: (state, getters) => (object) => {
      track(state)
      if (!getters.isActive || object.group === state.viewer) {
        return true
      }
      const grid = state.grids[state.viewer]
      return !!grid && isAreaVisible(grid, staticFootprint(object))
    },
    // Знает ли viewer об объекте: видит сейчас или помнит
    isObjectKnown: (state, getters) => (object) =>
      getters.isObjectVisible(object) || !!state.memory[state.viewer]?.has(object.id),
    // Участок целиком разведан группой (строить можно только на разведанной земле)
    isAreaExplored: (state, getters) => (group, area) => {
      track(state)
      if (!getters.isActive) {
        return true
      }
      const grid = state.grids[group]
      return !!grid && isAreaExplored(grid, area)
    },
    // Статичные объекты глазами viewer: видимые - живые объекты мира, остальные - запомненные снимки
    // с флагом fogged (снимок остаётся, даже если здание уже разрушено вне обзора)
    getDisplayObjects: (state, getters, rootState) => {
      track(state)
      const objects = rootState.world.objects
      if (!getters.isActive) {
        return objects
      }
      const viewer = state.viewer
      const grid = state.grids[viewer]
      const memory = state.memory[viewer]
      const result = []
      const shown = new Set()
      for (const object of objects) {
        if (object.group === viewer || (grid && isAreaVisible(grid, staticFootprint(object)))) {
          result.push(object)
          shown.add(object.id)
        }
      }
      for (const [id, snapshot] of memory ?? []) {
        if (!shown.has(id)) {
          result.push(snapshot)
        }
      }
      return result
    },
  },
  mutations: {
    // Новый сценарий: вся карта закрыта у всех групп
    [MUTATIONS.RESET]: (state, groups) => {
      state.grids = markRaw({})
      state.memory = markRaw({})
      groups.forEach((group) => gridOf(state, group))
      state.version++
    },
    // Кадр тумана: обзор всех групп по их юнитам и зданиям, затем память о статичных объектах
    [MUTATIONS.UPDATE]: (state, { objects, units, constructions }) => {
      const building = new Set(constructions.map((job) => job.objectId))
      const sources = new Map()
      for (const item of [...objects, ...units]) {
        if (item.group > 0) {
          if (!sources.has(item.group)) {
            sources.set(item.group, [])
          }
          sources.get(item.group).push(item)
        }
      }
      for (const group of new Set([...Object.keys(state.grids).map(Number), ...sources.keys()])) {
        const grid = gridOf(state, group)
        updateFogGrid(grid, sources.get(group) ?? [])
        updateMemory(memoryOf(state, group), grid, objects, staticFootprint, (object) => building.has(object.id))
      }
      state.version++
    },
    [MUTATIONS.SET_ENABLED]: (state, enabled) => {
      state.enabled = enabled
    },
    [MUTATIONS.SET_VIEWER]: (state, group) => {
      state.viewer = group
    },
  },
  actions: {
    // Вызывается при загрузке сценария: всё закрыто, сразу открываем стартовый обзор
    reset: ({ commit, dispatch, rootGetters }) => {
      commit(MUTATIONS.RESET, rootGetters['world/getAliveGroups'])
      dispatch('update')
      dispatch('focusViewer')
    },
    // Каждый кадр из engine/tick (только когда мир идёт)
    update: ({ getters, commit, dispatch, rootState, rootGetters }) => {
      const world = rootState.world
      commit(MUTATIONS.UPDATE, {
        objects: toRaw(world.objects),
        units: toRaw(world.units),
        constructions: toRaw(world.constructions),
      })
      if (!getters.isActive) {
        return
      }
      // выбранный чужой юнит или здание скрылись в тумане - снимаем выбор
      for (const id of rootGetters['selection/getSelectedIds']) {
        const item = rootGetters['world/getById'](id)
        if (item && item.group !== getters.getViewer) {
          const visible = item.type in UNIT_TYPES ? getters.isUnitVisible(item) : getters.isObjectVisible(item)
          if (!visible) {
            dispatch('selection/deselect', id, { root: true })
          }
        }
      }
    },
    setEnabled: ({ commit }, enabled) => {
      commit(MUTATIONS.SET_ENABLED, !!enabled)
    },
    // Смотреть на карту глазами другой группы; камера переезжает к её базе
    setViewer: ({ state, commit, dispatch }, group) => {
      if (!Number.isInteger(group) || group <= 0 || group === state.viewer) {
        return
      }
      commit(MUTATIONS.SET_VIEWER, group)
      dispatch('selection/clear', null, { root: true })
      dispatch('focusViewer')
    },
    // Камера на базу группы viewer: самое большое её здание, иначе первый юнит
    focusViewer: ({ state, dispatch, rootState }) => {
      const own = rootState.world.objects.filter((o) => o.group === state.viewer)
      const size = (o) => OBJECT_TYPES[o.type]?.width ?? 0
      const base = own.sort((a, b) => size(b) - size(a))[0] ??
        rootState.world.units.find((u) => u.group === state.viewer)
      if (base) {
        dispatch('camera/centerOn', base.position, { root: true })
      }
    },
  },
}
