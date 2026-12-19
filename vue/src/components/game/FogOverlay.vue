<!-- Слой тумана войны над землёй -->
<template>
  <canvas
      v-show="active"
      ref="canvas"
      class="fog-overlay"
      :width="FOG_COLS"
      :height="FOG_ROWS"
      :style="style" />
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useStore } from 'vuex'
import { MAP } from '@/game/config'
import { FOG_COLS, FOG_ROWS, paintFogImage } from '@/game/fog'
import type { FogGrid } from '@/game/fog'

const store = useStore()
const canvas = ref<HTMLCanvasElement | null>(null)
const active = computed<boolean>(() => store.getters['fog/isActive'])
const viewer = computed<number>(() => store.getters['fog/getViewer'])
const version = computed<number>(() => store.getters['fog/getVersion'])

const style = computed(() => {
  const { cols, rows } = store.getters['world/getTerrainMap']
  const dx = Math.max(0, (MAP.width - cols * MAP.cell) / 2)
  const dy = Math.max(0, (MAP.height - rows * MAP.cell) / 2)
  return {
    left: -MAP.width / 2 + 'px',
    top: -MAP.height / 2 + 'px',
    width: MAP.width + 'px',
    height: MAP.height + 'px',
    clipPath: dx || dy ? `inset(${dy}px ${dx}px)` : undefined,
  }
})

let image: ImageData | null = null

const draw = () => {
  const context = canvas.value?.getContext('2d')
  if (!context || !active.value) {
    return
  }
  image ??= context.createImageData(FOG_COLS, FOG_ROWS)
  const grid: FogGrid | null = store.getters['fog/getGrid'](viewer.value)
  paintFogImage(grid, image.data)
  context.putImageData(image, 0, 0)
}

watch([version, viewer, active], draw, { flush: 'post' })
onMounted(draw)
</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.fog-overlay {
  position: absolute;
  pointer-events: none;

  @include iso-flat;
}
</style>
