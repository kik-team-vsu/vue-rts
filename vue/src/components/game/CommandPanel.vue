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
            v-for="building in buildingButtons"
            :key="building.id"
            class="command-panel__button command-panel__button--build"
            :class="{ 'command-panel__button--active': buildingType === building.id }"
            :disabled="building.disabled"
            @mousedown.prevent
            @click="() => startBuilding(building.id)">
          <span class="command-panel__label">{{ building.label }}</span>
          <span class="command-panel__cost">
            <span
                v-for="part in building.cost"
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
          :class="{ 'command-panel__button--spawn': command.spawn }"
          :disabled="command.disabled"
          @mousedown.prevent
          @click="() => run(command)">
        <span v-if="command.producing" class="command-panel__progress" :style="progressStyle" />
        <span class="command-panel__label">{{ command.label }}</span>
        <span v-if="command.spawn" class="command-panel__cost">
          <span
              v-for="part in command.cost"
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
import MarketPanel from './MarketPanel.vue'
import { getBuildingType } from '@/game/building'
import { COMMANDS, OBJECT_TYPES, UNIT_TYPES } from '@/game/config'
import { isMarket } from '@/game/market'
import { canAfford, emptyStock } from '@/game/mining'
import type { ResourceStock } from '@/game/mining'
import { RESOURCE_NAMES } from '@/game/modes'
import type { Command, Nation, ProductionJob, ResourceCost, ResourceType, StaticObject, Unit } from '@/game/types'

const buildings = Object.keys(OBJECT_TYPES).flatMap((id) => {
  const type = getBuildingType(id)
  return type ? [{ ...type, id }] : []
})

const store = useStore()
const collapsed = ref<boolean>(false)
const isRunning = computed<boolean>(() => store.getters['game/isRunning'])
const paused = computed<boolean>(() => store.getters['game/getPaused'])
const buildingType = computed<string | null>(() => store.getters['construction/getTypeId'])
const selectedGroup = computed<number>(() => store.getters['construction/getGroup'])
const nations = computed<Nation[]>(() => store.getters['nations/getAll'])
const selectedNationName = computed<string>(() => store.getters['nations/getName'](selectedGroup.value))
const stock = computed<ResourceStock>(() => store.getters['world/getResources'](selectedGroup.value) ?? emptyStock())
const selectedUnits = computed<Unit[]>(() => store.getters['selection/getSelectedUnits'])
const selected = computed<StaticObject | Unit | null>(() => store.getters['selection/getSelected'])
const selectedMarket = computed(() => (isMarket(selected.value) ? selected.value : null))
const production = computed<ProductionJob | null>(() =>
  selected.value ? store.getters['world/getProductionByBuilding'](selected.value.id) : null)
const isConstructing = computed(() =>
  !!selected.value && store.getters['world/getConstructionByObject'](selected.value.id) !== null)
const progressPercent = computed(() =>
  production.value ? Math.floor(Math.min(1, production.value.elapsed / production.value.duration) * 100) : 0)
const progressStyle = computed(() => ({ width: progressPercent.value + '%' }))
const spawnStock = computed<ResourceStock | undefined>(() =>
  selected.value ? store.getters['world/getResources'](selected.value.group) : undefined)

const startBuilding = (typeId: string) => store.dispatch('construction/start', typeId)
const cancelBuilding = () => store.dispatch('construction/cancel')
const chooseGroup = (group: number) => store.dispatch('construction/setGroup', group)
const run = (command: Command) => store.dispatch(command.action, command.payload)

const costParts = (cost: ResourceCost, groupStock?: ResourceStock) =>
  (Object.keys(cost) as ResourceType[]).map((resource, index) => ({
    resource,
    text: `${index > 0 ? ' · ' : ''}${RESOURCE_NAMES[resource]} ${cost[resource]}`,
    missing: (groupStock?.[resource] ?? 0) < (cost[resource] ?? 0),
  }))

const buildingButtons = computed(() => buildings.map((building) => {
  const count: number = store.getters['world/countObjectsOfType'](selectedGroup.value, building.id)
  return {
    id: building.id,
    label: `${building.name} ${building.size}×${building.size} (${count}/${building.maxPerGroup})`,
    disabled: paused.value || count >= building.maxPerGroup || !canAfford(stock.value, building.cost),
    cost: costParts(building.cost, stock.value),
  }
}))

const spawnCommand = (building: StaticObject | Unit, unitType: string) => {
  const type = UNIT_TYPES[unitType]
  const count: number = store.getters['world/countUnitsOfType'](building.group, unitType)
  const producing = production.value !== null && production.value.unitType === unitType
  const label = 'Создать: ' + type.name
  return {
    id: 'spawn-' + unitType,
    label: producing ? `${label} (${progressPercent.value}%)` : `${label} (${count}/${type.maxPerGroup})`,
    action: 'world/spawnUnit',
    payload: unitType,
    spawn: true,
    producing,
    disabled: production.value !== null || isConstructing.value || count >= type.maxPerGroup || !canAfford(spawnStock.value, type.cost),
    cost: costParts(type.cost, spawnStock.value),
  }
}

const destroyCommand = { ...COMMANDS.destroy, spawn: false, producing: false, disabled: false, cost: [] }

const commands = computed(() => {
  if (selectedUnits.value.length > 0) {
    return [destroyCommand]
  }
  const building = selected.value
  return building ? (getBuildingType(building.type)?.spawns ?? []).map((unitType) => spawnCommand(building, unitType)) : []
})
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
    font: inherit;
    font-weight: bold;
    text-align: left;

    @include button(transparent, 2px 8px, $panel-background-hover);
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
    font-weight: bold;
    opacity: 0.55;

    @include button(null, 4px 6px);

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

  &__part--missing {
    color: $warning-color;
    font-weight: bold;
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

    @include button($danger-color, $hover: $danger-color-hover);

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
