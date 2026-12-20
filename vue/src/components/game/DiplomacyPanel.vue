<template>
  <section class="diplomacy-panel" aria-label="Дипломатия">
    <label>
      Вести переговоры от имени
      <select v-model="selected" class="diplomacy-panel__field" @change="() => message = ''">
        <option v-for="nation in nations" :key="nation.id" :value="nation.id" class="diplomacy-panel__option">
          {{ nation.name }} · {{ strength(nation.id) }}
        </option>
      </select>
    </label>
    <div class="diplomacy-panel__hint">Сила нации — общий урон её юнитов в секунду</div>
    <div v-for="nation in others" :key="nation.id" class="diplomacy-panel__row">
      <div>
        <span class="diplomacy-panel__color" :style="{ backgroundColor: nation.color }" />
        {{ nation.name }} · {{ strength(nation.id) }}
        <div class="diplomacy-panel__hint">{{ allied(nation.id) ? 'Союз' : 'Война' }}</div>
      </div>
      <button class="diplomacy-panel__button" :disabled="paused" @mousedown.prevent @click="() => negotiate(nation)">
        {{ allied(nation.id) ? 'Объявить войну' : 'Предложить союз' }}
      </button>
    </div>
    <div v-if="!others.length">Нет других наций для переговоров</div>
    <div v-if="paused">Продолжите игру для переговоров</div>
    <div v-if="message" role="status">{{ message }}</div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useStore } from 'vuex'
import type { Nation } from '@/game/types'

const store = useStore()
const nations = computed<Nation[]>(() => store.getters['nations/getActive'])
const paused = computed<boolean>(() => store.getters['game/getPaused'])
const selected = ref<number>(store.getters['construction/getGroup'])
const others = computed(() => nations.value.filter((nation) => nation.id !== selected.value))
const message = ref('')

watch(nations, (list) => {
  if (!list.some((nation) => nation.id === selected.value)) {
    selected.value = list[0]?.id ?? 0
    message.value = ''
  }
}, { immediate: true })

const strength = (id: number) => store.getters['nations/getStrength'](id).toLocaleString('ru-RU')
const allied = (id: number) => store.getters['nations/areAllies'](selected.value, id)

const replies = {
  accepted: 'Союз заключён. У этой нации есть более сильный противник.',
  stronger: 'Отказ. Эта нация сильнее вашей.',
  'no-threat': 'Отказ. У этой нации нет более сильного противника.',
  war: 'Война объявлена.',
  unavailable: 'Переговоры недоступны.',
}

const negotiate = async (nation: Nation) => {
  const action = allied(nation.id) ? 'declareWar' : 'offerAlliance'
  const result: keyof typeof replies = await store.dispatch(`nations/${action}`, { from: selected.value, to: nation.id })
  message.value = `${nation.name} — ${replies[result]}`
}
</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.diplomacy-panel {
  display: grid;
  gap: 10px;
  width: min(390px, 80vw);
  max-height: 65vh;
  overflow-y: auto;
  overflow-wrap: anywhere;
  font-size: 15px;

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-top: 8px;
    border-top: 1px solid #ffffff40;
  }

  &__hint {
    font-size: 13px;
    opacity: 0.85;
  }

  &__color {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 50%;
  }

  &__field,
  &__button {
    max-width: 100%;
    padding: 6px 10px;
    border: 1px solid #ffffff60;
    border-radius: $button-radius;
    background: $panel-background;
    color: $panel-text-color;
    cursor: pointer;
  }

  &__option {
    background: #222;
  }

  &__button {
    &:hover {
      background: $panel-background-hover;
    }

    &:disabled {
      opacity: 0.6;
      cursor: default;
    }
  }
}
</style>
