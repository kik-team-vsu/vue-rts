<template>
  <div
      v-if="isRunning"
      class="command-panel"
      :class="{ 'command-panel--collapsed': collapsed }"
      @mousedown.stop
      @contextmenu.prevent="() => cancelBuilding()">
    <button
        class="command-panel__toggle"
        :aria-expanded="!collapsed"
        @mousedown.prevent
        @click="() => collapsed = !collapsed">
      Строительство
    </button>
    <div v-show="!collapsed" class="command-panel__content">
      <div class="command-panel__groups">
        <button
            v-for="nation in nations"
            :key="nation.id"
            class="command-panel__group"
            :class="{ 'command-panel__group--active': selectedGroup === nation.id }"
            :aria-label="nation.name"
            :style="{ backgroundColor: nation.color }"
            :title="nation.name"
            @mousedown.prevent
            @click="() => chooseGroup(nation.id)">
          {{ nation.id }}
        </button>
      </div>
      <div class="command-panel__hint">Нация: {{ selectedNationName }}</div>
      <div class="command-panel__buildings">
        <button
            v-for="building in buildings"
            :key="building.id"
            class="command-panel__button command-panel__button--build"
            :class="{ 'command-panel__button--active': buildingType === building.id }"
            :disabled="isBuildingDisabled(building.id, building.cost)"
            @mousedown.prevent
            @click="() => startBuilding(building.id)">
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
        <button class="command-panel__button command-panel__button--cancel" @click="() => cancelBuilding()">Отмена</button>
      </template>
      <MarketPanel v-if="selectedMarket" :key="selectedMarket.id" :market="selectedMarket" />
      <button
          v-for="command in commands"
          :key="command.id"
          class="command-panel__button"
          :class="{ 'command-panel__button--spawn': command.action === 'world/spawnUnit' }"
          :disabled="isCommandDisabled(command)"
          @mousedown.prevent
          @click="() => run(command)">
        <span
            v-if="isProducingUnit(command.payload)"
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
import { RESOURCE_NAMES } from '@/game/modes'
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

const selectedGroup = computed<number>(() => store.getters['construction/getGroup'])
const nations = computed<Nation[]>(() => store.getters['nations/getAll'])
const selectedNationName = computed<string>(() => store.getters['nations/getName'](selectedGroup.value))
const chooseGroup = (group: number) => store.dispatch('construction/setGroup', group)

const stock = computed<Record<ResourceType, number>>(() =>
    store.getters['world/getResources'](selectedGroup.value) ?? emptyStock())

const costParts = (cost: ResourceCost, groupStock?: Record<ResourceType, number>) =>
    (Object.keys(cost) as ResourceType[]).map((resource, index) => ({
      resource,
      text: `${index > 0 ? ' · ' : ''}${RESOURCE_NAMES[resource]} ${cost[resource]}`,
      missing: (groupStock?.[resource] ?? 0) < (cost[resource] ?? 0),
    }))

const buildingCount = (typeId: string) =>
    store.getters['world/countObjectsOfType'](selectedGroup.value, typeId)
const isBuildingAtLimit = (typeId: string) => buildingCount(typeId) >= (getBuildingType(typeId)?.maxPerGroup ?? 0)
const isBuildingDisabled = (typeId: string, cost: ResourceCost) => paused.value || isBuildingAtLimit(typeId) || !canAfford(stock.value, cost)
const selectedUnits = computed(() => store.getters['selection/getSelectedUnits'])
const selected = computed<StaticObject | Unit | null>(() => store.getters['selection/getSelected'])

const selectedMarket = computed(() => (isMarket(selected.value) ? selected.value : null))

const production = computed<ProductionJob | null>(() =>
  selected.value ? store.getters['world/getProductionByBuilding'](selected.value.id) : null)
const isProducing = computed(() => production.value !== null)

const isConstructing = computed(() =>
  !!selected.value && store.getters['world/getConstructionByObject'](selected.value.id) !== null)
const progressPercent = computed(() =>
  production.value ? Math.floor(Math.min(1, production.value.elapsed / production.value.duration) * 100) : 0)

const unitCount = (unitType?: string) => (selected.value && unitType !== undefined
  ? store.getters['world/countUnitsOfType'](selected.value.group, unitType) : 0)

const isAtLimit = (unitType?: string) =>
    unitType !== undefined && unitCount(unitType) >= UNIT_TYPES[unitType].maxPerGroup

const spawnStock = computed<Record<ResourceType, number> | undefined>(() =>
  selected.value ? store.getters['world/getResources'](selected.value.group) : undefined)
const isUnaffordable = (unitType?: string) =>
    unitType !== undefined && !canAfford(spawnStock.value, UNIT_TYPES[unitType].cost)

const isProducingUnit = (unitType?: string) => production.value !== null && production.value.unitType === unitType
const isCommandDisabled = (command: Command) => command.action === 'world/spawnUnit' &&
  (isProducing.value || isConstructing.value || isAtLimit(command.payload) || isUnaffordable(command.payload))

const buttonLabel = (command: Command) => {
  if (command.action !== 'world/spawnUnit' || command.payload === undefined) {
    return command.label
  }
  if (isProducingUnit(command.payload)) {
    return `${command.label} (${progressPercent.value}%)`
  }
  return `${command.label} (${unitCount(command.payload)}/${UNIT_TYPES[command.payload].maxPerGroup})`
}

const spawnCommands = computed<Command[]>(() => (getBuildingType(selected.value?.type ?? '')?.spawns ?? []).map((unitType) => ({
  id: 'spawn-' + unitType,
  label: 'Создать: ' + UNIT_TYPES[unitType].name,
  action: 'world/spawnUnit',
  payload: unitType,
})))

const commands = computed<Command[]>(() => (selectedUnits.value.length > 0 ? [COMMANDS.destroy] : spawnCommands.value))

const run = (command: Command) => store.dispatch(command.action, command.payload)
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

  &__content {
    display: contents;
  }

  &__groups {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  &__group {
    min-width: 26px;
    padding: 4px 6px;
    border: 0;
    border-radius: $button-radius;
    color: $panel-text-color;
    font-weight: bold;
    cursor: pointer;
    opacity: 0.55;

    &--active {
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

    &--spawn,
    &--build {
      background: $action-color;

      &:hover {
        background: $action-color-hover;
      }
    }

    &--active {
      background: $action-color-hover;
      box-shadow: inset 0 0 0 2px $selected-color;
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
