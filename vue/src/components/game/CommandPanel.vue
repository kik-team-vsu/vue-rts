<!-- Компонент для отрисовки Панели Команд -->
<template>
  <div
      v-if="isRunning"
      class="command-panel"
      :class="{ 'command-panel--collapsed': collapsed }"
      @mousedown.stop
      @contextmenu.prevent="cancelBuilding">
    <button
        class="command-panel__toggle"
        :aria-expanded="!collapsed"
        @mousedown.prevent
        @click="collapsed = !collapsed">
      Строительство
    </button>
    <div class="command-panel__groups">
      <button
          v-for="nation in nations"
          :key="nation.id"
          class="command-panel__group"
          :aria-pressed="selectedGroup === nation.id"
          :aria-label="nation.name"
          :style="{ backgroundColor: nation.color }"
          :title="nation.name"
          @mousedown.prevent
          @click="chooseGroup(nation.id)">
        {{ nation.id }}
      </button>
    </div>
    <div class="command-panel__hint">Нация: {{ selectedNationName }}</div>
    <div class="command-panel__buildings">
      <button
          v-for="building in buildings"
          :key="building.id"
          class="command-panel__button command-panel__button--build"
          :aria-pressed="buildingType === building.id"
          :disabled="paused || isBuildingAtLimit(building.id) || !canAfford(stock, building.cost)"
          @mousedown.prevent
          @click="startBuilding(building.id)">
        <span class="command-panel__label">{{ building.name }} {{ building.size }}×{{ building.size }} ({{ buildingCount(building.id) }}/{{ building.maxPerGroup }})</span>
        <span class="command-panel__cost">
          <span
              v-for="part in costParts(building.cost, stock)"
              :key="part.resource"
              class="command-panel__part"
              :class="{ 'command-panel__part--missing': part.missing }">{{ part.text }}</span>
        </span>
      </button>
    </div>
    <template v-if="buildingType">
      <div class="command-panel__hint">ЛКМ — построить<br>ПКМ или Esc — отменить</div>
      <button class="command-panel__button command-panel__button--cancel" @click="cancelBuilding">Отмена</button>
    </template>
    <MarketPanel v-if="selectedMarket" :key="selectedMarket.id" :market="selectedMarket" />
    <button
        v-for="command in commands"
        :key="command.id"
        class="command-panel__button"
        :class="{ 'command-panel__button--spawn': command.action === 'world/spawnUnit' }"
        :disabled="command.action === 'world/spawnUnit' && (isProducing || isConstructing || isAtLimit(command.payload) || isUnaffordable(command.payload))"
        @mousedown.prevent
        @click="() => run(command)">
      <span
          v-if="production !== null && production.unitType === command.payload"
          class="command-panel__progress"
          :style="{ width: progressPercent + '%' }" />
      <span class="command-panel__label">{{ buttonLabel(command) }}</span>
      <span v-if="command.payload" class="command-panel__cost">
        <span
            v-for="part in costParts(UNIT_TYPES[command.payload].cost, spawnStock)"
            :key="part.resource"
            class="command-panel__part"
            :class="{ 'command-panel__part--missing': part.missing }">{{ part.text }}</span>
      </span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useStore } from 'vuex'
import { COMMANDS, OBJECT_TYPES, UNIT_TYPES } from '@/game/config'
import MarketPanel from './MarketPanel.vue'
import { getBuildingType } from '@/game/building'
import { isMarket } from '@/game/market'
import { canAfford, emptyStock } from '@/game/mining'
import type { Command, Nation, ProductionJob, ResourceCost, ResourceType, StaticObject, Unit } from '@/game/types'

const store = useStore()
const isRunning = computed<boolean>(() => store.getters['game/isRunning'])
const paused = computed<boolean>(() => store.getters['game/getPaused'])
const buildingType = computed<string | null>(() => store.getters['construction/getTypeId'])
const buildings = Object.keys(OBJECT_TYPES).flatMap((id) => {
  const type = getBuildingType(id)
  return type ? [{ id, name: type.name, size: type.size, maxPerGroup: type.maxPerGroup, cost: type.cost }] : []
})
const startBuilding = (typeId: string) => store.dispatch('construction/start', typeId)
const cancelBuilding = () => store.dispatch('construction/cancel')
const collapsed = ref<boolean>(false)

// Нация, от имени которой строятся здания
const selectedGroup = computed<number>(() => store.getters['construction/getGroup'])
const nations = computed<Nation[]>(() => store.getters['nations/getAll'])
const selectedNationName = computed<string>(() => store.getters['nations/getName'](selectedGroup.value))
const chooseGroup = (group: number) => store.dispatch('construction/setGroup', group)

const RESOURCE_SHORT: Record<ResourceType, string> = {
  wood: 'дерево',
  stone: 'камень',
  ore: 'руда',
  gold: 'золото',
}

const resourcePart = (resource: ResourceType, amount: number | undefined, stock?: Record<ResourceType, number>) => ({
  resource,
  text: `${RESOURCE_SHORT[resource]} ${amount}`,
  missing: (stock?.[resource] ?? 0) < (amount ?? 0),
})

// Запас ресурсов выбранной группы
const stock = computed<Record<ResourceType, number>>(() =>
    store.getters['world/getResources'](selectedGroup.value) ?? emptyStock())

const costParts = (cost: ResourceCost, groupStock?: Record<ResourceType, number>) =>
    (Object.keys(cost) as ResourceType[]).map((resource, index) => {
      // у всех частей цены, кроме первой, впереди разделитель ' · '
      const part = resourcePart(resource, cost[resource], groupStock)
      return index > 0 ? { ...part, text: ' · ' + part.text } : part
    })

