import { PLAYER_GROUP, groupColor } from '@/game/config'
import { SCENARIOS } from '@/game/scenarios'
import { allianceDecision, getNationStrengths } from '@/game/diplomacy'
import { areEnemyNations, getScenarioNations } from '@/game/nations'

// Одна запись на пару независимо от того, кто предложил союз
const pairKey = (a, b) => a < b ? `${a}:${b}` : `${b}:${a}`

export default {
  namespaced: true,
  state: () => ({
    list: getScenarioNations(SCENARIOS[0]),
    alliances: {},
  }),
  getters: {
    getAll: (state) => state.list,
    getById: (state) => (id) => state.list.find((nation) => nation.id === id) ?? null,
    getName: (state, getters) => (id) => {
      if (id === 0) {
        return 'Нейтральные'
      }
      return getters.getById(id)?.name ?? `Нация ${id}`
    },
    getColor: (state, getters) => (id) => getters.getById(id)?.color ?? groupColor(id),
    getActive: (state, getters, rootState, rootGetters) =>
      state.list.filter((nation) => rootGetters['game/getAliveGroups'].includes(nation.id)),
    strengths: (state, getters, rootState) => getNationStrengths(rootState.world.units),
    getStrength: (state, getters) => (id) => getters.strengths[id] ?? 0,
    canNegotiate: (state, getters, rootState, rootGetters) => (from, to) =>
      rootGetters['game/isRunning'] && !rootGetters['game/getPaused'] && from !== to &&
      getters.getActive.some((nation) => nation.id === from) &&
      getters.getActive.some((nation) => nation.id === to),
    areAllies: (state) => (first, second) => !!state.alliances[pairKey(first, second)],
    areEnemies: (state, getters) => (first, second) =>
      !!getters.getById(first) && !!getters.getById(second) &&
      areEnemyNations(first, second) && !getters.areAllies(first, second),
  },
  mutations: {
    SET_NATIONS: (state, nations) => {
      state.list = nations
      state.alliances = {}
    },
    SET_ALLIANCE: (state, { from, to, allied }) => {
      const key = pairKey(from, to)
      if (allied) {
        state.alliances[key] = true
      } else {
        delete state.alliances[key]
      }
    },
    // Восстановление наций и альянсов из сохранения (слот)
    RESTORE: (state, saved) => {
      state.list = saved.list
      state.alliances = saved.alliances
    },
  },
  actions: {
    offerAlliance: ({ getters, commit, dispatch }, { from, to }) => {
      if (!getters.canNegotiate(from, to) || !getters.areEnemies(from, to)) {
        return 'unavailable'
      }
      const enemies = getters.getActive.filter((nation) => getters.areEnemies(to, nation.id))
      const decision = allianceDecision(
        getters.getStrength(from), getters.getStrength(to),
        enemies.map((nation) => getters.getStrength(nation.id)),
      )
      if (decision === 'accepted') {
        commit('SET_ALLIANCE', { from, to, allied: true })
        dispatch('events/stopAlliedAttacks', null, { root: true })
      }
      return decision
    },
    declareWar: ({ getters, commit }, { from, to }) => {
      if (!getters.canNegotiate(from, to) || !getters.areAllies(from, to)) {
        return 'unavailable'
      }
      commit('SET_ALLIANCE', { from, to, allied: false })
      return 'war'
    },
    load: ({ commit, dispatch }, scenario) => {
      const nations = getScenarioNations(scenario)
      commit('SET_NATIONS', nations)
      // Старый выбор строительства не должен переноситься в другой сценарий
      const group = nations.find((nation) => nation.id === PLAYER_GROUP)?.id ?? nations[0]?.id
      if (group !== undefined) {
        dispatch('construction/setGroup', group, { root: true })
      }
    },
  },
}