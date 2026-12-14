import { PLAYER_GROUP, groupColor } from '@/game/config'
import { SCENARIOS } from '@/game/scenarios'
import { areEnemyNations, getScenarioNations } from '@/game/nations'

export default {
  namespaced: true,
  state: () => ({
    list: getScenarioNations(SCENARIOS[0]),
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
    areEnemies: (state, getters) => (first, second) =>
      !!getters.getById(first) && !!getters.getById(second) && areEnemyNations(first, second),
  },
  mutations: {
    SET_NATIONS: (state, nations) => {
      state.list = nations
    },
  },
  actions: {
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
