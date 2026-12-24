const PREFIX = 'vue-rts-save-'
const SLOT_COUNT = 5

const replacer = (key, value) => {
  if (value instanceof Map) {
    return { $map: [...value] }
  }
  return value instanceof Uint8Array ? { $bytes: [...value] } : value
}

const reviver = (key, value) => {
  if (value?.$map) {
    return new Map(value.$map)
  }
  return value?.$bytes ? Uint8Array.from(value.$bytes) : value
}

export default {
  namespaced: true,
  state: () => ({
    slots: [],
  }),
  mutations: {
    SET_SLOTS: (state, slots) => {
      state.slots = slots
    },
  },
  actions: {
    saveGame: ({ rootState }, slot) => {
      if (slot < 1 || slot > SLOT_COUNT) {
        return false
      }
      const { game, world, events, nations, stats, fog, camera } = rootState
      localStorage.setItem(PREFIX + slot, JSON.stringify({
        version: 1,
        timestamp: Date.now(),
        scenarioId: game.scenarioId,
        mode: game.mode,
        game,
        world,
        events,
        nations,
        stats,
        fog,
        camera: { x: camera.x, y: camera.y },
      }, replacer))
      return true
    },
    loadGame: ({ commit, dispatch }, slot) => {
      const raw = localStorage.getItem(PREFIX + slot)
      if (!raw) {
        return false
      }
      const data = JSON.parse(raw, reviver)
      dispatch('selection/clear', null, { root: true })
      dispatch('construction/cancel', null, { root: true })
      commit('game/RESTORE', data.game, { root: true })
      commit('world/RESTORE', data.world, { root: true })
      commit('events/RESTORE', data.events, { root: true })
      commit('nations/RESTORE', data.nations, { root: true })
      commit('stats/RESTORE', data.stats, { root: true })
      commit('fog/RESTORE', data.fog, { root: true })
      commit('camera/SET_POSITION', data.camera, { root: true })
      dispatch('engine/start', null, { root: true })
      return true
    },
    deleteSave: (_, slot) => localStorage.removeItem(PREFIX + slot),
    refreshSlots: ({ commit }) => {
      commit('SET_SLOTS', Array.from({ length: SLOT_COUNT }, (_, index) => {
        const slot = index + 1
        const raw = localStorage.getItem(PREFIX + slot)
        if (!raw) {
          return { slot, empty: true }
        }
        const { timestamp, scenarioId, mode } = JSON.parse(raw)
        return { slot, empty: false, timestamp, scenarioId, mode }
      }))
    },
  },
}
