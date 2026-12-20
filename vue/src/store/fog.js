import { markRaw, toRaw } from 'vue'
import { OBJECT_TYPES, PLAYER_GROUP, UNIT_TYPES } from '@/game/config'
import { createFogGrid, isAreaExplored, isAreaVisible, updateFogGrid, updateMemory } from '@/game/fog'
import { staticFootprint, unitFootprint } from '@/game/spatial'

const MUTATIONS = {
  RESET: 'RESET',
  UPDATE: 'UPDATE',
  SET_ENABLED: 'SET_ENABLED',
  SET_VIEWER: 'SET_VIEWER',
  RESTORE: 'RESTORE',
}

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
    [MUTATIONS.RESET]: (state, groups) => {
      state.grids = markRaw({})
      state.memory = markRaw({})
      groups.forEach((group) => ensure(state.grids, group, createFogGrid))
      if (!groups.includes(state.viewer)) {
        state.viewer = PLAYER_GROUP
      }
      state.version++
    },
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
        const grid = ensure(state.grids, group, createFogGrid)
        updateFogGrid(grid, sources.get(group) ?? [])
        updateMemory(ensure(state.memory, group, () => new Map()), grid, objects, staticFootprint, (object) => building.has(object.id))
      }
      state.version++
    },
    [MUTATIONS.SET_ENABLED]: (state, enabled) => {
      state.enabled = enabled
    },
    [MUTATIONS.SET_VIEWER]: (state, group) => {
      state.viewer = group
    },
    [MUTATIONS.RESTORE]: (state, saved) => {
      state.enabled = saved.enabled
      state.viewer = saved.viewer
      state.version = saved.version
      state.grids = markRaw(saved.grids)
      state.memory = markRaw(saved.memory)
    },
  },
  actions: {
    reset: ({ commit, dispatch, rootGetters }) => {
      commit(MUTATIONS.RESET, rootGetters['world/getAliveGroups'])
      dispatch('update')
      dispatch('focusViewer')
    },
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
    setViewer: ({ state, commit, dispatch }, group) => {
      if (!Number.isInteger(group) || group <= 0 || group === state.viewer) {
        return
      }
      commit(MUTATIONS.SET_VIEWER, group)
      dispatch('selection/clear', null, { root: true })
      dispatch('focusViewer')
    },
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