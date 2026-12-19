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

// Хранилище всех элементов карты: статичные объекты (здания, деревья), юниты и зоны местности.
// Состояние модуля - это CollisionWorld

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

// Новый юнит появляется на своей местности, в том числе на проходимом настиле моста
const fitsTerrain = (state, kind, object, area) =>
    isFootprintTerrainPassable(area, state.terrainMap,
        kind === 'unit' ? UNIT_TYPES[object.type].terrain : 'land', bridgesOf(state.objects))

const nextId = (objects, units) => Math.max(0, ...objects.map((object) => object.id), ...units.map((unit) => unit.id)) + 1

const canAddObject = (state, {kind, object}) => {
    if (!object || !Number.isSafeInteger(object.id) || object.id <= 0 ||
        !Number.isInteger(object.group) || object.group < 0) return false
    // ID общий для юнитов и статичных объектов
    if ([...state.objects, ...state.units].some((item) => item.id === object.id)) {
      return false
    }
    if (kind === 'unit' && Object.hasOwn(UNIT_TYPES, object.type)) {
        return Number.isFinite(object.hp) && object.hp > 0 && isAreaFree(state, unitFootprint(object)) &&
            fitsTerrain(state, kind, object, unitFootprint(object))
    }
    if (kind === 'static' && Object.hasOwn(OBJECT_TYPES, object.type)) {
        const type = OBJECT_TYPES[object.type]
        if ('size' in type) {
            return Number.isFinite(object.hp) && object.hp > 0 && getBuildingError(state, staticFootprint(object)) === ''
        }
        return (!('maxHp' in type) || (Number.isFinite(object.hp) && object.hp > 0)) &&
            isAreaFree(state, staticFootprint(object)) && fitsTerrain(state, kind, object, staticFootprint(object))
    }
    return false
}

// Можно ли сейчас менять мир: сценарий идёт и не на паузе
const isActive = (rootState, rootGetters) => rootGetters['game/isRunning'] && !rootState.game.paused

// Юнит, готовый появиться из здания: объект юнита и ближайшая свободная позиция рядом.
// null - если свободного места нет, спавн повторится в следующем кадре
const makeSpawnedUnit = (state, building, unitType) => {
    const unitStats = UNIT_TYPES[unitType]
    const unit = {
        id: state.nextObjectId,
        type: unitType,
        group: building.group,
        hp: unitStats.maxHp,
        position: building.position,
        target: null,
        facing: Math.PI / 4,
    }
    // Ищем от центра здания: первое свободное место окажется вплотную к нему
    const position = findNearestFreePosition(state, unitFootprint(unit), {
        accept: (point) => fitsTerrain(state, 'unit', unit, unitFootprint({...unit, position: point})),
    })
    return position ? {...unit, position} : null
}

