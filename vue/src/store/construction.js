import { PLAYER_GROUP } from '@/game/config'
import { screenToWorld } from '@/game/coords'
import { getBuildingPlacement, getBuildingType } from '@/game/building'
import { canAfford } from '@/game/mining'
import { staticFootprint } from '@/game/spatial'

export default {
  namespaced: true,
  state: () => ({
    typeId: null,
    // Группа, от имени которой строятся здания (выбирается в панели строительства)
    group: PLAYER_GROUP,
    cursor: null,
    viewport: { width: 0, height: 0 },
  }),
  getters: {
    getTypeId: (state) => state.typeId,
    getGroup: (state) => state.group,
    getType: (state) => state.typeId ? getBuildingType(state.typeId) : null,
    // Камера и мир могут измениться под неподвижным курсором
    getPlacement: (state, getters, rootState, rootGetters) => {
      if (!state.typeId || !state.cursor || !rootGetters['game/isRunning'] || rootState.game.paused ||
          state.viewport.width <= 0 || state.viewport.height <= 0) return null
      const point = screenToWorld({
        x: state.cursor.x - state.viewport.width / 2 + rootState.camera.x,
        y: state.cursor.y - state.viewport.height / 2 + rootState.camera.y,
      })
      const placement = getBuildingPlacement(rootState.world, state.typeId, point)
      // Туман войны: строить можно только на земле, которую группа уже разведала
      if (placement?.valid && !rootGetters['fog/isAreaExplored'](state.group,
          staticFootprint({ id: 0, type: state.typeId, group: state.group, position: placement.position }))) {
        return { ...placement, valid: false, reason: 'Неразведанная территория' }
      }
      // Лимит зданий этого типа у выбранной группы достигнут: место считаем невалидным
      if (placement && getters.getType &&
          rootGetters['world/countObjectsOfType'](state.group, state.typeId) >= getters.getType.maxPerGroup) {
        return { ...placement, valid: false, reason: 'Лимит зданий достигнут' }
      }
      // Ресурсов выбранной группы не хватает на здание
      if (placement && getters.getType && !canAfford(rootState.world.resources[state.group], getters.getType.cost)) {
        return { ...placement, valid: false, reason: 'Не хватает ресурсов' }
      }
      return placement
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
    // Строить можно только от имени нации текущего сценария
    setGroup: ({ commit, rootGetters }, group) => {
      if (!rootGetters['nations/getById'](group)) {
        return
      }
      commit('SET_GROUP', group)
    },
    place: async ({ state, getters, commit, dispatch, rootState }) => {
      // Геттер проверяет актуальное место повторно, включая только что вошедшего юнита
      const placement = getters.getPlacement
      if (!placement?.valid) {
        return false
      }
      const typeId = state.typeId
      const type = getBuildingType(typeId)
      const objectId = rootState.world.nextObjectId
      const added = await dispatch('world/addObject', {
        kind: 'static',
        object: {
          id: objectId,
          type: typeId,
          group: state.group,
          hp: type.maxHp,
          position: placement.position,
        },
      }, { root: true })
      if (added) {
        commit('world/SPEND_RESOURCES', { group: state.group, cost: type.cost }, { root: true })
        // Здание стоит на карте, но строится ещё buildSeconds секунд (world/updateConstruction)
        dispatch('world/startConstruction', objectId, { root: true })
        if (state.typeId === typeId) {
          commit('SET_TYPE', null)
        }
      }
      return added
    },
  },
}
