<template>
  <div class="game-ground">
    <div class="game-ground__grass" :style="groundStyle" />
    <div
        v-for="run in terrainRuns"
        :key="run.key"
        class="game-ground__zone"
        :class="`game-ground__zone--${run.cls}`"
        :style="runStyle(run)" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from 'vuex'
import { MAP } from '@/game/config'
import { CELL_LAKE, CELL_MOUNTAIN, CELL_RIVER_H, CELL_RIVER_V, CELL_SAND, terrainRects } from '@/game/terrain'
import type { TerrainMap, TerrainRect } from '@/game/terrain'

const TEXTURE_SIZE = 250

const props = defineProps<{
  terrainMap?: TerrainMap
}>()

const store = useStore()

const activeMap = computed<TerrainMap>(() => props.terrainMap ?? store.getters['world/getTerrainMap'])

const groundStyle = computed(() => {
  const { width, height } = activeMap.value
  return {
    left: -width / 2 + 'px',
    top: -height / 2 + 'px',
    width: width + 'px',
    height: height + 'px',
    backgroundSize: `${MAP.cell}px ${MAP.cell}px, ${MAP.cell}px ${MAP.cell}px, ${TEXTURE_SIZE}px ${TEXTURE_SIZE}px`,
  }
})

const RUN_CLASS: Record<number, string> = {
  [CELL_SAND]: 'sand',
  [CELL_LAKE]: 'lake',
  [CELL_RIVER_H]: 'river',
  [CELL_RIVER_V]: 'river-v',
  [CELL_MOUNTAIN]: 'mountain',
}

interface TerrainRun extends TerrainRect {
  key: string
  cls: string
}

const terrainRuns = computed<TerrainRun[]>(() =>
    terrainRects(activeMap.value).flatMap((rect) => {
      const cls = RUN_CLASS[rect.code] ?? ''
      return cls ? [{ ...rect, cls, key: `${rect.code}:${rect.col}:${rect.row}` }] : []
    }))

const runStyle = (run: TerrainRun) => {
  const { width, height } = activeMap.value
  const left = -width / 2 + run.col * MAP.cell
  const top = -height / 2 + run.row * MAP.cell
  return {
    left: left + 'px',
    top: top + 'px',
    width: run.cols * MAP.cell + 'px',
    height: run.rows * MAP.cell + 'px',
    transformOrigin: `${-left}px ${-top}px`,
    backgroundSize: `${TEXTURE_SIZE}px ${TEXTURE_SIZE}px`,
    backgroundPosition: `${-(left + width / 2) % TEXTURE_SIZE}px ${-(top + height / 2) % TEXTURE_SIZE}px`,
  }
}
</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.game-ground__grass {
  position: absolute;
  background-color: $ground-color;
  background-image:
      linear-gradient(to right, $grid-line-color 1px, transparent 1px),
      linear-gradient(to bottom, $grid-line-color 1px, transparent 1px),
      url('../../assets/grass.svg');

  @include iso-flat;
}

.game-ground__zone {
  position: absolute;

  @include iso-flat;

  &--lake {
    background-color: $water-color;
    background-image: url('../../assets/lake.svg');
  }

  &--river {
    background-color: $water-color;
    background-image: url('../../assets/river.svg');
  }

  &--river-v {
    background-color: $water-color;
    background-image: url('../../assets/river-vertical.svg');
  }

  &--sand {
    background-color: $sand-color;
    background-image: url('../../assets/sand.svg');
  }

  &--mountain {
    background-image: url('../../assets/mountain.svg');
  }
}
</style>