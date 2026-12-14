<!-- Слой тумана войны над землёй: одна секция карты - один пиксель холста -->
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

// Холст FOG_COLS × FOG_ROWS растянут на всю карту и положен ромбом, как земля.
// Браузер сглаживает растянутые пиксели - у края обзора туман мягко рассеивается.
// Компонент только рисует сетку группы viewer из стора fog
const store = useStore()
const canvas = ref<HTMLCanvasElement | null>(null)
const active = computed<boolean>(() => store.getters['fog/isActive'])
const viewer = computed<number>(() => store.getters['fog/getViewer'])
const version = computed<number>(() => store.getters['fog/getVersion'])

const style = {
  left: -MAP.width / 2 + 'px',
  top: -MAP.height / 2 + 'px',
  width: MAP.width + 'px',
  height: MAP.height + 'px',
}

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

  // ромбовидная карта, как у земли
  @include iso-flat;
}
</style>
