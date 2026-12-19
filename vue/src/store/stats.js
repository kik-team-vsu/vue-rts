import { UNIT_TYPES } from '@/game/config'


const MUTATIONS = {
  RESET: 'RESET',
  NOTE_HIT: 'NOTE_HIT',
  ADD_KILL: 'ADD_KILL',
  RESTORE: 'RESTORE',
}

const emptyRow = () => ({ killedUnits: 0, killedBuildings: 0 })

const rowOf = (state, group) => {
  if (!(group in state.groups)) {
    state.groups[group] = emptyRow()
  }
  return state.groups[group]
}

export default {
  namespaced: true,
  state () {
    return {
      groups: {},
      lastHit: {},
    }
  },
  getters: {
    getGroups: (state) => state.groups,
    getRows: (state, getters, rootState) => Object.keys(state.groups)
      .map(Number)
      .sort((a, b) => a - b)
      .map((group) => ({ group, ...state.groups[group], resources: rootState.world.resources[group] })),
  },
  mutations: {
    [MUTATIONS.RESET]: (state, groups) => {
      state.groups = {}
      state.lastHit = {}
      groups.forEach((group) => rowOf(state, group))
    },
    [MUTATIONS.NOTE_HIT]: (state, { targetId, group }) => {
      state.lastHit[targetId] = group
    },
    [MUTATIONS.ADD_KILL]: (state, { group, isBuilding }) => {
      const row = rowOf(state, group)
      if (isBuilding) {
        row.killedBuildings++
      }
      else row.killedUnits++
    },
    [MUTATIONS.RESTORE]: (state, saved) => {
      state.groups = saved.groups
      state.lastHit = saved.lastHit
    },
  },
  actions: {
    reset: ({ commit, rootGetters }) => {
      commit(MUTATIONS.RESET, rootGetters['world/getAliveGroups'])
    },
    recordKill: ({ state, commit }, target) => {
      const group = state.lastHit[target.id]
      if (group && group !== target.group) {
        commit(MUTATIONS.ADD_KILL, { group, isBuilding: !(target.type in UNIT_TYPES) })
      }
    },
  },
}