<template>
  <div
      class="game-static-object"
      :class="[{ 'game-static-object--selected': selected, 'game-static-object--constructing': isConstructing, 'game-static-object--fogged': fogged }, typeClass]"
      :style="style"
      :data-object-id="object.id"
      @mousedown.left.stop="() => pushEmit()"
  >
    <div class="game-static-object__wall game-static-object__wall--left" :style="faces.leftWall" />
    <div class="game-static-object__wall game-static-object__wall--right" :style="faces.rightWall" />
    <div class="game-static-object__top" :style="faces.top" />
    <div v-for="(part, index) in parts" :key="index" :class="part.class" :style="part.style" />
    <ProductionBar
        v-if="production"
        :progress="production.elapsed / production.duration"
        :offset="hpBarOffset"
        :width="hpBarWidth" />
    <ProductionBar
        v-if="construction"
        :progress="construction.elapsed / construction.duration"
        :offset="hpBarOffset"
        :width="hpBarWidth" />
    <HpBar
        v-if="object.hp !== undefined && maxHp !== null"
        :hp="object.hp"
        :max-hp="maxHp"
        :group="object.group"
        :offset="hpBarOffset"
        :width="hpBarWidth" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from 'vuex'
import HpBar from './HpBar.vue'
import ProductionBar from './ProductionBar.vue'
import { depthZIndex, ISO_SCALE, lineStyle, worldToScreen } from '@/game/coords'
import type { BuildingType, ObjectType, Point, ProductionJob, StaticObject } from '@/game/types'

const props = withDefaults(defineProps<{
  object: StaticObject
  type: ObjectType | BuildingType
  selected: boolean
  fogged?: boolean
  rememberedConstructing?: boolean
}>(), { fogged: false, rememberedConstructing: false })

const store = useStore()

const typeClass = computed(() => `game-static-object--${props.object.type}`)

const production = computed<ProductionJob | null>(() =>
  props.fogged ? null : store.getters['world/getProductionByBuilding'](props.object.id))

const construction = computed(() =>
  props.fogged ? null : store.getters['world/getConstructionByObject'](props.object.id))
const isConstructing = computed(() => (props.fogged ? props.rememberedConstructing : construction.value !== null))

const emit = defineEmits<{ select: [] }>()
const pushEmit = () => emit('select')

const maxHp = computed(() => ('maxHp' in props.type ? props.type.maxHp : null))

const HP_BAR_PX_PER_CELL = 30

const hpBarWidth = computed(() => ('size' in props.type ? props.type.size * HP_BAR_PX_PER_CELL : undefined))

const hpBarOffset = computed(() => {
  const { width, height, wallHeight = 0, roofHeight = 0, roofType } = props.type
  const backCorner = -worldToScreen({ x: -width / 2, y: -height / 2 }).y
  if (roofType === 'battlements') {
    return wallHeight + backCorner + roofHeight
  }
  return wallHeight + Math.max(backCorner, roofHeight)
})

const style = computed(() => {
  const point = worldToScreen(props.object.position)
  return {
    left: point.x + 'px',
    top: point.y + 'px',
    zIndex: depthZIndex(point),
  }
})

const faces = computed(() => {
  const { width, height } = props.type
  const color = props.type.groundColor ?? props.type.color
  const wallHeight = props.type.wallHeight ?? 0
  const left = worldToScreen({ x: -width / 2, y: height / 2 })
  const front = worldToScreen({ x: width / 2, y: height / 2 })
  return {
    leftWall: {
      left: left.x + 'px',
      top: left.y - wallHeight + 'px',
      width: width + 'px',
      height: wallHeight + 'px',
      backgroundColor: color,
      transform: `matrix(${ISO_SCALE}, ${ISO_SCALE / 2}, 0, 1, 0, 0)`,
    },
    rightWall: {
      left: front.x + 'px',
      top: front.y - wallHeight + 'px',
      width: height + 'px',
      height: wallHeight + 'px',
      backgroundColor: color,
      transform: `matrix(${ISO_SCALE}, ${-ISO_SCALE / 2}, 0, 1, 0, 0)`,
    },
    top: {
      left: -width / 2 + 'px',
      top: -height / 2 - wallHeight + 'px',
      width: width + 'px',
      height: height + 'px',
      backgroundColor: color,
    },
  }
})

const TOOTH_SIZE = 20
const TRUNK_WIDTH = 10
const BRANCH_PAIRS = 4
const BRANCH_ANGLE = 25
const TREES = [
  { at: { x: 26, y: -28 }, trunk: 66 },
  { at: { x: -30, y: -16 }, trunk: 58 },
  { at: { x: -2, y: 22 }, trunk: 52 },
]
const BOULDERS = [
  { at: { x: 0, y: -14 }, widthPart: 0.95, heightPart: 0.5, brightness: 0.75 },
  { at: { x: -22, y: 16 }, widthPart: 0.55, heightPart: 0.38, brightness: 1 },
  { at: { x: 20, y: 18 }, widthPart: 0.42, heightPart: 0.3, brightness: 0.85 },
]

const part = (name: string, style: object) => ({ class: `game-static-object__${name}`, style })

