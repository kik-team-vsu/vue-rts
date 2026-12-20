import {MAP, OBJECT_TYPES, START_RESOURCES, UNIT_TYPES} from '@/game/config'
import {snapTo8Directions} from '@/game/coords'
import {SCENARIOS} from '@/game/scenarios'
import {getScenarioNations} from '@/game/nations'
import {advanceUnits, orderUnit} from '@/game/movement'
import {getBuildingError, getBuildingType} from '@/game/building'
import {bridgesOf, buildTerrainMap, isFootprintTerrainPassable} from '@/game/terrain'
import {canAfford, mine, spend} from '@/game/mining'
import {exchangeQuote, isMarket, isResourceType} from '@/game/market'
import {findNearestFreePosition, isAreaFree, staticFootprint, unitFootprint} from '@/game/spatial'


const MUTATIONS = {
    LOAD: 'LOAD',
    ADD_OBJECT: 'ADD_OBJECT',
    REMOVE_OBJECT: 'REMOVE_OBJECT',
    SET_UNIT_TARGET: 'SET_UNIT_TARGET',
    MOVE_UNITS: 'MOVE_UNITS',
    APPLY_DAMAGE: 'APPLY_DAMAGE',
    STOP_UNIT: 'STOP_UNIT',
    STOP_ATTACK: 'STOP_ATTACK',
    STOP_MINING: 'STOP_MINING',
    WAIT_UNIT: 'WAIT_UNIT',
    MINE_RESOURCE: 'MINE_RESOURCE',
    STORE_CARGO: 'STORE_CARGO',
    SPEND_RESOURCES: 'SPEND_RESOURCES',
    EXCHANGE_RESOURCES: 'EXCHANGE_RESOURCES',
    START_PRODUCTION: 'START_PRODUCTION',
    TICK_PRODUCTION: 'TICK_PRODUCTION',
    REMOVE_PRODUCTION: 'REMOVE_PRODUCTION',
    START_CONSTRUCTION: 'START_CONSTRUCTION',
    TICK_CONSTRUCTION: 'TICK_CONSTRUCTION',
    REMOVE_CONSTRUCTION: 'REMOVE_CONSTRUCTION',
    RESTORE: 'RESTORE',
}

const fitsTerrain = (state, kind, object, area) =>
    isFootprintTerrainPassable(area, state.terrainMap,
        kind === 'unit' ? UNIT_TYPES[object.type].terrain : 'land', bridgesOf(state.objects))

const nextId = (objects, units) => Math.max(0, ...objects.map((object) => object.id), ...units.map((unit) => unit.id)) + 1

const canAddObject = (state, {kind, object}) => {
    if (kind === 'unit' && Object.hasOwn(UNIT_TYPES, object.type)) {
        return isAreaFree(state, unitFootprint(object)) &&
            fitsTerrain(state, kind, object, unitFootprint(object))
    }
    if (kind === 'static' && Object.hasOwn(OBJECT_TYPES, object.type)) {
        const type = OBJECT_TYPES[object.type]
        if ('size' in type) {
            return getBuildingError(state, staticFootprint(object)) === ''
        }
        return isAreaFree(state, staticFootprint(object)) && fitsTerrain(state, kind, object, staticFootprint(object))
    }
    return false
}

const isActive = (rootState, rootGetters) => rootGetters['game/isRunning'] && !rootState.game.paused

const makeSpawnedUnit = (state, building, unitType) => {
    const unitStats = UNIT_TYPES[unitType]
    const offset = OBJECT_TYPES[building.type].width / 2 + unitStats.width / 2 + MAP.cell / 2
    const unit = {
        id: state.nextObjectId,
        type: unitType,
        group: building.group,
        hp: unitStats.maxHp,
        position: {x: building.position.x + offset, y: building.position.y + offset},
        target: null,
        facing: Math.PI / 4,
    }
    const position = findNearestFreePosition(state, unitFootprint(unit), {
        accept: (point) => fitsTerrain(state, 'unit', unit, unitFootprint({...unit, position: point})),
    })
    return position ? {...unit, position} : null
}

