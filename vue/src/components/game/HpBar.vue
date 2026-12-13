<!-- Компонент для отрисоки полоски жизней  -->
<template>
  <div class="hp-bar" :style="barStyle">
    <div class="hp-bar__fill" :style="fillStyle" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from 'vuex'

// полоска жизней над объектом, рамка - цвет группы
// offset - на сколько пикселей объект поднимается над точкой привязки (стены + крыша у зданий)
// width - ширина полоски в пикселях
const props = withDefaults(defineProps<{
  hp: number
  maxHp: number
  group: number
  offset?: number
  width?: number
}>(), { offset: 0, width: 36 })

const ratio = computed(() => Math.max(0, Math.min(1, props.hp / props.maxHp)))
const store = useStore()

const barStyle = computed(() => ({
  top: -props.offset - 14 + 'px',
  width: props.width + 'px',
  borderColor: store.getters['nations/getColor'](props.group),
}))

const fillStyle = computed(() => {
  let color = '#ef4444'
  if (ratio.value > 0.6) {
    color = '#22c55e'
  }
  else if (ratio.value > 0.3) {
    color = '#eab308'
  }
  return { width: ratio.value * 100 + '%', backgroundColor: color }
})
</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.hp-bar {
  @include status-bar;

  &__fill {
    height: 100%;
  }
}
</style>
