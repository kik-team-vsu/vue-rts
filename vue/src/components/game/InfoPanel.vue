<!-- Компонент для отрисоки информационной панели  -->
<template>
  <div class="info-panel">
    <template v-if="selected">
      <div class="info-panel__name">{{ typeName }}</div>
      <div>ID: {{ selected.id }}</div>
      <div>Координаты: {{ Math.round(selected.position.x) }}, {{ Math.round(selected.position.y) }}</div>
      <div>{{ groupName }}</div>
      <template v-if="unit && unitType">
        <div>Жизни: {{ unit.hp }} / {{ unitType.maxHp }}</div>
        <div>Сила: {{ unitType.strength }}</div>
        <div>Скорость атаки: {{ unitType.attackSpeed }}</div>
        <div v-if="unitWeapon">Орудие: {{ unitWeapon }}</div>
        <div v-if="unitCapacity">Грузоподъёмность: {{ unitCapacity }}</div>
        <div v-if="unitCargo">Груз: {{ unitCargo }}</div>
        <div>Скорость: {{ unitSpeed }}</div>
        <div>Местность: {{ unitTerrain }}</div>
        <div>Направление: {{ unitDirection }}</div>
        <div>Обзор: {{ vision }}</div>
        <div>{{ unitAction }}</div>
      </template>
      <template v-else-if="buildingType">
        <div>Жизни: {{ selected.hp }} / {{ buildingType.maxHp }}</div>
        <div>Размер: {{ buildingType.size }}×{{ buildingType.size }}</div>
        <div>Обзор: {{ vision }}</div>
        <div v-if="buildingType.market">Обмен ресурсов, комиссия {{ marketFee }}%</div>
        <!-- склад хранит запас ресурсов своей группы, рынок торгует из него же -->
        <template v-if="buildingType.storage || buildingType.market">
          <div>Запас нации:</div>
          <div v-for="(name, resource) in RESOURCE_NAMES" :key="resource">{{ name }}: {{ stock[resource] }}</div>
        </template>
      </template>
      <template v-else-if="depositResource">
        <div>Ресурс: {{ RESOURCE_NAMES[depositResource] }}</div>
        <div>Запас: {{ selected.amount }} / {{ depositType.resourceAmount }}</div>
      </template>
    </template>
    <template v-else-if="selectedUnits.length > 1">
      <div class="info-panel__name">Выбрано юнитов: {{ selectedUnits.length }}</div>
      <div>ПКМ — отправить группу</div>
      <div>Shift + ПКМ — добавить точку в очередь</div>
      <div>Зажать ПКМ — вести за курсором</div>
    </template>
    <template v-else>
      <div>ЛКМ — выбрать</div>
      <div>ЛКМ с протяжкой — выбрать юнитов рамкой</div>
        <div>Shift + ЛКМ — добавить или убрать юнита</div>
        <div>ПКМ — идти</div>
        <div>ПКМ по месторождению — рабочий добывает и возит на склад</div>
        <div>Shift + ПКМ — добавить точку в очередь</div>
      <div>Зажать ПКМ — вести юнитов за курсором</div>
      <div>Туман войны: карта открывается в радиусе обзора</div>
      <div>Курсор к краю экрана — камера</div>
      <div>Зажать колёсико — двигать камеру</div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from 'vuex'
import { OBJECT_TYPES, UNIT_TYPES } from '@/game/config'
import { directionName } from '@/game/coords'
import { visionOf } from '@/game/fog'
import { MARKET_FEE } from '@/game/market'
import type { GameEvent, StaticObject, Unit } from '@/game/types'

const store = useStore()
const selected = computed<StaticObject | Unit | null>(() => store.getters['selection/getSelected'])
const selectedUnits = computed<Unit[]>(() => store.getters['selection/getSelectedUnits'])

const unitDirection = computed(() => {
  if (unit.value) {
    return directionName(unit.value.facing ?? Math.PI / 4)
  }
})

const unit = computed(() => {
  const selectedObject = selected.value
  if (!selectedObject) {
    return null
  }
  // есть property target есть - значит это юнит
  if ('target' in selectedObject) {
    return selectedObject
  }
  return null
})

// определяем имя объекта для отображения
const typeName = computed(() => {
  if (unit.value) {
    return UNIT_TYPES[unit.value.type].name
  }
  if (selected.value) {
    return OBJECT_TYPES[selected.value.type].name
  }
  return ''
})

