import { CAMERA } from '@/game/config'
import { screenToWorld, worldToScreen } from '@/game/coords'
import { clampFootprintToMap, squareFootprint } from '@/game/spatial'

const clampCamera = (point, terrainMap) =>
  worldToScreen(clampFootprintToMap(squareFootprint(screenToWorld(point), 0), terrainMap))

export default {
  namespaced: true,
  state: () => ({
    x: 0,
    y: 0,
    edgeScroll: { x: 0, y: 0 },
  }),
  getters: {
    getPosition: (state) => ({ x: state.x, y: state.y }),
  },
  mutations: {
    SET_POSITION: (state, point) => {
      state.x = point.x
      state.y = point.y
    },
    SET_EDGE_SCROLL: (state, direction) => {
      state.edgeScroll = direction
    },
  },
  actions: {
    moveBy: ({ state, commit, rootState }, delta) => {
      commit('SET_POSITION', clampCamera({ x: state.x + delta.x, y: state.y + delta.y }, rootState.world.terrainMap))
    },
    centerOn: ({ commit, rootState }, worldPoint) => {
      commit('SET_POSITION', clampCamera(worldToScreen(worldPoint), rootState.world.terrainMap))
    },
    setEdgeScroll: ({ state, commit }, direction) => {
      if (state.edgeScroll.x !== direction.x || state.edgeScroll.y !== direction.y) {
        commit('SET_EDGE_SCROLL', direction)
      }
    },
    update: ({ state, dispatch }, secondsPassed) => {
      const { x, y } = state.edgeScroll
      if (x !== 0 || y !== 0) {
        const step = CAMERA.speedPxPerSecond * secondsPassed
        dispatch('moveBy', { x: x * step, y: y * step })
      }
    },
  },
}
