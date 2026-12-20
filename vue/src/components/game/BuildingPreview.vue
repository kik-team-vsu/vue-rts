<template>
  <div
      class="building-preview"
      :class="{ 'building-preview--valid': placement.valid }"
      :style="style">
    <div class="building-preview__footprint" :style="footprintStyle" />
    <div class="building-preview__model">
      <GameStaticObject :object="object" :type="type" :selected="false" />
    </div>
    <div class="building-preview__label" :style="labelStyle" role="status">
      {{ placement.valid ? 'ЛКМ — построить' : placement.reason }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import GameStaticObject from './GameStaticObject.vue'
import { MAP, OBJECT_TYPES } from '@/game/config'
import { worldToScreen } from '@/game/coords'
import type { BuildingPlacement } from '@/game/building'
import type { BuildingType, StaticObject } from '@/game/types'

const props = defineProps<{
  typeId: string
  placement: BuildingPlacement
}>()

const type = computed(() => OBJECT_TYPES[props.typeId] as BuildingType)
const object = computed<StaticObject>(() => ({
  id: 0, type: props.typeId, group: 0, position: { x: 0, y: 0 },
}))
const style = computed(() => {
  const point = worldToScreen(props.placement.position)
  return { left: point.x + 'px', top: point.y + 'px' }
})
const footprintStyle = computed(() => ({
  left: -type.value.width / 2 + 'px',
  top: -type.value.height / 2 + 'px',
  width: type.value.width + 'px',
  height: type.value.height + 'px',
  backgroundSize: `${MAP.cell}px ${MAP.cell}px`,
}))
const labelStyle = computed(() => ({
  top: worldToScreen({ x: type.value.width / 2, y: type.value.height / 2 }).y + 12 + 'px',
}))
</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.building-preview {
  position: absolute;
  z-index: $z-preview;
  color: $danger-color;
  pointer-events: none;

  &--valid {
    color: $action-color;
  }

  &__footprint {
    position: absolute;
    border: 3px solid currentColor;
    background-color: color-mix(in srgb, currentColor 30%, transparent);
    background-image:
        linear-gradient(to right, currentColor 1px, transparent 1px),
        linear-gradient(to bottom, currentColor 1px, transparent 1px);

    @include iso-flat;
  }

  &__model {
    opacity: $ghost-opacity;
  }

  &__label {
    position: absolute;
    left: 0;
    padding: 4px 8px;
    border-radius: 4px;
    background: $panel-background-hover;
    font-size: 13px;
    white-space: nowrap;
    transform: translateX(-50%);
  }
}
</style>
