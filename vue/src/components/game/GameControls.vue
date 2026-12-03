<!-- Компонент для конроля прогресса игры (выграла ли какая-то групаа, игра на паузе или нет) -->
<template>
  <div class="game-controls">
    <div v-if="!started" class="game-controls__banner game-controls__banner--menu">
      <div>Режим игры</div>
      <div class="game-controls__modes">
        <button
            v-for="m in modes"
            :key="m.id"
            :class="['game-controls__button', { 'game-controls__button--active': m.id === mode }]"
            @mousedown.prevent
            @click="() => setMode(m.id)">
          {{ m.name }}
        </button>
      </div>
      <div class="game-controls__hint">{{ modeInfo.hint }}</div>
      <div>Выберите сценарий</div>
      <button
          v-for="s in scenarios"
          :key="s.id"
          class="game-controls__button"
          @mousedown.prevent
          @click="() => startScenario(s.id)">
        {{ s.name }}
      </button>
    </div>

    <template v-else>
      <div class="game-controls__bar">
        <span class="game-controls__mode">Режим: {{ modeInfo.name }}</span>
        <button class="game-controls__button" @mousedown.prevent @click="() => showStats = !showStats">Статистика</button>
        <button v-if="!isGameOver" class="game-controls__button" @mousedown.prevent @click="() => togglePause()">
          {{ paused ? 'Продолжить' : 'Пауза' }}
        </button>
        <button class="game-controls__button" @mousedown.prevent @click="() => startScenario(scenarioId)">Перезапуск</button>
        <button class="game-controls__button" @mousedown.prevent @click="() => openMenu()">Меню</button>
      </div>

      <div v-if="paused && !isGameOver" class="game-controls__banner">Пауза</div>

      <div v-if="showStats && !isGameOver" class="game-controls__stats">
        <GameStats />
      </div>

      <div v-if="isGameOver" class="game-controls__banner game-controls__banner--menu">
        <div>Игра окончена</div>
        <div v-if="winner">Победила группа {{ winner }}</div>
        <div v-else>{{ modeInfo.drawText }}</div>
        <GameStats />
        <button class="game-controls__button" @mousedown.prevent @click="() => startScenario(scenarioId)">Начать заново</button>
        <button class="game-controls__button" @mousedown.prevent @click="() => openMenu()">Меню</button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useStore } from 'vuex'
import { SCENARIOS } from '@/game/scenarios'
import GameStats from '@/components/game/GameStats.vue'
import { GAME_MODES, getModeInfo } from '@/game/modes'
import type { GameMode } from '@/game/modes'

const store = useStore()
const scenarios = SCENARIOS
const showStats = ref(false)
const modes = GAME_MODES
const started = computed<boolean>(() => store.getters['game/getStarted'])
const paused = computed<boolean>(() => store.getters['game/getPaused'])
const scenarioId = computed<string>(() => store.getters['game/getScenarioId'])
const isGameOver = computed<boolean>(() => store.getters['game/isGameOver'])
const mode = computed<GameMode>(() => store.getters['game/getMode'])
const modeInfo = computed(() => getModeInfo(mode.value))
const winner = computed<number | null>(() => store.getters['game/getWinner'])

const togglePause = () => {
  store.dispatch('game/togglePause')
}

const setMode = (id: GameMode) => {
  store.dispatch('game/setMode', id)
}

const startScenario = (id: string) => {
  store.dispatch('game/loadScenario', id)
}

const openMenu = () => {
  store.dispatch('game/openMenu')
}

const onKeyDown = (e: KeyboardEvent) => {
  if (e.code === 'Space' && !e.repeat && started.value && !isGameOver.value) {
    e.preventDefault()
    togglePause()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
})
</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.game-controls {
  position: absolute;
  inset: 0;
  pointer-events: none;

  &__bar {
    position: absolute;
    top: 20px;
    right: 20px;
    display: flex;
    gap: 8px;
    pointer-events: auto;
  }

  &__button {
    padding: 6px 12px;
    border: 0;
    border-radius: $button-radius;
    background: $panel-background;
    color: $panel-text-color;
    cursor: pointer;

    &:hover {
      background: $panel-background-hover;
    }
  }

  &__modes {
    display: flex;
    justify-content: center;
    gap: 8px;
  }

  &__stats {
    position: absolute;
    top: 70px;
    right: 20px;
    padding: 10px 14px;
    border-radius: $banner-radius;
    background: $banner-background;
    color: $panel-text-color;
    pointer-events: auto;
  }

  &__hint {
    font-size: 14px;
  }

  &__mode {
    align-self: center;
    color: $panel-text-color;
  }

  &__button--active {
    outline: 2px solid $panel-text-color;
  }

  &__banner {
    position: absolute;
    top: 40%;
    left: 50%;
    padding: 16px 28px;
    transform: translate(-50%, -50%);
    border-radius: $banner-radius;
    background: $banner-background;
    color: $panel-text-color;
    font-size: 24px;
    text-align: center;

    &--menu {
      display: flex;
      flex-direction: column;
      gap: 10px;
      pointer-events: auto;
    }
  }
}
</style>