export default {
    namespaced: true,
    state() {
        return {
            // До старта в меню видна только карта первого сценария - базового, без объектов и юнитов
            objects: [],
            units: [],
            nextObjectId: 1,
            terrainMap: buildTerrainMap(SCENARIOS[0].terrain),
            // Задания производства юнитов в зданиях (ProductionJob): у здания не бывает двух сразу
            production: [],
            // Задания строительства зданий (ConstructionJob): время идёт, готовое здание считается построенным
            constructions: [],
            // Запас ресурсов по номерам групп: добытое рабочими, сданное на склад (ResourceStock в game/mining.ts)
            resources: {},
        }
    },
    getters: {
        getObjects: (state) => state.objects,
        getUnits: (state) => state.units,
        getTerrainMap: (state) => state.terrainMap,
        getAll: (state) => [...state.objects, ...state.units],
        // Объект или юнит по id, null если такого нет
        getById: (state) => (id) => state.objects.find((o) => o.id === id) ?? state.units.find((u) => u.id === id) ?? null,
        // Запас ресурсов группы по типам ресурса: сколько сдано на склад
        getResources: (state) => (group) => state.resources[group],
        // Группы, у которых остались юниты или здания; группа 0 не считается
        getAliveGroups: (state, getters) => [...new Set(getters.getAll.map((o) => o.group).filter((group) => group > 0))],
        // Задание производства здания по его id, null - здание ничего не создаёт
        getProductionByBuilding: (state) => (buildingId) =>
            state.production.find((job) => job.buildingId === buildingId) ?? null,
        // Задание строительства по id объекта, null - объект построен (или не здание)
        getConstructionByObject: (state) => (objectId) =>
            state.constructions.find((job) => job.objectId === objectId) ?? null,
        // Сколько живых юнитов типа unitType сейчас у группы (мёртвых в сторе не бывает - removeDead убирает каждый кадр);
        // Для лимита создания: UNIT_TYPES[unitType].maxPerGroup
        countUnitsOfType: (state) => (group, unitType) =>
            state.units.filter((u) => u.group === group && u.type === unitType).length,
        // Сколько живых зданий типа objectType сейчас у группы (разрушенные покидают стор в removeDead);
        // Для лимита строительства: OBJECT_TYPES[objectType].maxPerGroup
        countObjectsOfType: (state) => (group, objectType) =>
            state.objects.filter((o) => o.group === group && o.type === objectType).length,
    },
    mutations: {
        // Расстановка и местность сценария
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
        // Повторная проверка при добавлении: после превью место мог занять юнит
        [MUTATIONS.ADD_OBJECT]: (state, payload) => {
            if (!canAddObject(state, payload)) {
              return
            }
            // Отделяем позицию от запроса, в том числе реактивного объекта Vue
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
        // Проложить юниту маршрут к точке (вызывает стор событий при старте события move, attack или mining);
        // Атака передаёт targetId и isAttacking, обычное движение их сбрасывает.
        // С маршрутом юнит идёт, а не добывает: добычу сбрасывает любой маршрут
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
        // Наносим урон цели - юниту или зданию; мёртвых убирает removeDead
        [MUTATIONS.APPLY_DAMAGE]: (state, {targetId, damage}) => {
            const target = state.units.find((u) => u.id === targetId) ?? state.objects.find((o) => o.id === targetId)
            if (target) {
                target.hp -= damage
            }
        },
        // Снимаем приказ движения, режим атаки сохраняем (юнит в радиусе атаки)
        [MUTATIONS.STOP_UNIT]: (state, id) => {
            const unit = state.units.find((u) => u.id === id)
            if (unit) {
                unit.target = null
                unit.path = null
                if (unit.targetId !== null && unit.targetId !== undefined) {
                    const goal = state.units.find((u) => u.id === unit.targetId) ?? state.objects.find((o) => o.id === unit.targetId)
                    if (goal) {
                        const angle = Math.atan2(goal.position.y - unit.position.y, goal.position.x - unit.position.x)
                        const isVessel = UNIT_TYPES[unit.type].shape === 'boat' || UNIT_TYPES[unit.type].shape === 'warship'
                        unit.facing = isVessel ? angle : snapTo8Directions(angle)
                    }
                }
            }
        },
        // Выходим из режима атаки: цель умерла или отменена другим приказом
        [MUTATIONS.STOP_ATTACK]: (state, id) => {
            const unit = state.units.find((u) => u.id === id)
            if (unit) {
                unit.isAttacking = false
                unit.targetId = null
            }
        },
        // Выходим из добычи: месторождение исчерпано или склад не готов - рабочий больше не машет молотком
        [MUTATIONS.STOP_MINING]: (state, id) => {
            const unit = state.units.find((u) => u.id === id)
            if (unit) {
                unit.isMining = false
                unit.miningProgress = 0
            }
        },
        // Юнит ждёт, пока освободится место у цели: копим время до повторного поиска пути, как при блокировке
        [MUTATIONS.WAIT_UNIT]: (state, {id, secondsPassed}) => {
            const unit = state.units.find((u) => u.id === id)
            if (unit) {
                unit.blockedFor = (unit.blockedFor ?? 0) + secondsPassed
            }
        },
        // Рабочий добывает из месторождения: за MINING_SECONDS_PER_UNIT одна единица ресурса переходит в груз.
        // Исчерпанное месторождение (amount 0) в тот же кадр убирает removeDead
        [MUTATIONS.MINE_RESOURCE]: (state, {unitId, depositId, secondsPassed}) => {
            const unit = state.units.find((u) => u.id === unitId)
            const deposit = state.objects.find((o) => o.id === depositId)
            if (!unit || !deposit) {
              return
            }
            mine(unit, deposit, secondsPassed)
            unit.isMining = deposit.amount > 0
        },
        // Рабочий сдаёт груз на склад: ресурс уходит в запас его группы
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
        // Группа платит за создание юнита или постройку здания
        [MUTATIONS.SPEND_RESOURCES]: (state, {group, cost}) => {
            const stock = state.resources[group]
            if (stock && canAfford(stock, cost)) {
                spend(stock, cost)
            }
        },
        // Обмен ресурсов на рынке
        [MUTATIONS.EXCHANGE_RESOURCES]: (state, {group, from, to, give, receive}) => {
            const stock = state.resources[group]
            if (!stock || stock[from] < give) {
              return
            }
            stock[from] -= give
            stock[to] += receive
        },
        // Здание начинает создавать юнита; одно задание на здание
        [MUTATIONS.START_PRODUCTION]: (state, job) => {
            if (state.production.some((item) => item.buildingId === job.buildingId)) {
              return
            }
            state.production.push({...job})
        },
        // Время производства идёт вперёд (вызывается только когда мир активен)
        [MUTATIONS.TICK_PRODUCTION]: (state, secondsPassed) => {
            state.production.forEach((job) => {
                job.elapsed += secondsPassed
            })
        },
        // Задание снято: юнит создан или здание исчезло
        [MUTATIONS.REMOVE_PRODUCTION]: (state, buildingId) => {
            state.production = state.production.filter((job) => job.buildingId !== buildingId)
        },
        // Здание начало строиться; одно задание на здание
        [MUTATIONS.START_CONSTRUCTION]: (state, job) => {
            if (state.constructions.some((item) => item.objectId === job.objectId)) {
              return
            }
            state.constructions.push({...job})
        },
        // Время строительства идёт вперёд (вызывается только когда мир активен)
        [MUTATIONS.TICK_CONSTRUCTION]: (state, secondsPassed) => {
            state.constructions.forEach((job) => {
                job.elapsed += secondsPassed
            })
        },
        // Задание снято: здание построено или исчезло
        [MUTATIONS.REMOVE_CONSTRUCTION]: (state, objectId) => {
            state.constructions = state.constructions.filter((job) => job.objectId !== objectId)
        },
        // Восстановление состояния мира из сохранения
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
        // Расставить объекты и местность сценария
        load: ({commit}, scenario) => {
            commit(MUTATIONS.LOAD, scenario)
        },
        // Возвращает true при добавлении и false при отказе (для спавна и стройки)
        addObject: ({state, commit, rootState, rootGetters}, payload) => {
            if (!isActive(rootState, rootGetters) || !payload || !canAddObject(state, payload)) {
              return false
            }
            if (payload.object.group > 0 && !rootGetters['nations/getById'](payload.object.group)) {
              return false
            }
            commit(MUTATIONS.ADD_OBJECT, payload)
            return true
        },
        // Спавн: выбранное здание начинает создавать юнита типа unitType.
        // Юнит появится рядом со зданием через UNIT_TYPES[unitType].buildSeconds секунд -
        // До этого на здании и кнопке растёт полоса прогресса (updateProduction)
        spawnUnit: ({state, commit, getters, rootGetters}, unitType) => {
            const building = rootGetters['selection/getSelected']
            if (!building || !Object.hasOwn(OBJECT_TYPES, building.type) || !Object.hasOwn(UNIT_TYPES, unitType)) {
                return false
            }
            const spawns = OBJECT_TYPES[building.type].spawns ?? []
            // Одно задание на здание: пока идёт производство, новое не начнём
            if (!spawns.includes(unitType) || state.production.some((job) => job.buildingId === building.id)) {
                return false
            }
            // Недостроенное здание пока не создаёт юнитов
            if (getters.getConstructionByObject(building.id)) {
                return false
            }
            // Лимит юнитов этого типа у группы здания достигнут
            if (getters.countUnitsOfType(building.group, unitType) >= UNIT_TYPES[unitType].maxPerGroup) {
                return false
            }
            const cost = UNIT_TYPES[unitType].cost
            if (!canAfford(state.resources[building.group], cost)) {
                return false
            }
            commit(MUTATIONS.START_PRODUCTION, {
                buildingId: building.id,
                unitType,
                elapsed: 0,
                duration: UNIT_TYPES[unitType].buildSeconds,
            })
            commit(MUTATIONS.SPEND_RESOURCES, {group: building.group, cost})
            return true
        },
        // Обмен ресурсов на рынке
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
        // Производство (каждый кадр из engine/tick): время заданий идёт вперёд,
        // Готовые создают юнита на ближайшем свободном месте у здания.
        // Здание погибло - задание пропадает; место занято или лимит группы достигнут -
        // Ждём и пробуем в следующем кадре
        updateProduction: ({state, commit, dispatch, getters, rootState, rootGetters}, secondsPassed) => {
            if (!isActive(rootState, rootGetters)) {
                return
            }
            commit(MUTATIONS.TICK_PRODUCTION, secondsPassed)
            state.production
                .filter((job) => job.elapsed >= job.duration)
                .forEach((job) => {
                    const building = state.objects.find((o) => o.id === job.buildingId)
                    if (!building) {
                        commit(MUTATIONS.REMOVE_PRODUCTION, job.buildingId)
                        return
                    }
                    // Лимит могли занять, пока шло производство (другое здание той же группы)
                    if (getters.countUnitsOfType(building.group, job.unitType) >= UNIT_TYPES[job.unitType].maxPerGroup) {
                        return
                    }
                    const unit = makeSpawnedUnit(state, building, job.unitType)
                    if (unit && dispatch('addObject', {kind: 'unit', object: unit})) {
                        commit(MUTATIONS.REMOVE_PRODUCTION, job.buildingId)
                    }
                })
        },
        // Уничтожить объект по id: он пропадает с карты, из выбора, вместе со своими событиями, производством и стройкой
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
        // Строительство: здание появляется на карте сразу и строится buildSeconds секунд.
        // Задание запускает construction/place после установки здания
        startConstruction: ({state, commit}, objectId) => {
            const object = state.objects.find((o) => o.id === objectId)
            const type = object ? getBuildingType(object.type) : null
            if (object && type) {
                commit(MUTATIONS.START_CONSTRUCTION, {
                    objectId,
                    elapsed: 0,
                    duration: type.buildSeconds,
                })
            }
        },
        // Строительство (каждый кадр из engine/tick): время заданий идёт вперёд,
        // Вышло время - задание снимается, здание построено.
        // Здание погибло - задание уже снято в destroyObject, но подстрахуемся
        updateConstruction: ({state, commit, rootState, rootGetters}, secondsPassed) => {
            if (!isActive(rootState, rootGetters)) {
                return
            }
            commit(MUTATIONS.TICK_CONSTRUCTION, secondsPassed)
            state.constructions
                .filter((job) => {
                    const building = state.objects.find((o) => o.id === job.objectId)
                    return !building || job.elapsed >= job.duration
                })
                .forEach((job) => commit(MUTATIONS.REMOVE_CONSTRUCTION, job.objectId))
        },
        // Самоуничтожение выбранных юнитов
        destroySelectedUnits: ({dispatch, rootGetters}) => {
            if (!rootGetters['game/isRunning']) {
                return
            }
            rootGetters['selection/getSelectedUnits'].forEach((unit) => dispatch('destroyObject', unit.id))
        },
        // Удаляем объекты у которых hp <= 0, и месторождения, у которых закончился ресурс (amount <= 0)
        removeDead: ({state, dispatch, rootState, rootGetters}) => {
            if (!isActive(rootState, rootGetters)) {
                return
            }
            const dead = [...state.units, ...state.objects].filter((o) =>
                (o.hp !== undefined && o.hp <= 0) || (o.amount !== undefined && o.amount <= 0))
            // Погибших от ударов засчитываем в статистику; самоуничтожение и пустые месторождения не считаем
            dead.filter((o) => o.hp !== undefined && o.hp <= 0).forEach((o) => dispatch('stats/recordKill', o, {root: true}))
            dead.forEach((o) => dispatch('destroyObject', o.id))
        },
        moveUnits: ({state, commit, rootState, rootGetters}, secondsPassed) => {
            if (!isActive(rootState, rootGetters)) {
                return
            }
            if (state.units.some((u) => u.target)) {
                commit(MUTATIONS.MOVE_UNITS, secondsPassed)
            }
        },
    },
}