const unitType = computed(() => {
  if (unit.value) {
    return UNIT_TYPES[unit.value.type]
  }
  return null
})

// характеристики зданий. у дерева и других объектов без maxHp будет null
const buildingType = computed(() => {
  if (unit.value || !selected.value) {
    return null
  }
  const type = OBJECT_TYPES[selected.value.type]
  if ('maxHp' in type) {
    return type
  }
  return null
})

// характеристики месторождения (объекта с ресурсом): показываем тип ресурса и запас
const depositType = computed(() => {
  if (unit.value || !selected.value) {
    return null
  }
  const type = OBJECT_TYPES[selected.value.type]
  if ('resource' in type && type.resource) {
    return type
  }
  return null
})

const depositResource = computed(() => depositType.value?.resource ?? null)

const RESOURCE_NAMES = {
  wood: 'Древесина',
  stone: 'Камень',
  ore: 'Руда',
  gold: 'Золото',
}

// грузоподъёмность юнита: сколько единиц ресурса он несёт (есть только у рабочих)
const unitCapacity = computed(() => unitType.value?.carryCapacity)

// груз рабочего: какой ресурс и сколько единиц из грузоподъёмности он несёт
const unitCargo = computed(() => {
  const carrier = unit.value
  if (!carrier?.cargo || !carrier.cargoType) {
    return undefined
  }
  return `${RESOURCE_NAMES[carrier.cargoType]} ${carrier.cargo} / ${unitCapacity.value}`
})

// запас ресурсов группы выбранного склада: рабочие группы сдали его на склад
const stock = computed(() => {
  const group = selected.value?.group
  return (buildingType.value?.storage || buildingType.value?.market) && group
    ? store.getters['world/getResources'](group)
    : {}
})

const marketFee = Math.round(MARKET_FEE * 100)

// радиус обзора (туман войны) выбранного юнита или здания
const vision = computed(() => (selected.value ? visionOf(selected.value) : 0))

const groupName = computed(() => {
  if (selected.value) {
    return store.getters['nations/getName'](selected.value.group)
  }
  return 'Нейтральный'
})

const unitSpeed = computed(() => {
  if (unit.value) {
    return UNIT_TYPES[unit.value.type].speedPxPerSecond
  }
})

// по какой местности юнит может ходить
const TERRAIN_NAMES = {
  land: 'суша',
  water: 'вода',
  mountain: 'горы',
  both: 'суша и вода',
}

const unitTerrain = computed(() => {
  if (unitType.value) {
    return TERRAIN_NAMES[unitType.value.terrain ?? 'both']
  }
})

const WEAPON_NAMES = {
  axe: 'Топор',
  hammer: 'Молоток',
}

const unitWeapon = computed(() => {
  const weapon = unitType.value?.weapon
  if (weapon) {
    return WEAPON_NAMES[weapon]
  }
})

// что юнит делает сейчас - по его текущему событию
const currentEvent = computed<GameEvent | null>(() => (unit.value ? store.getters['events/getCurrent'](unit.value.id) : null))

// сколько приказов ждут после текущего
const queuedCount = computed(() => (unit.value ? store.getters['events/getByActor'](unit.value.id).length - 1 : 0))

const unitAction = computed(() => {
  if (!unit.value) {
    return undefined
  }
  // добыча: у месторождения рабочий машет молотком, а иначе идёт - с грузом на склад, за грузом к месторождению
  if (currentEvent.value?.type === 'mining') {
    if (!unit.value.isMining) {
      return unit.value.cargo ? 'Везёт груз на склад' : 'Идёт добывать ресурс'
    }
    const deposit = store.getters['world/getById'](currentEvent.value.targetId)
    return deposit ? `Добывает: ${RESOURCE_NAMES[OBJECT_TYPES[deposit.type].resource]}` : 'Добывает ресурс'
  }
  if (currentEvent.value?.type === 'move') {
    return queuedCount.value > 0 ? `Движется, в очереди ещё ${queuedCount.value}` : 'Движется'
  }
  return 'Стоит'
})
</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.info-panel {
  position: absolute;
  left: 30px;
  bottom: 30px;
  min-width: 200px;
  padding: 10px 14px;
  background: $panel-background;
  color: $panel-text-color;
  border-radius: $panel-radius;
  pointer-events: none;

  &__name {
    font-weight: bold;
  }
}
</style>
