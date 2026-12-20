<template>
  <div class="save-menu">
    <h3 class="save-menu__title">Сохранения</h3>
    <div v-for="slot in slots" :key="slot.slot" class="save-menu__slot">
      <span class="save-menu__slot-number">Слот {{ slot.slot }}</span>
      <span v-if="slot.empty" class="save-menu__empty">— пусто —</span>
      <span v-else class="save-menu__info">
        {{ formatTime(slot.timestamp) }}
        <small>({{ scenarioName(slot.scenarioId) }}, {{ modeName(slot.mode) }})</small>
      </span>
      <div class="save-menu__actions">
        <button class="save-menu__button" @click="() => save(slot.slot)" title="Сохранить">Сохранить</button>
        <button class="save-menu__button" :disabled="slot.empty" @click="() => load(slot.slot)" title="Загрузить слот">Загрузить</button>
        <button class="save-menu__button" :disabled="slot.empty" @click="() => del(slot.slot)" title="Удалить слот">Удалить</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, computed } from 'vue'
import { useStore } from 'vuex'
import { findScenarioById } from '@/game/scenarios'
import { getModeInfo } from '@/game/modes'

const store = useStore()
const slots = computed(() => store.state.save.slots)

const scenarioName = (id) => findScenarioById(id)?.name ?? id
const modeName = (id) => getModeInfo(id).name
const formatTime = (timestamp) => new Date(timestamp).toLocaleString()

onMounted(() => store.dispatch('save/refreshSlots'))

const save = (slot) => {
  store.dispatch('save/saveGame', slot)
  store.dispatch('save/refreshSlots')
}
const load = (slot) => store.dispatch('save/loadGame', slot)
const del = (slot) => {
  store.dispatch('save/deleteSave', slot)
  store.dispatch('save/refreshSlots')
}
</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.save-menu {
  padding: 12px;
  background: #1e1e2e;
  color: #eee;
  border-radius: 8px;
  font-family: sans-serif;
  max-width: 500px;

  &__title {
    margin: 0 0 10px;
  }

  &__slot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 0;
    border-bottom: 1px solid #333;
  }

  &__slot-number {
    font-weight: bold;
    min-width: 60px;
  }

  &__empty {
    color: #888;
    font-style: italic;
  }

  &__info {
    flex: 1;
    font-size: 0.85em;
  }

  &__actions {
    display: flex;
    gap: 4px;
  }

  &__button {
    background: #3b82f6;
    color: white;
    border: none;
    border-radius: $button-radius;
    padding: 4px 8px;
    cursor: pointer;
    font-size: 0.8em;

    &:disabled {
      background: #555;
      cursor: not-allowed;
    }

    &:hover:not(:disabled) {
      background: #2563eb;
    }
  }
}
</style>