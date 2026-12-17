<template>
  <div class="save-menu">
    <h3>Sauvegardes</h3>
    <div v-for="slot in slots" :key="slot.slot" class="slot">
      <span class="slot-num">Slot {{ slot.slot }}</span>
      <span v-if="slot.empty" class="empty">— vide —</span>
      <span v-else class="info">
        {{ new Date(slot.timestamp).toLocaleString() }}
        <small>({{ slot.scenarioId }}, {{ slot.mode }})</small>
      </span>
      <div class="actions">
        <button @click="save(slot.slot)" title="Écraser ce slot">Sauvegarder</button>
        <button :disabled="slot.empty" @click="load(slot.slot)" title="Charger ce slot">Charger</button>
        <button :disabled="slot.empty" @click="del(slot.slot)" title="Supprimer ce slot">Supprimer</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, computed } from 'vue'
import { useStore } from 'vuex'

const store = useStore()
const slots = computed(() => store.state.save.slots)

onMounted(() => store.dispatch('save/refreshSlots'))

function save(slot) {
  store.dispatch('save/saveGame', slot)
  store.dispatch('save/refreshSlots')
}
function load(slot) {
  store.dispatch('save/loadGame', slot)
}
function del(slot) {
  store.dispatch('save/deleteSave', slot)
  store.dispatch('save/refreshSlots')
}
</script>

<style scoped>
.save-menu {
  padding: 12px;
  background: #1e1e2e;
  color: #eee;
  border-radius: 8px;
  font-family: sans-serif;
  max-width: 500px;
}
.save-menu h3 {
  margin: 0 0 10px;
}
.slot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid #333;
}
.slot-num {
  font-weight: bold;
  min-width: 60px;
}
.empty {
  color: #888;
  font-style: italic;
}
.info {
  flex: 1;
  font-size: 0.85em;
}
.actions {
  display: flex;
  gap: 4px;
}
.actions button {
  background: #3b82f6;
  color: white;
  border: none;
  border-radius: 4px;
  padding: 4px 8px;
  cursor: pointer;
  font-size: 0.8em;
}
.actions button:disabled {
  background: #555;
  cursor: not-allowed;
}
.actions button:hover:not(:disabled) {
  background: #2563eb;
}
</style>