// Сколько живых зданий этого типа уже есть у выбранной группы: у каждой группы свой лимит
const buildingCount = (typeId: string) =>
    store.getters['world/countObjectsOfType'](selectedGroup.value, typeId)
const isBuildingAtLimit = (typeId: string) => {
  const type = getBuildingType(typeId)
  return type !== null && buildingCount(typeId) >= type.maxPerGroup
}
const selectedUnits = computed(() => store.getters['selection/getSelectedUnits'])
const selected = computed<StaticObject | Unit | null>(() => store.getters['selection/getSelected'])

const selectedMarket = computed<StaticObject | null>(() => {
  const building = selected.value
  return building && !('target' in building) && isMarket(building) ? building : null
})

// Задание производства выбранного здания
const production = computed<ProductionJob | null>(() => {
  const building = selected.value
  if (!building) {
    return null
  }
  return store.getters['world/getProductionByBuilding'](building.id)
})
const isProducing = computed(() => production.value !== null)

// Недостроенное здание пока не создаёт юнитов. Кнопки спавна заблокированы до конца стройки
const isConstructing = computed(() => {
  const building = selected.value
  return building !== null && store.getters['world/getConstructionByObject'](building.id) !== null
})
const progressPercent = computed(() => {
  const job = production.value
  if (!job) {
    return 0
  }
  return Math.floor(Math.min(1, job.elapsed / job.duration) * 100)
})

// Сколько юнитов этого типа уже живо у группы выбранного здания
const unitCount = (unitType?: string) => {
  const building = selected.value
  if (!building || unitType === undefined) {
    return 0
  }
  return store.getters['world/countUnitsOfType'](building.group, unitType)
}

const isAtLimit = (unitType?: string) =>
    unitType !== undefined && unitCount(unitType) >= UNIT_TYPES[unitType].maxPerGroup

const spawnStock = computed<Record<ResourceType, number> | undefined>(() => {
  const building = selected.value
  return building ? store.getters['world/getResources'](building.group) : undefined
})
const isUnaffordable = (unitType?: string) =>
    unitType !== undefined && !canAfford(spawnStock.value, UNIT_TYPES[unitType].cost)

// Подпись кнопки спавна: счётчик по лимиту, а во время производства - проценты готовности
const buttonLabel = (command: Command) => {
  if (command.action !== 'world/spawnUnit' || command.payload === undefined) {
    return command.label
  }
  if (production.value && production.value.unitType === command.payload) {
    return `${command.label} (${progressPercent.value}%)`
  }
  return `${command.label} (${unitCount(command.payload)}/${UNIT_TYPES[command.payload].maxPerGroup})`
}

// Кнопки спавна выбранного здания: по одной на каждый тип юнита
const spawnCommands = computed<Command[]>(() => {
  const building = selected.value
  if (!building || !(building.type in OBJECT_TYPES)) {
    return []
  }
  const type = OBJECT_TYPES[building.type]
  const spawns = 'spawns' in type ? type.spawns ?? [] : []
  return spawns.map((unitType) => ({
    id: 'spawn-' + unitType,
    label: 'Создать: ' + UNIT_TYPES[unitType].name,
    action: 'world/spawnUnit',
    payload: unitType,
  }))
})

const commands = computed<Command[]>(() => {
  if (!isRunning.value) {
    return []
  }
  if (selectedUnits.value.length > 0) {
    return [COMMANDS.destroy]
  }
  return spawnCommands.value
})

const run = (command: Command) => {
  store.dispatch(command.action, command.payload)
}
</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.command-panel {
  position: absolute;
  right: 30px;
  bottom: 30px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 14px;
  background: $panel-background;
  border-radius: $panel-radius;

  // сворачивает и разворачивает панель
  &__toggle {
    padding: 2px 8px;
    border: 0;
    border-radius: $button-radius;
    background: transparent;
    color: $panel-text-color;
    font: inherit;
    font-weight: bold;
    text-align: left;
    cursor: pointer;

    &:hover {
      background: $panel-background-hover;
    }
  }
  
  &--collapsed {
    padding: 4px;
  }

  &--collapsed > :not(&__toggle) {
    display: none;
  }

  &__groups {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  // Цвет нации из сценария, выбранная обведена кольцом
  &__group {
    min-width: 26px;
    padding: 4px 6px;
    border: 0;
    border-radius: $button-radius;
    color: $panel-text-color;
    font-weight: bold;
    cursor: pointer;
    opacity: 0.55;

    &[aria-pressed='true'] {
      opacity: 1;
      box-shadow: inset 0 0 0 2px #fff;
    }
  }

  &__cost {
    position: relative;
    display: block;
    color: $panel-text-color;
    font-size: 13px;
  }

  &__part {
    &--missing {
      color: $warning-color;
      font-weight: bold;
    }
  }

  &__buildings {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 6px;
  }

  &__hint {
    color: $panel-text-color;
    font-size: 13px;
  }

  &__button {
    position: relative;
    padding: 6px 12px;
    border: 0;
    border-radius: $button-radius;
    background: $danger-color;
    color: $panel-text-color;
    cursor: pointer;

    &:hover {
      background: $danger-color-hover;
    }

    &:disabled {
      cursor: default;
      opacity: 0.8;
    }

    &--spawn {
      background: $action-color;

      &:hover {
        background: $action-color-hover;
      }
    }

    &--build {
      background: $action-color;

      &:hover,
      &[aria-pressed='true'] {
        background: $action-color-hover;
      }

      &[aria-pressed='true'] {
        box-shadow: inset 0 0 0 2px $selected-color;
      }
    }

    &--cancel {
      background: $cancel-button-background;
    }
  }

  &__progress {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    background: rgba(255, 255, 255, 0.35);
    pointer-events: none;
  }

  &__label {
    position: relative;
  }
}
</style>
