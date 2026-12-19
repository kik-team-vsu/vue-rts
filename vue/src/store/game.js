import { SCENARIOS, findScenarioById } from '@/game/scenarios'
import { DEFAULT_GOAL, DEFAULT_MODE, GAME_MODES, RESOURCE_NAMES, getAliveGroupsByMode, getEconomyWinner } from '@/game/modes'

// Партия: сценарий, режим игры, меню, пауза, время сценария и конец игры.
// Сами элементы карты лежат в сторе world, выбор игрока - в сторе selection.

const MUTATIONS = {
  SET_PAUSED: 'SET_PAUSED',
  SET_MODE: 'SET_MODE',
  SET_GOAL: 'SET_GOAL',
  START_SCENARIO: 'START_SCENARIO',
  OPEN_MENU: 'OPEN_MENU',
  ADVANCE_SCENARIO: 'ADVANCE_SCENARIO',
}

export default {
  namespaced: true,
  state () {
    return {
      started: false, // false - показываем меню
      paused: false,
      scenarioTime: 0,
      // События сценария по времени, которые ещё не наступили
      pendingEvents: [],
      scenarioId: SCENARIOS[0].id,
      // Режим игры из game/modes, от него зависит конец игры
      mode: DEFAULT_MODE,
      // Цель режима экономики: ресурс и сколько единиц набрать
      economyGoal: { ...DEFAULT_GOAL },
    }
  },
  getters: {
    getStarted: (state) => state.started,
    // Игра идёт, если сценарий выбран и игра не закончена
    isRunning: (state, getters) => state.started && !getters.isGameOver,
    getPaused: (state) => state.paused,
    getScenarioId: (state) => state.scenarioId,
    getMode: (state) => state.mode,
    getEconomyGoal: (state) => state.economyGoal,
    // Живые группы по правилу режима, юниты и здания берём из стора world
    getAliveGroups: (state, getters, rootState, rootGetters) =>
      getAliveGroupsByMode(state.mode, rootGetters['world/getUnits'], rootGetters['world/getObjects']),
    // Победитель: в экономике - кто набрал цель, в остальных режимах - единственная оставшаяся группа
    getWinner: (state, getters, rootState) => {
      if (state.mode === 'economy') {
        return getEconomyWinner(state.economyGoal, rootState.world.resources)
      }
      const alive = getters.getAliveGroups
      return alive.length === 1 ? alive[0] : null
    },
    isGameOver: (state, getters) => state.started &&
      (state.mode === 'economy' ? getters.getWinner !== null : getters.getAliveGroups.length <= 1),
  },
  mutations: {
    [MUTATIONS.SET_PAUSED]: (state, paused) => {
      state.paused = paused
    },
    [MUTATIONS.SET_MODE]: (state, mode) => {
      state.mode = mode
    },
    [MUTATIONS.SET_GOAL]: (state, goal) => {
      state.economyGoal = goal
    },
    [MUTATIONS.START_SCENARIO]: (state, scenario) => {
      state.paused = false
      state.started = true
      state.scenarioTime = 0
      state.pendingEvents = structuredClone(scenario.events)
      state.scenarioId = scenario.id
    },
    [MUTATIONS.OPEN_MENU]: (state) => {
      state.started = false
      state.paused = false
    },
    // Время сценария идёт вперёд, наступившие события убираются из очереди сценария
    [MUTATIONS.ADVANCE_SCENARIO]: (state, secondsPassed) => {
      state.scenarioTime += secondsPassed
      state.pendingEvents = state.pendingEvents.filter((e) => e.at > state.scenarioTime)
    },
    // Восстановление состояния из сохранения (слот)
    RESTORE: (state, saved) => {
      state.started = saved.started
      state.paused = saved.paused
      state.scenarioTime = saved.scenarioTime
      state.pendingEvents = saved.pendingEvents
      state.scenarioId = saved.scenarioId
      state.mode = saved.mode
      state.economyGoal = saved.economyGoal
    },
  },
  actions: {
    // Пауза: нажали - стоим, ещё раз - продолжаем
    togglePause: ({ state, commit, dispatch }) => {
      commit(MUTATIONS.SET_PAUSED, !state.paused)
      if (state.paused) {
        dispatch('construction/cancel', null, { root: true })
      }
    },
    // Выбрать режим игры в меню; если такого режима нет, ничего не делаем
    setMode: ({ commit }, mode) => {
      if (GAME_MODES.some((m) => m.id === mode)) {
        commit(MUTATIONS.SET_MODE, mode)
      }
    },
    // Цель экономики из меню: ресурс должен быть известен, количество - целое от 1 до 9999
    setEconomyGoal: ({ commit }, { resource, amount }) => {
      const count = Math.floor(Number(amount))
      if (resource in RESOURCE_NAMES && count >= 1 && count <= 9999) {
        commit(MUTATIONS.SET_GOAL, { resource, amount: count })
      }
    },
    // Запустить сценарий по id
    loadScenario: ({ commit, dispatch }, id) => {
      const scenario = findScenarioById(id)
      if (scenario) {
        dispatch('world/load', scenario, { root: true })
        dispatch('camera/centerOn', {x: 0, y: 0}, { root: true })
        dispatch('nations/load', scenario, { root: true })
        dispatch('stats/reset', null, { root: true })
        dispatch('selection/clear', null, { root: true })
        dispatch('events/clear', null, { root: true })
        dispatch('construction/cancel', null, { root: true })
        commit(MUTATIONS.START_SCENARIO, scenario)
        // туман войны: вся карта закрыта, открыт только стартовый обзор групп
        dispatch('fog/reset', null, { root: true })
      }
    },
    openMenu: ({ commit, dispatch }) => {
      commit(MUTATIONS.OPEN_MENU)
      dispatch('selection/clear', null, { root: true })
      dispatch('events/clear', null, { root: true })
      dispatch('construction/cancel', null, { root: true })
    },
    // События сценария (на паузе и в меню не идут): наступившие становятся событиями move в сторе events
    runScenarioEvents: ({ state, commit, dispatch, getters }, secondsPassed) => {
      if (!state.started || state.paused || getters.isGameOver) {
        return
      }
      const due = state.pendingEvents.filter((e) => e.at <= state.scenarioTime + secondsPassed)
      commit(MUTATIONS.ADVANCE_SCENARIO, secondsPassed)
      due.forEach((e) => dispatch('events/orderMove', { actorIds: [e.unitId], point: e.target }, { root: true }))
    },
  },
}