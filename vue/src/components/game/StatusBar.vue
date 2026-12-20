<template>
  <div class="status-bar" :class="{ 'status-bar--progress': progress }" :style="barStyle">
    <div class="status-bar__fill" :style="fillStyle" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from 'vuex'

const props = withDefaults(defineProps<{
  value: number
  max: number
  group?: number
  progress?: boolean
  offset?: number
  width?: number
}>(), { group: undefined, progress: false, offset: 0, width: 36 })

const store = useStore()
const ratio = computed(() => Math.max(0, Math.min(1, props.value / props.max)))
const hpColor = computed(() => (ratio.value > 0.6 ? '#22c55e' : ratio.value > 0.3 ? '#eab308' : '#ef4444'))

const barStyle = computed(() => ({
  top: -props.offset - (props.progress ? 28 : 14) + 'px',
  width: props.width + 'px',
  borderColor: props.group === undefined ? undefined : store.getters['nations/getColor'](props.group),
}))

const fillStyle = computed(() => ({ width: ratio.value * 100 + '%', backgroundColor: props.progress ? undefined : hpColor.value }))
</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.status-bar {
  position: absolute;
  left: 50%;
  height: 6px;
  border: $outline-width solid $outline-color;
  background: $hp-bar-background;
  transform: translateX(-50%);

  &__fill {
    height: 100%;
  }

  &--progress &__fill {
    background: $action-color;
  }
}
</style>
