import { UNIT_TYPES } from '@/game/config'
import { emptyStock } from '@/game/mining'

// Статистика партии по группам: сколько добыто ресурсов, сколько уничтожено юнитов и зданий.
// Данные пишут события игры (добыча, атака, removeDead), здесь только счётчики.

const MUTATIONS = {
  RESET: 'RESET',
  ADD_COLLECTED: 'ADD_COLLECTED',
  NOTE_HIT: 'NOTE_HIT',
  ADD_KILL: 'ADD_KILL',
}

const emptyRow = () => ({ collected: emptyStock(), killedUnits: 0, killedBuildings: 0 })

// Строка группы; если группы ещё нет, создаём
const rowOf = (state, group) => {
  if (!(group in state.groups)) state.groups[group] = emptyRow()
  return state.groups[group]
}

export default {
  namespaced: true,
  state () {
    return {
      // Счётчики по номерам групп
      groups: {},
      // Кто последним бил цель: id цели -> группа атакующего (по нему считаем, кто уничтожил)
      lastHit: {},
    }
  },
  getters: {
    getGroups: (state) => state.groups,
    // Группы по порядку номеров, для таблицы
    getRows: (state) => Object.keys(state.groups)
      .map(Number)
      .sort((a, b) => a - b)
      .map((group) => ({ group, ...state.groups[group] })),
  },
  mutations: {
    [MUTATIONS.RESET]: (state, groups) => {
      state.groups = {}
      state.lastHit = {}
      groups.forEach((group) => rowOf(state, group))
    },
    [MUTATIONS.ADD_COLLECTED]: (state, { group, type, amount }) => {
      const row = rowOf(state, group)
      if (type in row.collected) row.collected[type] += amount
    },
    [MUTATIONS.NOTE_HIT]: (state, { targetId, group }) => {
      state.lastHit[targetId] = group
    },
    [MUTATIONS.ADD_KILL]: (state, { group, isBuilding }) => {
      const row = rowOf(state, group)
      if (isBuilding) row.killedBuildings++
      else row.killedUnits++
    },
  },
  actions: {
    // Новая партия: счётчики с нуля для всех групп сценария
    reset: ({ commit, rootGetters }) => {
      commit(MUTATIONS.RESET, rootGetters['world/getAliveGroups'])
    },
    // Объект погиб от удара: засчитываем уничтожение той группе, что била последней
    recordKill: ({ state, commit }, target) => {
      const group = state.lastHit[target.id]
      if (group && group !== target.group) {
        commit(MUTATIONS.ADD_KILL, { group, isBuilding: !(target.type in UNIT_TYPES) })
      }
    },
  },
}
