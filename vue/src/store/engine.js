// Игровой цикл: раз в кадр (requestAnimationFrame) считаем следующий кадр.
// Компонент игры только запускает (engine/start) и останавливает (engine/stop) цикл.
// Пауза хранится в сторе game (game/togglePause): на паузе кадр мира не считается, камера работает.

const MUTATIONS = {
  SET_RUNNING: 'SET_RUNNING',
}

const MILLIS_IN_SECOND = 1000
const MAX_FRAME_SECONDS = 0.1

let frameId = 0
let lastTime = 0

export default {
  namespaced: true,
  state () {
    return {
      running: false,
    }
  },
  getters: {
    isRunning: (state) => state.running,
  },
  mutations: {
    [MUTATIONS.SET_RUNNING]: (state, running) => {
      state.running = running
    },
  },
  actions: {
    start: ({ state, commit, dispatch }) => {
      if (state.running) {
        return
      }
      commit(MUTATIONS.SET_RUNNING, true)
      lastTime = performance.now()
      const frame = (now) => {
        const secondsPassed = Math.min((now - lastTime) / MILLIS_IN_SECOND, MAX_FRAME_SECONDS)
        lastTime = now
        dispatch('tick', secondsPassed)
        frameId = requestAnimationFrame(frame)
      }
      frameId = requestAnimationFrame(frame)
    },
    stop: ({ commit }) => {
      cancelAnimationFrame(frameId)
      frameId = 0
      commit(MUTATIONS.SET_RUNNING, false)
    },
    tick: ({ dispatch, rootState, rootGetters }, secondsPassed) => {
      dispatch('camera/update', secondsPassed, { root: true })
      if (!rootGetters['game/isRunning'] || rootState.game.paused) {
        return
      }
      dispatch('game/runScenarioEvents', secondsPassed, { root: true })
      dispatch('events/updateAutoAttack', null, { root: true })
      dispatch('events/startPending', null, { root: true })
      dispatch('events/updateAttacks', secondsPassed, { root: true })
      dispatch('events/updateMining', secondsPassed, { root: true })
      dispatch('world/moveUnits', secondsPassed, { root: true })
          dispatch('events/finishArrived', null, { root: true })
          dispatch('world/removeDead', null, { root: true })
          dispatch('world/updateProduction', secondsPassed, { root: true })
          dispatch('world/updateConstruction', secondsPassed, { root: true })
          dispatch('fog/update', null, { root: true })
    },
  },
}
