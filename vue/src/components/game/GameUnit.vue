<template>
  <div
      class="game-unit"
      :class="{ 'game-unit--selected': selected, 'game-unit--walking': walking, 'game-unit--attacking': attacking, 'game-unit--mining': mining, 'game-unit--ranged': isRanged, 'game-unit--hidden': hidden }"
      :style="style"
      @mousedown.left.stop="(event) => pushEmit(event)">
    <template v-if="shape === 'human'">
      <div class="game-unit__shadow" />
      <div class="game-unit__cube-anchor">
        <div
            v-for="face in bodyCube.walls"
            :key="'body-' + face.side"
            class="game-unit__cube-face"
            :class="`game-unit__cube-face--${face.side}`"
            :style="face.style">
          <div v-if="face.side === 'front'" class="game-unit__belt">
            <div class="game-unit__buckle" />
          </div>
          <div v-else-if="face.side === 'back'" class="game-unit__back-gear" />
          <template v-else>
            <div class="game-unit__limb" :class="`game-unit__limb--${face.side}`">
              <div v-if="weapon === 'axe'" class="game-unit__axe">
                <div class="game-unit__axe-blade" />
              </div>
              <div v-else-if="weapon === 'bow'" class="game-unit__bow">
                <div class="game-unit__bow-string" />
              </div>
            </div>
            <div v-if="cargoColor && face.side === 'left'" class="game-unit__cargo" :style="{ backgroundColor: cargoColor }" />
          </template>
        </div>
        <div class="game-unit__cube-top" :style="bodyCube.topStyle" />

        <div
            v-for="face in headCube.walls"
            :key="'head-' + face.side"
            class="game-unit__cube-face"
            :class="`game-unit__cube-face--${face.side}`"
            :style="face.style">
          <div v-if="face.side === 'front'" class="game-unit__eyes">
            <span class="game-unit__eye" />
            <span class="game-unit__eye" />
          </div>
          <div v-else-if="face.side === 'back'" class="game-unit__back-hair" />
          <div v-else class="game-unit__side-hair" />
        </div>
        <div class="game-unit__cube-top" :style="headCube.topStyle" />
      </div>
    </template>

    <svg v-else class="game-unit__boat" :viewBox="boatViewBox" :width="BOAT_SIZE" :height="BOAT_SIZE">
      <polygon :points="outline.keel" fill="rgba(20, 20, 20, 0.6)" />
      <polygon :points="outline.hull" :fill="type.color" :stroke="selected ? '#fff' : 'rgba(0, 0, 0, 0.55)'" :stroke-width="selected ? 2 : 1.5" />
      <polygon :points="outline.deck" fill="#8b5a2b" />
      <line x1="0" y1="0" x2="0" y2="-44" stroke="#3f2a14" stroke-width="2" />
      <polygon points="1,-44 15,-44 9.4,-39 15,-34 1,-34" :fill="nationColor" stroke="rgba(0, 0, 0, 0.5)" />
    </svg>

    <StatusBar :value="unit.hp" :max="type.maxHp" :group="unit.group" :width="barWidth" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useStore } from 'vuex'
import StatusBar from './StatusBar.vue'
import { depthZIndex, worldToScreen } from '@/game/coords'
import { overlaps, unitFootprint } from '@/game/spatial'
import { bridgesOf } from '@/game/terrain'
import { BOAT_SIZE, boatOutline } from '@/game/vessel'
import { buildIsoCube } from '@/game/cube'
import type { ResourceType, Unit, UnitType } from '@/game/types'

const props = withDefaults(defineProps<{
  unit: Unit
  type: UnitType
  selected: boolean
  hidden?: boolean
}>(), { hidden: false })

const store = useStore()
const nationColor = computed<string>(() => store.getters['nations/getColor'](props.unit.group))

const underBridge = computed(() => props.type.terrain === 'water' &&
  bridgesOf(store.getters['world/getObjects'])
    .some((bridge) => overlaps(unitFootprint(props.unit), bridge)))

const emit = defineEmits<{ select: [additive: boolean] }>()
const pushEmit = (event: MouseEvent) => emit('select', event.shiftKey)

const walking = computed(() => !!props.unit.target && !!props.unit.path?.length && !props.unit.blockedFor)
const attacking = computed(() => !!props.unit.isAttacking && !props.unit.target)
const mining = computed(() => !!props.unit.isMining)

const CARGO_COLORS: Record<ResourceType, string> = {
  wood: '#a16207',
  stone: '#e5e7eb',
  ore: '#7dd3fc',
  gold: '#fde047',
}
const cargoColor = computed(() => (props.unit.cargoType ? CARGO_COLORS[props.unit.cargoType] : ''))
const strikePeriod = computed(() => (props.type.attackSpeed > 0 ? 1 / props.type.attackSpeed : 1))
const shape = computed(() => props.type.shape ?? 'human')
const weapon = computed(() => props.type.weapon)

const isRanged = computed(() => props.type.combatType === 'ranged')
const barWidth = computed(() => Math.round(Math.min(84, Math.max(36, props.type.width * 0.6))))
const facing = computed(() => props.unit.facing ?? Math.PI / 4)
const bodyCube = computed(() => {
  const size = Math.round(props.type.width * 0.65)
  const height = Math.round(props.type.height * 0.48)
  return buildIsoCube(size, height, 4, facing.value, props.type.color)
})

const headCube = computed(() => {
  const bodyHeight = Math.round(props.type.height * 0.48)
  const size = Math.round(props.type.width * 0.46)
  const height = Math.round(props.type.height * 0.34)
  return buildIsoCube(size, height, 4 + bodyHeight, facing.value, props.type.color)
})