export default {
    namespaced: true,
    state: () => ({
        objects: [],
        units: [],
        nextObjectId: 1,
        terrainMap: buildTerrainMap(SCENARIOS[0].terrain),
        production: [],
        constructions: [],
        resources: {},
    }),
    getters: {
        getObjects: (state) => state.objects,
        getUnits: (state) => state.units,
        getTerrainMap: (state) => state.terrainMap,
        getAll: (state) => [...state.objects, ...state.units],
        getById: (state) => (id) => state.objects.find((o) => o.id === id) ?? state.units.find((u) => u.id === id) ?? null,
        getResources: (state) => (group) => state.resources[group],
        getAliveGroups: (state, getters) => [...new Set(getters.getAll.map((o) => o.group).filter((group) => group > 0))],
        getProductionByBuilding: (state) => (buildingId) =>
            state.production.find((job) => job.buildingId === buildingId) ?? null,
        getConstructionByObject: (state) => (objectId) =>
            state.constructions.find((job) => job.objectId === objectId) ?? null,
        countUnitsOfType: (state) => (group, unitType) =>
            state.units.filter((u) => u.group === group && u.type === unitType).length,
        countObjectsOfType: (state) => (group, objectType) =>
            state.objects.filter((o) => o.group === group && o.type === objectType).length,
    },
    mutations: {
        [MUTATIONS.LOAD]: (state, scenario) => {
            const cols = scenario.size ?? (MAP.width / MAP.cell)
            state.objects = structuredClone(scenario.objects).map((object) => {
                const type = OBJECT_TYPES[object.type]
                return type?.resource && object.amount === undefined
                    ? {...object, amount: type.resourceAmount}
                    : object
            })
            state.units = structuredClone(scenario.units)
            state.nextObjectId = nextId(scenario.objects, scenario.units)
            state.terrainMap = buildTerrainMap(scenario.terrain, cols, cols)
            state.production = []
            state.constructions = []
            state.resources = {}
            for (const nation of getScenarioNations(scenario)) {
                state.resources[nation.id] = {...START_RESOURCES, ...scenario.resources?.[nation.id]}
            }
        },
        [MUTATIONS.ADD_OBJECT]: (state, payload) => {
            const object = {...payload.object, position: {...payload.object.position}}
            if (payload.kind === 'unit') {
                object.target = null
                object.path = null
                object.blockedFor = 0
                state.units.push(object)
            } else {
                state.objects.push(object)
            }
            state.nextObjectId = Math.max(state.nextObjectId, object.id + 1)
        },
        [MUTATIONS.REMOVE_OBJECT]: (state, id) => {
            state.units = state.units.filter((u) => u.id !== id)
            state.objects = state.objects.filter((o) => o.id !== id)
        },
        [MUTATIONS.SET_UNIT_TARGET]: (state, {id, target, targetId, isAttacking, reserved = []}) => {
            const unit = state.units.find((u) => u.id === id)
            if (unit) {
                orderUnit(state, unit, target, reserved)
                unit.targetId = targetId ?? null
                unit.isAttacking = isAttacking ?? false
                unit.isMining = false
                unit.miningProgress = 0
            }
        },
        [MUTATIONS.MOVE_UNITS]: (state, secondsPassed) => {
            advanceUnits(state, secondsPassed)
        },
        [MUTATIONS.APPLY_DAMAGE]: (state, {targetId, damage}) => {
            const target = state.units.find((u) => u.id === targetId) ?? state.objects.find((o) => o.id === targetId)
            if (target) {
                target.hp -= damage
            }
        },
        [MUTATIONS.STOP_UNIT]: (state, id) => {
            const unit = state.units.find((u) => u.id === id)
            if (unit) {
                unit.target = null
                unit.path = null
                const goal = state.units.find((u) => u.id === unit.targetId) ?? state.objects.find((o) => o.id === unit.targetId)
                if (goal) {
                    const angle = Math.atan2(goal.position.y - unit.position.y, goal.position.x - unit.position.x)
                    unit.facing = UNIT_TYPES[unit.type].shape === 'boat' ? angle : snapTo8Directions(angle)
                }
            }
        },
        [MUTATIONS.STOP_ATTACK]: (state, id) => {
            const unit = state.units.find((u) => u.id === id)
            if (unit) {
                unit.isAttacking = false
                unit.targetId = null
            }
        },
        [MUTATIONS.STOP_MINING]: (state, id) => {
            const unit = state.units.find((u) => u.id === id)
            if (unit) {
                unit.isMining = false
                unit.miningProgress = 0
            }
        },
        [MUTATIONS.WAIT_UNIT]: (state, {id, secondsPassed}) => {
            const unit = state.units.find((u) => u.id === id)
            if (unit) {
                unit.blockedFor = (unit.blockedFor ?? 0) + secondsPassed
            }
        },
        [MUTATIONS.MINE_RESOURCE]: (state, {unitId, depositId, secondsPassed}) => {
            const unit = state.units.find((u) => u.id === unitId)
            const deposit = state.objects.find((o) => o.id === depositId)
            if (!unit || !deposit) {
              return
            }
            mine(unit, deposit, secondsPassed)
            unit.isMining = deposit.amount > 0
            unit.facing = snapTo8Directions(Math.atan2(deposit.position.y - unit.position.y, deposit.position.x - unit.position.x))
        },
        [MUTATIONS.STORE_CARGO]: (state, id) => {
            const unit = state.units.find((u) => u.id === id)
            const stock = unit && state.resources[unit.group]
            if (!stock || !unit.cargo || !unit.cargoType) {
              return
            }
            stock[unit.cargoType] += unit.cargo
            unit.cargo = 0
            unit.cargoType = null
        },
        [MUTATIONS.SPEND_RESOURCES]: (state, {group, cost}) => {
            const stock = state.resources[group]
            if (stock && canAfford(stock, cost)) {
                spend(stock, cost)
            }
        },
        [MUTATIONS.EXCHANGE_RESOURCES]: (state, {group, from, to, give, receive}) => {
            const stock = state.resources[group]
            stock[from] -= give
            stock[to] += receive
        },
        [MUTATIONS.START_PRODUCTION]: (state, job) => {
            state.production.push({...job})
        },
        [MUTATIONS.TICK_PRODUCTION]: (state, secondsPassed) => {
            state.production.forEach((job) => {
                job.elapsed += secondsPassed
            })
        },
        [MUTATIONS.REMOVE_PRODUCTION]: (state, buildingId) => {
            state.production = state.production.filter((job) => job.buildingId !== buildingId)
        },
        [MUTATIONS.START_CONSTRUCTION]: (state, job) => {
            state.constructions.push({...job})
        },
        [MUTATIONS.TICK_CONSTRUCTION]: (state, secondsPassed) => {
            state.constructions.forEach((job) => {
                job.elapsed += secondsPassed
            })
        },
        [MUTATIONS.REMOVE_CONSTRUCTION]: (state, objectId) => {
            state.constructions = state.constructions.filter((job) => job.objectId !== objectId)
        },
        [MUTATIONS.RESTORE]: (state, saved) => {
            state.objects = saved.objects
            state.units = saved.units
            state.nextObjectId = saved.nextObjectId
            state.terrainMap = saved.terrainMap
            state.production = saved.production
            state.constructions = saved.constructions
            state.resources = saved.resources
        },
    },
    actions: {
        load: ({commit}, scenario) => {
            commit(MUTATIONS.LOAD, scenario)
        },
        addObject: ({state, commit, rootState, rootGetters}, payload) => {
            if (!isActive(rootState, rootGetters) || !canAddObject(state, payload)) {
              return false
            }
            commit(MUTATIONS.ADD_OBJECT, payload)
            return true
        },
        spawnUnit: ({state, commit, getters, rootGetters}, unitType) => {
            const building = rootGetters['selection/getSelected']
            const {cost, maxPerGroup, buildSeconds} = UNIT_TYPES[unitType]
            if (!building || !(getBuildingType(building.type)?.spawns ?? []).includes(unitType) ||
                getters.getProductionByBuilding(building.id) || getters.getConstructionByObject(building.id) ||
                getters.countUnitsOfType(building.group, unitType) >= maxPerGroup || !canAfford(state.resources[building.group], cost)) {
                return false
            }
            commit(MUTATIONS.START_PRODUCTION, {buildingId: building.id, unitType, elapsed: 0, duration: buildSeconds})
            commit(MUTATIONS.SPEND_RESOURCES, {group: building.group, cost})
            return true
        },
        exchangeResources: ({state, commit, getters, rootState, rootGetters}, {marketId, from, to, amount} = {}) => {
            if (!isActive(rootState, rootGetters) || !isResourceType(from) || !isResourceType(to)) {
                return false
            }
            const market = state.objects.find((o) => o.id === marketId)
            if (!isMarket(market) || market.group <= 0 || getters.getConstructionByObject(market.id)) {
                return false
            }
            const stock = state.resources[market.group]
            const quote = exchangeQuote(from, to, amount)
            if (!stock || quote.receive <= 0 || stock[from] < quote.give) {
                return false
            }
            commit(MUTATIONS.EXCHANGE_RESOURCES, {group: market.group, from, to, give: quote.give, receive: quote.receive})
            return true
        },
        updateProduction: ({state, commit, getters}, secondsPassed) => {
            commit(MUTATIONS.TICK_PRODUCTION, secondsPassed)
            state.production
                .filter((job) => job.elapsed >= job.duration)
                .forEach((job) => {
                    const building = state.objects.find((o) => o.id === job.buildingId)
                    if (getters.countUnitsOfType(building.group, job.unitType) >= UNIT_TYPES[job.unitType].maxPerGroup) {
                        return
                    }
                    const unit = makeSpawnedUnit(state, building, job.unitType)
                    if (unit && canAddObject(state, {kind: 'unit', object: unit})) {
                        commit(MUTATIONS.ADD_OBJECT, {kind: 'unit', object: unit})
                        commit(MUTATIONS.REMOVE_PRODUCTION, job.buildingId)
                    }
                })
        },
        destroyObject: ({commit, dispatch, rootGetters}, id) => {
            commit(MUTATIONS.REMOVE_OBJECT, id)
            commit(MUTATIONS.REMOVE_PRODUCTION, id)
            commit(MUTATIONS.REMOVE_CONSTRUCTION, id)
            dispatch('selection/deselect', id, {root: true})
            dispatch('events/cancelActor', id, {root: true})
            if (!rootGetters['game/isRunning']) {
              dispatch('construction/cancel', null, {root: true})
            }
        },
        startConstruction: ({state, commit}, objectId) => {
            const object = state.objects.find((o) => o.id === objectId)
            const type = object ? getBuildingType(object.type) : null
            if (object && type) {
                commit(MUTATIONS.START_CONSTRUCTION, {objectId, elapsed: 0, duration: type.buildSeconds})
            }
        },
        updateConstruction: ({state, commit}, secondsPassed) => {
            commit(MUTATIONS.TICK_CONSTRUCTION, secondsPassed)
            state.constructions
                .filter((job) => job.elapsed >= job.duration)
                .forEach((job) => commit(MUTATIONS.REMOVE_CONSTRUCTION, job.objectId))
        },
        destroySelectedUnits: ({dispatch, rootGetters}) => rootGetters['selection/getSelectedUnits'].forEach((unit) => dispatch('destroyObject', unit.id)),
        removeDead: ({state, dispatch}) => {
            const dead = [...state.units, ...state.objects].filter((o) =>
                (o.hp !== undefined && o.hp <= 0) || (o.amount !== undefined && o.amount <= 0))
            dead.filter((o) => o.hp !== undefined && o.hp <= 0).forEach((o) => dispatch('stats/recordKill', o, {root: true}))
            dead.forEach((o) => dispatch('destroyObject', o.id))
        },
        moveUnits: ({state, commit}, secondsPassed) => {
            if (state.units.some((u) => u.target)) {
                commit(MUTATIONS.MOVE_UNITS, secondsPassed)
            }
        },
    },
}