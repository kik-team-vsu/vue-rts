import { UNIT_TYPES } from '@/game/config'

const rowOf = (state, group) => {
  if (!(group in state.groups)) {
    state.groups[group] = { killedUnits: 0, killedBuildings: 0 }
  }
  return state.groups[group]
}

export default {
  namespaced: true,
  state: () => ({
    groups: {},
    lastHit: {},
  }),
  getters: {
    getRows: (state, getters, rootState) => Object.keys(state.groups)
      .map(Number)
      .sort((a, b) => a - b)
      .map((group) => ({ group, ...state.groups[group], resources: rootState.world.resources[group] })),
  },
  mutations: {
    RESET: (state, groups) => {
      state.groups = {}
      state.lastHit = {}
      groups.forEach((group) => rowOf(state, group))
    },
    NOTE_HIT: (state, { targetId, group }) => {
      state.lastHit[targetId] = group
    },
    ADD_KILL: (state, { group, isBuilding }) => {
      rowOf(state, group)[isBuilding ? 'killedBuildings' : 'killedUnits']++
    },
    RESTORE: (state, saved) => Object.assign(state, saved),
  },
  actions: {
    reset: ({ commit, rootGetters }) => {
      commit('RESET', rootGetters['world/getAliveGroups'])
    },
    recordKill: ({ state, commit }, target) => {
      const group = state.lastHit[target.id]
      if (group && group !== target.group) {
        commit('ADD_KILL', { group, isBuilding: !(target.type in UNIT_TYPES) })
      }
    },
  },
}
