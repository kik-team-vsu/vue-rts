<template>
  <div class="game-ground">
    <div class="game-ground__grass" :style="groundStyle" />
    <div
        v-for="run in terrainRuns"
        :key="run.key"
        class="game-ground__zone"
        :class="run.modifier"
        :style="run.style" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from 'vuex'
import { MAP } from '@/game/config'
import { boxStyle } from '@/game/coords'
import { CELL_SAND, CELL_WATER, terrainRects } from '@/game/terrain'
import type { TerrainMap, TerrainRect } from '@/game/terrain'

const TEXTURE_SIZE = 250
const RUN_MODIFIERS: Record<number, string> = {
  [CELL_SAND]: 'game-ground__zone--sand',
  [CELL_WATER]: 'game-ground__zone--water',
}

const props = defineProps<{
  terrainMap?: TerrainMap
}>()

const store = useStore()
const activeMap = computed<TerrainMap>(() => props.terrainMap ?? store.getters['world/getTerrainMap'])

const groundStyle = computed(() => {
  const { width, height } = activeMap.value
  return {
    ...boxStyle(-width / 2, -height / 2, width, height),
    backgroundSize: `${MAP.cell}px ${MAP.cell}px, ${MAP.cell}px ${MAP.cell}px, ${TEXTURE_SIZE}px ${TEXTURE_SIZE}px`,
  }
})

const runStyle = (run: TerrainRect) => {
  const { width, height } = activeMap.value
  const left = -width / 2 + run.col * MAP.cell
  const top = -height / 2 + run.row * MAP.cell
  return {
    ...boxStyle(left, top, run.cols * MAP.cell, run.rows * MAP.cell),
    transformOrigin: `${-left}px ${-top}px`,
    backgroundSize: `${TEXTURE_SIZE}px ${TEXTURE_SIZE}px`,
    backgroundPosition: `${-(left + width / 2) % TEXTURE_SIZE}px ${-(top + height / 2) % TEXTURE_SIZE}px`,
  }
}

const terrainRuns = computed(() => terrainRects(activeMap.value)
  .filter((rect) => RUN_MODIFIERS[rect.code])
  .map((rect) => ({
    key: `${rect.code}:${rect.col}:${rect.row}`,
    modifier: RUN_MODIFIERS[rect.code],
    style: runStyle(rect),
  })))
</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.game-ground {
  &__grass {
    position: absolute;
    background-color: $ground-color;
    background-image:
        linear-gradient(to right, $grid-line-color 1px, transparent 1px),
        linear-gradient(to bottom, $grid-line-color 1px, transparent 1px),
        url('../../assets/grass.svg');

    @include iso-flat;
  }

  &__zone {
    position: absolute;

    @include iso-flat;

    &--water {
      background-color: $water-color;
      background-image: url('../../assets/water.svg');
    }

    &--sand {
      background-color: $sand-color;
      background-image: url('../../assets/sand.svg');
    }
  }
}
</style>
