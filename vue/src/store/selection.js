const MUTATIONS = {
    SET_SELECTED_IDS: 'SET_SELECTED_IDS',
}

const setIfRunning = (commit, rootGetters, ids) => {
    if (rootGetters['game/isRunning']) {
        commit(MUTATIONS.SET_SELECTED_IDS, ids)
    }
}

export default {
    namespaced: true,
    state: () => ({
        selectedIds: [],
    }),
    getters: {
        getSelectedIds: (state) => state.selectedIds,
        getSelected: (state, getters, rootState, rootGetters) => {
            if (state.selectedIds.length !== 1) {
                return null
            }
            return rootGetters['world/getById'](state.selectedIds[0])
        },
        getSelectedUnits: (state, getters, rootState, rootGetters) =>
            rootGetters['world/getUnits'].filter((u) => state.selectedIds.includes(u.id)),
    },
    mutations: {
        [MUTATIONS.SET_SELECTED_IDS]: (state, ids) => {
            state.selectedIds = ids
        },
    },
    actions: {
        select: ({commit, rootGetters}, id) => setIfRunning(commit, rootGetters, id === null ? [] : [id]),
        selectMany: ({commit, rootGetters}, ids) => setIfRunning(commit, rootGetters, ids),
        toggleSelect: ({commit, getters, rootGetters}, id) => {
            const ids = getters.getSelectedUnits.map((u) => u.id)
            setIfRunning(commit, rootGetters, ids.includes(id) ? ids.filter((i) => i !== id) : [...ids, id])
        },
        addToSelection: ({commit, getters, rootGetters}, ids) => {
            const selected = getters.getSelectedUnits.map((u) => u.id)
            setIfRunning(commit, rootGetters, [...selected, ...ids.filter((id) => !selected.includes(id))])
        },
        deselect: ({state, commit}, id) => {
            if (state.selectedIds.includes(id)) {
                commit(MUTATIONS.SET_SELECTED_IDS, state.selectedIds.filter((selectedId) => selectedId !== id))
            }
        },
        clear: ({commit}) => {
            commit(MUTATIONS.SET_SELECTED_IDS, [])
        },
    },
}
