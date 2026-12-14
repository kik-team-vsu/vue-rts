import { markRaw, toRaw } from 'vue'
import { OBJECT_TYPES, PLAYER_GROUP } from '@/game/config'
import { createFogGrid, isAreaVisible, updateFogGrid } from '@/game/fog'
import { staticFootprint, unitFootprint } from '@/game/spatial'

// Туман войны (логика - в game/fog.ts).
// У каждой группы своя сетка секций карты с флагами «разведано» и «видно сейчас».
// Показываем карту глазами группы viewer: свои юниты и здания видны всегда, чужие - только в обзоре.
// Сетки - обычные (не реактивные) массивы: обновляются каждый кадр на месте,
// а компоненты подписываются на счётчик version

const MUTATIONS = {
  RESET: 'RESET',
  UPDATE: 'UPDATE',
}

const gridOf = (state, group) => {
  if (!state.grids[group]) {
    state.grids[group] = createFogGrid()
  }
  return state.grids[group]
}

// Подписка геттера на кадр тумана: сетки не реактивны, поэтому читаем счётчик кадров
const track = (state) => state.version

export default {
  namespaced: true,
  state () {
    return {
      enabled: true,
      viewer: PLAYER_GROUP,
      version: 0,
      grids: markRaw({}), // группа -> Uint8Array FOG_COLS × FOG_ROWS
    }
  },
  getters: {
    isEnabled: (state) => state.enabled,
    getViewer: (state) => state.viewer,
    getVersion: (state) => state.version,
    // Туман действует только в идущей партии: в меню видна вся карта
    isActive: (state, getters, rootState) => state.enabled && rootState.game.started,
    // Сетка группы (null - группа ещё ничего не видела)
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
    // Виден ли статичный объект группе viewer прямо сейчас
    isObjectVisible: (state, getters) => (object) => {
      track(state)
      if (!getters.isActive || object.group === state.viewer) {
        return true
      }
      const grid = state.grids[state.viewer]
      return !!grid && isAreaVisible(grid, staticFootprint(object))
    },
    // Статичные объекты глазами viewer: свои и те, что сейчас в обзоре
    getDisplayObjects: (state, getters, rootState) => {
      track(state)
      const objects = rootState.world.objects
      if (!getters.isActive) {
        return objects
      }
      return objects.filter((object) => getters.isObjectVisible(object))
    },
  },
  mutations: {
    // Новый сценарий: вся карта закрыта у всех групп
    [MUTATIONS.RESET]: (state, groups) => {
      state.grids = markRaw({})
      groups.forEach((group) => gridOf(state, group))
      state.version++
    },
    // Кадр тумана: обзор всех групп по их юнитам и зданиям
    [MUTATIONS.UPDATE]: (state, { objects, units }) => {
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
        updateFogGrid(gridOf(state, group), sources.get(group) ?? [])
      }
      state.version++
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
    update: ({ commit, rootState }) => {
      commit(MUTATIONS.UPDATE, {
        objects: toRaw(rootState.world.objects),
        units: toRaw(rootState.world.units),
      })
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