const outline = computed(() => boatOutline(props.unit.position, facing.value))
const boatViewBox = `${-BOAT_SIZE / 2} ${-BOAT_SIZE / 2} ${BOAT_SIZE} ${BOAT_SIZE}`

const style = computed(() => {
  const point = worldToScreen(props.unit.position)
  const top = shape.value === 'human' ? point.y - props.type.height : point.y - props.type.height / 2
  return {
    left: point.x - props.type.width / 2 + 'px',
    top: top + 'px',
    width: props.type.width + 'px',
    height: props.type.height + 'px',
    zIndex: underBridge.value ? 1 : depthZIndex(point),
    '--strike-period': strikePeriod.value + 's',
  }
})
</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.game-unit {
  position: absolute;
  cursor: pointer;

  &--hidden {
    visibility: hidden;
    pointer-events: none;
  }

  &__shadow {
    position: absolute;
    left: 0;
    bottom: 0;
    width: 100%;
    aspect-ratio: 2 / 1;
    border-radius: 50%;
    background: $shadow-color;
    transform: translateY(50%);
  }

  &__cube-anchor {
    position: absolute;
    left: 50%;
    bottom: 0;
    width: 0;
    height: 0;
  }

  &__cube-face {
    position: absolute;
    transform-origin: 0 0;
    border: $outline-width solid $outline-color;
    box-sizing: border-box;
    overflow: visible;

    &--left {
      background-image: linear-gradient($wall-shade, $wall-shade);
    }

    &--right,
    &--back {
      background-image: linear-gradient($wall-shade-dark, $wall-shade-dark);
    }
  }

  &__cube-top {
    position: absolute;
    border: $outline-width solid $outline-color;
    box-sizing: border-box;
    background-image: linear-gradient(rgba(255, 255, 255, 0.18), rgba(255, 255, 255, 0.18));
  }

  &--selected &__cube-face,
  &--selected &__cube-top {
    border-color: $selected-color;
  }

  &__eyes {
    position: absolute;
    left: 18%;
    right: 18%;
    top: 34%;
    display: flex;
    justify-content: space-between;
  }

  &__eye {
    width: 3px;
    height: 3px;
    background: #111827;
    box-shadow: 0 0 0 1px #f9fafb;
  }

  &__side-hair {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 30%;
    background: rgba(17, 24, 39, 0.45);
  }

  &__back-hair {
    position: absolute;
    inset: 0;
    background: rgba(17, 24, 39, 0.4);
  }

  &__belt {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 22%;
    height: 3px;
    background: #1f2937;
  }

  &__buckle {
    position: absolute;
    left: 50%;
    top: -1px;
    width: 4px;
    height: 5px;
    margin-left: -2px;
    background: #facc15;
  }

  &__back-gear {
    position: absolute;
    left: 22%;
    right: 22%;
    top: 16%;
    bottom: 24%;
    border: 1px solid $outline-color;
    border-radius: 2px;
    background: #78350f;
  }

  &__limb {
    position: absolute;
    left: 42%;
    top: 18%;
    z-index: 2;
    width: 4px;
    height: 62%;
    border-radius: 2px;
    background: $outline-color;
    transform-origin: top center;

    &--left {
      --step-a: 15deg;
      --step-b: -20deg;
    }

    &--right {
      --step-a: -20deg;
      --step-b: 20deg;
    }
  }

  &__cargo {
    position: absolute;
    left: 3px;
    top: 32%;
    width: 10px;
    height: 13px;
    border: 1px solid $outline-color;
    border-radius: 3px;
  }

  &__axe {
    position: absolute;
    left: 0;
    bottom: -8px;
    width: 4px;
    height: 15px;
    border-radius: 2px;
    background: #7c4a1e;
  }

  &__axe-blade {
    position: absolute;
    left: 2px;
    bottom: -1px;
    width: 9px;
    height: 8px;
    border-radius: 20% 70% 70% 20%;
    background: linear-gradient(to right, #e5e7eb, #9ca3af);
  }

  &__bow {
    position: absolute;
    left: -2px;
    bottom: -10px;
    width: 11px;
    height: 22px;
    border: 3px solid #7c4a1e;
    border-left: none;
    border-radius: 0 14px 14px 0;
  }

  &__bow-string {
    position: absolute;
    left: 0;
    top: -1px;
    width: 1.5px;
    height: 18px;
    background: #f3f4f6;
  }

  &__boat {
    position: absolute;
    left: 50%;
    top: 50%;
    overflow: visible;
    transform: translate(-50%, -50%);
    pointer-events: none;
  }

  &--walking &__cube-anchor {
    animation: cube-bob 0.35s ease-in-out infinite var(--play-state, running);
  }

  &--walking &__limb {
    animation: walk 0.4s steps(1) infinite var(--play-state, running);
  }

  &--attacking &__limb,
  &--mining &__limb {
    animation: strike var(--strike-period, 1s) ease-in-out infinite var(--play-state, running);
  }

  &--ranged.game-unit--attacking &__limb {
    animation: shoot var(--strike-period, 1s) ease-in-out infinite var(--play-state, running);
  }
}

@keyframes walk {
  0% {
    transform: rotate(var(--step-a));
  }

  50% {
    transform: rotate(var(--step-b));
  }
}

@keyframes strike {
  0%,
  100% {
    transform: rotate(-25deg);
  }

  35% {
    transform: rotate(-100deg);
  }

  50%,
  65% {
    transform: rotate(35deg);
  }
}

@keyframes shoot {
  0%,
  100% {
    transform: rotate(-70deg);
  }

  45% {
    transform: rotate(-85deg);
  }

  55% {
    transform: rotate(-60deg);
  }
}

@keyframes cube-bob {
  0%,
  100% {
    transform: translateY(0);
  }

  50% {
    transform: translateY(-2px);
  }
}
</style>
