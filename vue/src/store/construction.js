import { PLAYER_GROUP } from '@/game/config'
import { viewToWorld } from '@/game/coords'
import { getBuildingPlacement, getBuildingType } from '@/game/building'
import { canAfford } from '@/game/mining'
import { staticFootprint } from '@/game/spatial'

export default {
  namespaced: true,
  state: () => ({
    typeId: null,
    group: PLAYER_GROUP,
    cursor: null,
    viewport: { width: 0, height: 0 },
  }),
  getters: {
    getTypeId: (state) => state.typeId,
    getGroup: (state) => state.group,
    getType: (state) => state.typeId ? getBuildingType(state.typeId) : null,
    getPlacement: (state, getters, rootState, rootGetters) => {
      const { typeId, group, cursor, viewport } = state
      if (!typeId || !cursor || !rootGetters['game/isRunning'] || rootState.game.paused ||
          viewport.width <= 0 || viewport.height <= 0) {
        return null
      }
      const placement = getBuildingPlacement(rootState.world, typeId, viewToWorld(cursor, viewport, rootState.camera))
      if (!placement) {
        return null
      }
      const type = getters.getType
      const isExplored = () => rootGetters['fog/isAreaExplored'](group,
        staticFootprint({ id: 0, type: typeId, group, position: placement.position }))
      const reason = placement.valid && !isExplored() ? 'Неразведанная территория'
        : rootGetters['world/countObjectsOfType'](group, typeId) >= type.maxPerGroup ? 'Лимит зданий достигнут'
        : !canAfford(rootState.world.resources[group], type.cost) ? 'Не хватает ресурсов'
        : ''
      return reason ? { ...placement, valid: false, reason } : placement
    },
  },
  mutations: {
    SET_TYPE: (state, typeId) => {
      state.typeId = typeId
      state.cursor = null
    },
    SET_CURSOR: (state, point) => {
      state.cursor = point ? { ...point } : null
    },
    SET_VIEWPORT: (state, size) => {
      state.viewport = { ...size }
    },
    SET_GROUP: (state, group) => {
      state.group = group
    },
  },
  actions: {
    start: ({ commit, rootState, rootGetters }, typeId) => {
      if (!rootGetters['game/isRunning'] || rootState.game.paused || !getBuildingType(typeId)) {
        return false
      }
      commit('SET_TYPE', typeId)
      return true
    },
    cancel: ({ commit }) => commit('SET_TYPE', null),
    setCursor: ({ commit }, point) => commit('SET_CURSOR', point),
    setViewport: ({ commit }, size) => commit('SET_VIEWPORT', size),
    setGroup: ({ commit, rootGetters }, group) => {
      if (rootGetters['nations/getById'](group)) {
        commit('SET_GROUP', group)
      }
    },
    place: async ({ state, getters, commit, dispatch, rootState }) => {
      const placement = getters.getPlacement
      if (!placement?.valid) {
        return false
      }
      const { typeId, group } = state
      const type = getBuildingType(typeId)
      const objectId = rootState.world.nextObjectId
      const added = await dispatch('world/addObject', {
        kind: 'static',
        object: { id: objectId, type: typeId, group, hp: type.maxHp, position: placement.position },
      }, { root: true })
      if (added) {
        commit('world/SPEND_RESOURCES', { group, cost: type.cost }, { root: true })
        dispatch('world/startConstruction', objectId, { root: true })
        if (state.typeId === typeId) {
          commit('SET_TYPE', null)
        }
      }
      return added
    },
  },
}
