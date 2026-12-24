<template>
  <div class="info-panel">
    <template v-if="selected">
      <div class="info-panel__name">{{ typeName }}</div>
      <div>ID: {{ selected.id }}</div>
      <div>Координаты: {{ coordinates }}</div>
      <div>{{ groupName }}</div>
      <template v-if="unitType">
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
        <div v-if="buildingType.market">Обмен ресурсов, комиссия {{ MARKET_FEE_PERCENT }}%</div>
        <template v-if="hasStock">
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
import { MARKET_FEE_PERCENT } from '@/game/market'
import { RESOURCE_NAMES } from '@/game/modes'
import type { GameEvent, StaticObject, Unit } from '@/game/types'

const TERRAIN_NAMES = {
  land: 'суша',
  water: 'вода',
  both: 'суша и вода',
}

const WEAPON_NAMES = {
  axe: 'Топор',
  bow: 'Лук',
}

const store = useStore()
const selected = computed<StaticObject | Unit | null>(() => store.getters['selection/getSelected'])
const selectedUnits = computed<Unit[]>(() => store.getters['selection/getSelectedUnits'])

const unit = computed(() => (selected.value && 'target' in selected.value ? selected.value : null))
const unitType = computed(() => (unit.value ? UNIT_TYPES[unit.value.type] : null))
const objectType = computed(() => (!unit.value && selected.value ? OBJECT_TYPES[selected.value.type] : null))
const buildingType = computed(() => (objectType.value && 'maxHp' in objectType.value ? objectType.value : null))
const depositType = computed(() => (objectType.value?.resource ? objectType.value : null))
const depositResource = computed(() => depositType.value?.resource ?? null)
const typeName = computed(() => unitType.value?.name ?? objectType.value?.name ?? '')
const coordinates = computed(() =>
  (selected.value ? `${Math.round(selected.value.position.x)}, ${Math.round(selected.value.position.y)}` : ''))
const groupName = computed(() => (selected.value ? store.getters['nations/getName'](selected.value.group) : 'Нейтральный'))
const vision = computed(() => (selected.value ? visionOf(selected.value) : 0))

const unitDirection = computed(() => (unit.value ? directionName(unit.value.facing ?? Math.PI / 4) : undefined))
const unitSpeed = computed(() => unitType.value?.speedPxPerSecond)
const unitCapacity = computed(() => unitType.value?.carryCapacity)
const unitCargo = computed(() => (unit.value?.cargo && unit.value.cargoType
  ? `${RESOURCE_NAMES[unit.value.cargoType]} ${unit.value.cargo} / ${unitCapacity.value}` : undefined))
const unitTerrain = computed(() => (unitType.value ? TERRAIN_NAMES[unitType.value.terrain ?? 'both'] : undefined))
const unitWeapon = computed(() => (unitType.value?.weapon ? WEAPON_NAMES[unitType.value.weapon] : undefined))

const hasStock = computed(() => !!(buildingType.value?.storage || buildingType.value?.market))
const stock = computed(() => (hasStock.value && selected.value?.group
  ? store.getters['world/getResources'](selected.value.group)
  : {}))

const currentEvent = computed<GameEvent | null>(() => (unit.value ? store.getters['events/getCurrent'](unit.value.id) : null))
const queuedCount = computed(() => (unit.value ? store.getters['events/getByActor'](unit.value.id).length - 1 : 0))

const unitAction = computed(() => {
  if (!unit.value) {
    return undefined
  }
  if (currentEvent.value?.type === 'mining') {
    if (!unit.value.isMining) {
      return unit.value.cargo ? 'Везёт груз на склад' : 'Идёт добывать ресурс'
    }
    const deposit = store.getters['world/getById'](currentEvent.value.targetId)
    return deposit ? `Добывает: ${RESOURCE_NAMES[OBJECT_TYPES[deposit.type].resource!]}` : 'Добывает ресурс'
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