const polygon = (points: Point[], color: string, brightness: number) => {
  const left = Math.min(...points.map((p) => p.x))
  const top = Math.min(...points.map((p) => p.y))
  return part('slope', {
    left: left + 'px',
    top: top + 'px',
    width: Math.max(...points.map((p) => p.x)) - left + 'px',
    height: Math.max(...points.map((p) => p.y)) - top + 'px',
    backgroundColor: color,
    filter: `brightness(${brightness})`,
    clipPath: `polygon(${points.map((p) => `${p.x - left}px ${p.y - top}px`).join(', ')})`,
  })
}

const edge = (from: Point, to: Point) => part('edge', lineStyle(from, to))

const pyramidRoof = ({ width, height, color, wallHeight = 0, roofHeight = 0, roofColor }: ObjectType) => {
  const corner = (x: number, y: number): Point => {
    const point = worldToScreen({ x, y })
    return { x: point.x, y: point.y - wallHeight }
  }
  const back = corner(-width / 2, -height / 2)
  const left = corner(-width / 2, height / 2)
  const right = corner(width / 2, -height / 2)
  const front = corner(width / 2, height / 2)
  const peak = { x: 0, y: -wallHeight - roofHeight }
  const fill = roofColor ?? color
  return [
    polygon([back, left, peak], fill, 0.8), polygon([back, right, peak], fill, 0.6),
    edge(back, left), edge(back, right), edge(back, peak),
    polygon([left, front, peak], fill, 1), polygon([front, right, peak], fill, 0.7),
    edge(left, peak), edge(front, peak), edge(right, peak),
  ]
}

const battlements = ({ width, height, color, wallHeight = 0, roofHeight = 0, roofColor }: ObjectType) => {
  const row = (alongX: boolean, fixed: number) => {
    const length = alongX ? width : height
    const count = Math.max(2, Math.round((length / TOOTH_SIZE + 1) / 2))
    const size = length / (2 * count - 1)
    return Array.from({ length: count }, (_, index) => {
      const offset = index * 2 * size
      const start = alongX
        ? worldToScreen({ x: -width / 2 + offset, y: fixed })
        : worldToScreen({ x: fixed, y: height / 2 - offset })
      return part(alongX ? 'tooth' : 'tooth game-static-object__tooth--right', {
        left: start.x + 'px',
        top: start.y - wallHeight - roofHeight + 'px',
        width: size + 'px',
        height: roofHeight + 'px',
        backgroundColor: roofColor ?? color,
        transform: `matrix(${ISO_SCALE}, ${((alongX ? 1 : -1) * ISO_SCALE) / 2}, 0, 1, 0, 0)`,
      })
    })
  }
  return [...row(true, -height / 2), ...row(false, -width / 2), ...row(true, height / 2), ...row(false, width / 2)]
}

const grove = ({ color, branchColor }: ObjectType) => TREES.flatMap(({ at, trunk }) => {
  const base = worldToScreen(at)
  return [
    part('trunk', {
      left: base.x - TRUNK_WIDTH / 2 + 'px',
      top: base.y - trunk + 'px',
      width: TRUNK_WIDTH + 'px',
      height: trunk + 'px',
      backgroundColor: color,
    }),
    ...Array.from({ length: BRANCH_PAIRS }, (_, i) => [BRANCH_ANGLE, 180 - BRANCH_ANGLE].map((angle) => part('branch', {
      left: base.x + 'px',
      top: base.y - trunk * (0.3 + i * 0.2) + 'px',
      width: trunk * 0.35 * (1 - i * 0.2) + 'px',
      backgroundColor: branchColor,
      transform: `rotate(${angle}deg)`,
    }))).flat(),
  ]
})

const rocks = ({ width, color }: ObjectType) => BOULDERS.map(({ at, widthPart, heightPart, brightness }) => {
  const base = worldToScreen(at)
  return part('stone', {
    left: base.x - (width * widthPart) / 2 + 'px',
    top: base.y - width * heightPart + 'px',
    width: width * widthPart + 'px',
    height: width * heightPart + 'px',
    backgroundColor: color,
    filter: `brightness(${brightness})`,
  })
})

const parts = computed(() => {
  const type = props.type
  const roof = !type.roofHeight ? [] : type.roofType === 'battlements' ? battlements(type) : pyramidRoof(type)
  const shape = type.shape === 'grove' ? grove(type) : type.shape === 'rocks' ? rocks(type) : []
  return [...roof, ...shape]
})
</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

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
      @include wall(true);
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

  &--constructing {
    .game-static-object__wall,
    .game-static-object__top,
    .game-static-object__tooth,
    .game-static-object__slope,
    .game-static-object__edge {
      opacity: $ghost-opacity;
    }
  }

  &--fogged {
    filter: brightness(0.55) saturate(0.6);
  }

  &--market &__wall {
    background-image:
      linear-gradient($wall-shade, $wall-shade),
      repeating-linear-gradient(90deg, #fef3c7 0 10px, #dc2626 10px 20px);
  }

  &--market &__wall--right {
    background-image:
      linear-gradient($wall-shade-dark, $wall-shade-dark),
      repeating-linear-gradient(90deg, #fef3c7 0 10px, #dc2626 10px 20px);
  }

  &--bridge,
  &--bridge-vertical {
    .game-static-object__top {
      background-size: 100% 100%;
    }
  }

  &--bridge .game-static-object__top {
    background-image: url('../../assets/bridge.svg');
  }

  &--bridge-vertical .game-static-object__top {
    background-image: url('../../assets/bridge-vertical.svg');
  }
}
</style>
