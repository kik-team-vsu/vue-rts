<!-- Таблица статистики партии: по каждой группе ресурсы и уничтоженные юниты и здания -->
<template>
  <table class="game-stats">
    <thead>
      <tr>
        <th class="game-stats__cell game-stats__cell--header">Нация</th>
        <th
            v-for="(name, resource) in RESOURCE_NAMES"
            :key="resource"
            class="game-stats__cell game-stats__cell--header">
          {{ name }}
        </th>
        <th class="game-stats__cell game-stats__cell--header">Убито юнитов</th>
        <th class="game-stats__cell game-stats__cell--header">Разрушено зданий</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in rows" :key="row.group">
        <td class="game-stats__cell" :style="{ color: nationColor(row.group) }">{{ nationName(row.group) }}</td>
        <td
            v-for="(name, resource) in RESOURCE_NAMES"
            :key="resource"
            class="game-stats__cell">
          {{ row.resources[resource] }}
        </td>
        <td class="game-stats__cell">{{ row.killedUnits }}</td>
        <td class="game-stats__cell">{{ row.killedBuildings }}</td>
      </tr>
    </tbody>
  </table>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from 'vuex'

const store = useStore()
const rows = computed(() => store.getters['stats/getRows'])
const nationName = (group: number): string => store.getters['nations/getName'](group)
const nationColor = (group: number): string => store.getters['nations/getColor'](group)

const RESOURCE_NAMES = {
  wood: 'Древесина',
  stone: 'Камень',
  ore: 'Руда',
  gold: 'Золото',
}
</script>

<style scoped lang="scss">
  .game-stats {
    border-collapse: collapse;
    font-size: 14px;

  &__cell {
    padding: 4px 10px;
    text-align: center;
  }

  &__cell--header {
    font-weight: normal;
    opacity: 0.7;
  }
}
</style>
