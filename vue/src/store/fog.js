import { markRaw, toRaw } from 'vue'
import { OBJECT_TYPES, PLAYER_GROUP, UNIT_TYPES } from '@/game/config'
import { createFogGrid, isAreaExplored, isAreaVisible, updateFogGrid, updateMemory } from '@/game/fog'
import { staticFootprint, unitFootprint } from '@/game/spatial'

const ensure = (items, group, create) => {
  if (!items[group]) {
    items[group] = create()
  }
  return items[group]
}

const track = (state) => state.version

const isVisible = (state, active, item, footprint) => {
  track(state)
  if (!active || item.group === state.viewer) {
    return true
  }
  const grid = state.grids[state.viewer]
  return !!grid && isAreaVisible(grid, footprint(item))
}

export default {
  namespaced: true,
  state: () => ({
    enabled: true,
    viewer: PLAYER_GROUP,
    version: 0,
    grids: markRaw({}),
    memory: markRaw({}),
  }),
  getters: {
    isEnabled: (state) => state.enabled,
    getViewer: (state) => state.viewer,
    getVersion: (state) => state.version,
    isActive: (state, getters, rootState) => state.enabled && rootState.game.started,
    getGrid: (state) => (group) => {
      track(state)
      return state.grids[group] ?? null
    },
    isUnitVisible: (state, getters) => (unit) => isVisible(state, getters.isActive, unit, unitFootprint),
    isObjectVisible: (state, getters) => (object) => isVisible(state, getters.isActive, object, staticFootprint),
    isObjectKnown: (state, getters) => (object) =>
      getters.isObjectVisible(object) || !!state.memory[state.viewer]?.has(object.id),
    isAreaExplored: (state, getters) => (group, area) => {
      track(state)
      if (!getters.isActive) {
        return true
      }
      const grid = state.grids[group]
      return !!grid && isAreaExplored(grid, area)
    },
    getDisplayObjects: (state, getters, rootState) => {
      track(state)
      const objects = rootState.world.objects
      if (!getters.isActive) {
        return objects
      }
      const grid = state.grids[state.viewer]
      const shown = objects.filter((object) =>
        object.group === state.viewer || (grid && isAreaVisible(grid, staticFootprint(object))))
      const shownIds = new Set(shown.map((object) => object.id))
      const remembered = [...state.memory[state.viewer] ?? []]
        .filter(([id]) => !shownIds.has(id))
        .map(([, snapshot]) => snapshot)
      return [...shown, ...remembered]
    },
  },
  mutations: {
    RESET: (state, groups) => {
      state.grids = markRaw({})
      state.memory = markRaw({})
      groups.forEach((group) => ensure(state.grids, group, createFogGrid))
      if (!groups.includes(state.viewer)) {
        state.viewer = PLAYER_GROUP
      }
      state.version++
    },
    UPDATE: (state, { objects, units, constructions }) => {
      const building = new Set(constructions.map((job) => job.objectId))
      const sources = {}
      for (const item of [...objects, ...units]) {
        if (item.group > 0) {
          ensure(sources, item.group, () => []).push(item)
        }
      }
      for (const group of new Set([...Object.keys(state.grids), ...Object.keys(sources)].map(Number))) {
        const grid = ensure(state.grids, group, createFogGrid)
        updateFogGrid(grid, sources[group] ?? [])
        updateMemory(ensure(state.memory, group, () => new Map()), grid, objects, staticFootprint, (object) => building.has(object.id))
      }
      state.version++
    },
    SET_ENABLED: (state, enabled) => {
      state.enabled = enabled
    },
    SET_VIEWER: (state, group) => {
      state.viewer = group
    },
    RESTORE: (state, saved) => {
      state.enabled = saved.enabled
      state.viewer = saved.viewer
      state.version = saved.version
      state.grids = markRaw(saved.grids)
      state.memory = markRaw(saved.memory)
    },
  },
  actions: {
    reset: ({ commit, dispatch, rootGetters }) => {
      commit('RESET', rootGetters['world/getAliveGroups'])
      dispatch('update')
      dispatch('focusViewer')
    },
    update: ({ getters, commit, dispatch, rootState, rootGetters }) => {
      const world = rootState.world
      commit('UPDATE', {
        objects: toRaw(world.objects),
        units: toRaw(world.units),
        constructions: toRaw(world.constructions),
      })
      if (!getters.isActive) {
        return
      }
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
      commit('SET_ENABLED', !!enabled)
    },
    setViewer: ({ state, commit, dispatch }, group) => {
      if (!Number.isInteger(group) || group <= 0 || group === state.viewer) {
        return
      }
      commit('SET_VIEWER', group)
      dispatch('selection/clear', null, { root: true })
      dispatch('focusViewer')
    },
    focusViewer: ({ state, dispatch, rootState }) => {
      const size = (o) => OBJECT_TYPES[o.type]?.width ?? 0
      const base = rootState.world.objects.filter((o) => o.group === state.viewer).sort((a, b) => size(b) - size(a))[0] ??
        rootState.world.units.find((u) => u.group === state.viewer)
      if (base) {
        dispatch('camera/centerOn', base.position, { root: true })
      }
    },
  },
}
