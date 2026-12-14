<!-- Панель рынка: обмен ресурсов группы рынка с комиссией -->
<template>
  <div class="market-panel">
    <div class="market-panel__title">Рынок · комиссия {{ feePercent }}%</div>
    <div v-if="constructing" class="market-panel__hint">Рынок строится — торговля откроется после постройки</div>
    <template v-else>
      <div class="market-panel__row">
        <span class="market-panel__caption">Отдать</span>
        <button
            v-for="resource in resources"
            :key="'from-' + resource"
            class="market-panel__choice"
            :aria-pressed="from === resource"
            @mousedown.prevent
            @click="chooseFrom(resource)">
          {{ RESOURCE_SHORT[resource] }} {{ stock[resource] }}
        </button>
      </div>
      <div class="market-panel__row">
        <span class="market-panel__caption">Получить</span>
        <button
            v-for="resource in resources"
            :key="'to-' + resource"
            class="market-panel__choice"
            :aria-pressed="to === resource"
            :disabled="resource === from"
            @mousedown.prevent
            @click="to = resource">
          {{ RESOURCE_SHORT[resource] }}
        </button>
      </div>
      <div class="market-panel__row">
        <span class="market-panel__caption">Партия</span>
        <button
            v-for="lot in lots"
            :key="'lot-' + lot"
            class="market-panel__choice"
            :aria-pressed="amount === lot"
            @mousedown.prevent
            @click="amount = lot">
          {{ lot }}
        </button>
      </div>
      <div class="market-panel__quote" :class="{ 'market-panel__quote--missing': !affordable }">
        {{ quote.give }} {{ RESOURCE_SHORT[from] }} → {{ quote.receive }} {{ RESOURCE_SHORT[to] }}
        <span class="market-panel__fee">(комиссия {{ quote.fee }} {{ RESOURCE_SHORT[to] }})</span>
      </div>
      <button
          class="market-panel__trade"
          :disabled="!canTrade"
          @mousedown.prevent
          @click="trade">
        {{ affordable ? 'Обменять' : 'Не хватает ресурса' }}
      </button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useStore } from 'vuex'
import { MARKET_FEE, MARKET_LOTS, MARKET_RESOURCES, exchangeQuote } from '@/game/market'
import { emptyStock } from '@/game/mining'
import type { ResourceType, StaticObject } from '@/game/types'

// Панель только показывает курс и отправляет сделку в стор (world/exchangeResources)
const props = defineProps<{
  market: StaticObject
}>()

const store = useStore()

const RESOURCE_SHORT: Record<ResourceType, string> = {
  wood: 'дерево',
  stone: 'камень',
  ore: 'руда',
  gold: 'золото',
}

const resources = MARKET_RESOURCES
const lots = MARKET_LOTS
const feePercent = Math.round(MARKET_FEE * 100)

const from = ref<ResourceType>('wood')
const to = ref<ResourceType>('stone')
const amount = ref<number>(MARKET_LOTS[0])

// отдать и получить один и тот же ресурс нельзя: меняем «получить» на другой
const chooseFrom = (resource: ResourceType) => {
  from.value = resource
  if (to.value === resource) {
    to.value = resources.find((r) => r !== resource) ?? resource
  }
}

const paused = computed<boolean>(() => store.getters['game/getPaused'])
const constructing = computed(() => store.getters['world/getConstructionByObject'](props.market.id) !== null)
const stock = computed<Record<ResourceType, number>>(() =>
  store.getters['world/getResources'](props.market.group) ?? emptyStock())
const quote = computed(() => exchangeQuote(from.value, to.value, amount.value))
const affordable = computed(() => stock.value[from.value] >= quote.value.give)
const canTrade = computed(() => !paused.value && affordable.value && quote.value.receive > 0)

const trade = () => {
  store.dispatch('world/exchangeResources', {
    marketId: props.market.id,
    from: from.value,
    to: to.value,
    amount: amount.value,
  })
}
</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.market-panel {
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: $panel-text-color;

  &__title {
    font-weight: bold;
  }

  &__hint {
    font-size: 13px;
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  &__caption {
    width: 64px;
    font-size: 13px;
  }

  &__choice {
    padding: 3px 8px;
    border: 0;
    border-radius: $button-radius;
    background: $cancel-button-background;
    color: $panel-text-color;
    font-size: 13px;
    cursor: pointer;

    &[aria-pressed='true'] {
      background: $action-color;
      box-shadow: inset 0 0 0 2px $selected-color;
    }

    &:disabled {
      cursor: default;
      opacity: 0.4;
    }
  }

  &__quote {
    font-size: 14px;

    &--missing {
      color: $warning-color;
    }
  }

  &__fee {
    opacity: 0.7;
    font-size: 12px;
  }

  &__trade {
    padding: 6px 12px;
    border: 0;
    border-radius: $button-radius;
    background: $action-color;
    color: $panel-text-color;
    cursor: pointer;

    &:hover {
      background: $action-color-hover;
    }

    &:disabled {
      cursor: default;
      opacity: 0.6;
    }
  }
}
</style>
