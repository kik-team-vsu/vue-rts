<template>
  <div
      class="game-static-object"
      :class="classes"
      :style="style"
      :data-object-id="object.id"
      @mousedown.left.stop="() => pushEmit()">
    <div class="game-static-object__wall" :style="faces.leftWall" />
    <div class="game-static-object__wall game-static-object__wall--right" :style="faces.rightWall" />
    <div class="game-static-object__top" :style="faces.top" />
    <div v-for="(part, index) in parts" :key="index" :class="partClass(part)" :style="part.style" />
    <StatusBar
        v-if="job"
        :value="job.elapsed"
        :max="job.duration"
        progress
        :offset="hpBarOffset"
        :width="hpBarWidth" />
    <StatusBar
        v-if="hasHp"
        :value="object.hp"
        :max="maxHp"
        :group="object.group"
        :offset="hpBarOffset"
        :width="hpBarWidth" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from 'vuex'
import StatusBar from './StatusBar.vue'
import { depthZIndex, pointStyle, worldToScreen } from '@/game/coords'
import { objectFaces, objectParts, roofTopOffset } from '@/game/shapes'
import type { ShapePart } from '@/game/shapes'
import type { BuildingType, ObjectType, ProductionJob, StaticObject } from '@/game/types'

const HP_BAR_PX_PER_CELL = 30

const props = defineProps<{
  object: StaticObject
  type: ObjectType | BuildingType
  selected: boolean
  fogged?: boolean
  rememberedConstructing?: boolean
}>()

const emit = defineEmits<{ select: [] }>()
const pushEmit = () => emit('select')

const store = useStore()

const production = computed<ProductionJob | null>(() =>
  props.fogged ? null : store.getters['world/getProductionByBuilding'](props.object.id))
const construction = computed(() =>
  props.fogged ? null : store.getters['world/getConstructionByObject'](props.object.id))
const isConstructing = computed(() => (props.fogged ? props.rememberedConstructing : construction.value !== null))
const job = computed(() => production.value ?? construction.value)

const classes = computed(() => [{
  'game-static-object--selected': props.selected,
  'game-static-object--constructing': isConstructing.value,
  'game-static-object--fogged': props.fogged,
}, `game-static-object--${props.object.type}`])

const maxHp = computed(() => ('maxHp' in props.type ? props.type.maxHp : null))
const hasHp = computed(() => props.object.hp !== undefined && maxHp.value !== null)
const hpBarWidth = computed(() => ('size' in props.type ? props.type.size * HP_BAR_PX_PER_CELL : undefined))
const hpBarOffset = computed(() => roofTopOffset(props.type))

const style = computed(() => {
  const point = worldToScreen(props.object.position)
  return { ...pointStyle(point), zIndex: depthZIndex(point) }
})

const faces = computed(() => objectFaces(props.object, props.type))
const parts = computed(() => objectParts(props.type))
const partClass = ({ element, modifier }: ShapePart) =>
  [`game-static-object__${element}`, modifier && `game-static-object__${element}--${modifier}`]
</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

$awning: repeating-linear-gradient(90deg, #fef3c7 0 10px, #dc2626 10px 20px);

.game-static-object {
  position: absolute;
  width: 0;
  height: 0;
  cursor: pointer;

  &__wall,
  &__tooth {
    @include face('game-static-object');
    @include wall;

    &--right {
      @include wall($wall-shade-dark);
    }
  }

  &__top {
    @include face('game-static-object');
    @include iso-flat;
  }

  &__slope {
    position: absolute;
  }

  &__edge {
    transform-origin: 0 50%;

    @include line;
    @include when-selected('game-static-object', border-color);
  }

  &__trunk,
  &__branch {
    position: absolute;
    border-radius: 3px;

    @include outlined('game-static-object');
  }

  &__branch {
    height: 8px;
    margin-top: -4px;
    transform-origin: 0 50%;
  }

  &__stone {
    border-radius: 55% 45% 50% 50% / 60% 50% 45% 55%;

    @include face('game-static-object');
  }

  &--ore &__stone {
    background-image:
      radial-gradient(circle at 30% 32%, #7dd3fc 0 4px, transparent 5px),
      radial-gradient(circle at 62% 58%, #38bdf8 0 3px, transparent 4px),
      radial-gradient(circle at 42% 78%, #7dd3fc 0 3px, transparent 4px);
  }

  &--gold &__stone {
    background-image:
      radial-gradient(circle at 32% 30%, #fde047 0 4px, transparent 5px),
      radial-gradient(circle at 64% 56%, #facc15 0 3px, transparent 4px),
      radial-gradient(circle at 44% 76%, #fbbf24 0 3px, transparent 4px);
  }

  &--constructing &__wall,
  &--constructing &__top,
  &--constructing &__tooth,
  &--constructing &__slope,
  &--constructing &__edge {
    opacity: $ghost-opacity;
  }

  &--fogged {
    filter: brightness(0.55) saturate(0.6);
  }

  &--market &__wall {
    background-image: linear-gradient($wall-shade, $wall-shade), $awning;
  }

  &--market &__wall--right {
    background-image: linear-gradient($wall-shade-dark, $wall-shade-dark), $awning;
  }
}
</style>
