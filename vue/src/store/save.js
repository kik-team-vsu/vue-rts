import { markRaw } from 'vue'

const PREFIX = 'vue-rts-save-'
const SLOT_COUNT = 5

// Convertir Map -> Array pour JSON (fog.grids et fog.memory sont des Map markRaw)
function mapToArray(map) {
  if (!map) return []
  if (map instanceof Map) return Array.from(map.entries())
  return Object.entries(map)
}

// Convertir Array -> Map
function arrayToMap(arr) {
  if (!arr || !Array.isArray(arr)) return new Map()
  return new Map(arr)
}

function serializeFog(fogState) {
  const gridsMap = fogState.grids instanceof Map
    ? fogState.grids
    : new Map(Object.entries(fogState.grids ?? {}))
  const memoryMap = fogState.memory instanceof Map
    ? fogState.memory
    : new Map(Object.entries(fogState.memory ?? {}))
  return {
    enabled: fogState.enabled,
    viewer: fogState.viewer,
    version: fogState.version,
    grids: mapToArray(gridsMap),
    memory: mapToArray(memoryMap),
  }
}

function deserializeFog(saved) {
  const gridsMap = arrayToMap(saved.grids)
  const memoryMap = arrayToMap(saved.memory)
  const grids = {}
  for (const [key, val] of gridsMap) {
    grids[Number(key)] = val
  }
  const memory = {}
  for (const [key, val] of memoryMap) {
    const inner = val instanceof Map ? val : new Map(Object.entries(val ?? {}))
    memory[Number(key)] = inner
  }
  return {
    enabled: saved.enabled,
    viewer: saved.viewer,
    version: saved.version,
    grids: markRaw(grids),
    memory: markRaw(memory),
  }
}

export default {
  namespaced: true,
  state: () => ({
    slots: [],
  }),
  actions: {
    saveGame({ rootState }, slot) {
      if (slot < 1 || slot > SLOT_COUNT) return false
      const data = {
        version: 1,
        timestamp: Date.now(),
        scenarioId: rootState.game.scenarioId,
        mode: rootState.game.mode,
        game: JSON.parse(JSON.stringify(rootState.game)),
        world: JSON.parse(JSON.stringify(rootState.world)),
        events: JSON.parse(JSON.stringify(rootState.events)),
        nations: JSON.parse(JSON.stringify(rootState.nations)),
        stats: JSON.parse(JSON.stringify(rootState.stats)),
        fog: JSON.parse(JSON.stringify(serializeFog(rootState.fog))),
        camera: rootState.camera ? { position: { ...rootState.camera.position } } : null,
      }
      localStorage.setItem(PREFIX + slot, JSON.stringify(data))
      return true
    },

    loadGame({ commit, dispatch }, slot) {
      const raw = localStorage.getItem(PREFIX + slot)
      if (!raw) return false
      const data = JSON.parse(raw)
      dispatch('selection/clear', null, { root: true })
      dispatch('construction/cancel', null, { root: true })
      commit('game/RESTORE', data.game, { root: true })
      commit('world/RESTORE', data.world, { root: true })
      commit('events/RESTORE', data.events, { root: true })
      commit('nations/RESTORE', data.nations, { root: true })
      commit('stats/RESTORE', data.stats, { root: true })
      commit('fog/RESTORE', deserializeFog(data.fog), { root: true })
      dispatch('engine/start', null, { root: true })
      return true
    },

    deleteSave({ commit }, slot) {
      localStorage.removeItem(PREFIX + slot)
      commit('REFRESH_SLOTS')
    },

    refreshSlots({ commit }) {
      const slots = []
      for (let i = 1; i <= SLOT_COUNT; i++) {
        const raw = localStorage.getItem(PREFIX + i)
        if (raw) {
          const data = JSON.parse(raw)
          slots.push({
            slot: i,
            empty: false,
            timestamp: data.timestamp,
            scenarioId: data.scenarioId,
            mode: data.mode,
          })
        } else {
          slots.push({ slot: i, empty: true })
        }
      }
      commit('SET_SLOTS', slots)
    },
  },
  mutations: {
    SET_SLOTS(state, slots) {
      state.slots = slots
    },
    REFRESH_SLOTS() {},
  },
}