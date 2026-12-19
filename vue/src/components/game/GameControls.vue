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
      <div v-if="mode === 'economy'" class="game-controls__goal">
        <select class="game-controls__field" :value="goal.resource" @change="(e) => changeResource(e)">
          <option v-for="(name, resource) in resourceNames" :key="resource" :value="resource">{{ name }}</option>
        </select>
        <input
            class="game-controls__field"
            type="number"
            min="1"
            max="9999"
            :value="goal.amount"
            @change="(e) => changeAmount(e)">
      </div>
      <div>Выберите сценарий</div>
      <button
          v-for="s in scenarios"
          :key="s.id"
          class="game-controls__button"
          @mousedown.prevent
          @click="() => startScenario(s.id)">
        {{ s.name }}<template v-if="s.size"> ({{ s.size }}×{{ s.size }})</template>
      </button>
      <button
          class="game-controls__button"
          @mousedown.prevent
          @click="() => openEditor()">
        Открыть редактор карт
      </button>
      <!-- Кнопка загрузки сохранений в главном меню -->
      <button class="game-controls__button" @mousedown.prevent @click="toggleSaveMenu">
        Загрузить сохранение
      </button>
    </div>

    <template v-else>
      <div class="game-controls__bar">
        <span class="game-controls__mode">Режим: {{ modeLabel }}</span>
        <!-- туман войны -->
        <select
            class="game-controls__field"
            aria-label="Туман войны"
            :value="fogValue"
            @mousedown.stop
            @change="(e) => changeFog(e)">
          <option v-for="nation in fogNations" :key="nation.id" :value="nation.id">Туман: {{ nation.name }}</option>
          <option value="off">Туман: выключен</option>
        </select>
        <button v-if="!isGameOver" class="game-controls__button" :aria-expanded="panel === 'diplomacy'"
            @mousedown.prevent @click="togglePanel('diplomacy')">Дипломатия</button>
        <button v-if="!isGameOver" class="game-controls__button" :aria-expanded="panel === 'stats'"
            @mousedown.prevent @click="togglePanel('stats')">Статистика</button>
        <!-- Кнопка сохранения в игре -->
        <button v-if="!isGameOver" class="game-controls__button" @mousedown.prevent @click="toggleSaveMenu">
          Сохранения
        </button>
        <button v-if="!isGameOver" class="game-controls__button" @mousedown.prevent @click="() => togglePause()">
          {{ paused ? 'Продолжить' : 'Пауза' }}
        </button>
        <button class="game-controls__button" @mousedown.prevent @click="() => startScenario(scenarioId)">Перезапуск</button>
        <button class="game-controls__button" @mousedown.prevent @click="() => openMenu()">Меню</button>
      </div>

      <div v-if="paused && !isGameOver" class="game-controls__banner">Пауза</div>

      <div v-if="panel && !isGameOver" class="game-controls__stats">
        <DiplomacyPanel v-if="panel === 'diplomacy'" />
        <GameStats v-else />
      </div>

      <div v-if="isGameOver" class="game-controls__banner game-controls__banner--menu">
        <div>Игра окончена</div>
        <div v-if="winner">Победила нация: {{ winnerName }}</div>
        <div v-else>{{ modeInfo.drawText }}</div>
        <GameStats />
        <button class="game-controls__button" @mousedown.prevent @click="toggleSaveMenu">
          Сохранения
        </button>
        <button class="game-controls__button" @mousedown.prevent @click="() => startScenario(scenarioId)">Начать заново</button>
        <button class="game-controls__button" @mousedown.prevent @click="() => openMenu()">Меню</button>
      </div>
    </template>

    <!-- Модальное окно сохранений -->
    <div v-if="saveOpen" class="game-controls__save-overlay">
      <div class="game-controls__save-box">
        <SaveMenu />
        <button class="game-controls__button" @mousedown.prevent @click="saveOpen = false">Закрыть</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useStore } from 'vuex'
import { useRouter } from 'vue-router'
import { ROUTES } from '@/router/index.js'
import { allScenarios } from '@/game/scenarios'
import GameStats from '@/components/game/GameStats.vue'
import DiplomacyPanel from '@/components/game/DiplomacyPanel.vue'
import SaveMenu from '@/components/SaveMenu.vue'
import { GAME_MODES, RESOURCE_NAMES, getModeInfo } from '@/game/modes'
import type { EconomyGoal, GameMode } from '@/game/modes'
import type { Nation, ResourceType } from '@/game/types'

const store = useStore()
const router = useRouter()
const scenarios = allScenarios
const openEditor = () => router.push({ name: ROUTES.EDITOR })
type Panel = 'stats' | 'diplomacy'
const panel = ref<Panel | null>(null)
const saveOpen = ref(false)
const togglePanel = (name: Panel) => {
  panel.value = panel.value === name ? null : name
}
const toggleSaveMenu = () => {
  saveOpen.value = !saveOpen.value
}
const modes = GAME_MODES
const resourceNames = RESOURCE_NAMES
const started = computed<boolean>(() => store.getters['game/getStarted'])
const paused = computed<boolean>(() => store.getters['game/getPaused'])
const scenarioId = computed<string>(() => store.getters['game/getScenarioId'])
const isGameOver = computed<boolean>(() => store.getters['game/isGameOver'])
const mode = computed<GameMode>(() => store.getters['game/getMode'])
const modeInfo = computed(() => getModeInfo(mode.value))
const goal = computed<EconomyGoal>(() => store.getters['game/getEconomyGoal'])
// В экономике рядом с названием режима пишем цель
const modeLabel = computed(() => mode.value === 'economy'
  ? `${modeInfo.value.name} (${RESOURCE_NAMES[goal.value.resource]} ${goal.value.amount})`
  : modeInfo.value.name)
const winner = computed<number | null>(() => store.getters['game/getWinner'])
const winnerName = computed<string>(() => winner.value === null ? '' : store.getters['nations/getName'](winner.value))

const togglePause = () => {
  store.dispatch('game/togglePause')
}

// Туман войны
const fogNations = computed<Nation[]>(() => store.getters['nations/getAll'])
const fogValue = computed(() => store.getters['fog/isEnabled'] ? String(store.getters['fog/getViewer']) : 'off')
const changeFog = (e: Event) => {
  const value = (e.target as HTMLSelectElement).value
  if (value === 'off') {
    store.dispatch('fog/setEnabled', false)
    return
  }
  store.dispatch('fog/setEnabled', true)
  store.dispatch('fog/setViewer', Number(value))
}

const setMode = (id: GameMode) => {
  store.dispatch('game/setMode', id)
}

const changeResource = (e: Event) => {
  const resource = (e.target as HTMLSelectElement).value as ResourceType
  store.dispatch('game/setEconomyGoal', { resource, amount: goal.value.amount })
}

// Если число не подошло (0, пусто, слишком большое), в поле возвращаем старое значение
const changeAmount = (e: Event) => {
  const input = e.target as HTMLInputElement
  store.dispatch('game/setEconomyGoal', { resource: goal.value.resource, amount: Number(input.value) })
  input.value = String(goal.value.amount)
}

const startScenario = (id: string) => {
  panel.value = null
  store.dispatch('game/loadScenario', id)
}

const openMenu = () => {
  panel.value = null
  store.dispatch('game/openMenu')
}

const onKeyDown = (e: KeyboardEvent) => {
  if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLButtonElement) {
    return
  }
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
    margin: 20px 20px 0 auto;
    width: fit-content;
    max-width: calc(100% - 40px);
    flex-wrap: wrap;
    justify-content: flex-end;
    display: flex;
    gap: 8px;
    pointer-events: auto;
  }

  &__bar &__button,
  &__bar &__field {
    padding: 10px 15px;
  }

  &__bar &__button,
  &__bar &__field,
  &__bar &__mode {
    font-size: 20px;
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

  &__goal {
    display: flex;
    justify-content: center;
    gap: 8px;
  }

  &__field {
    padding: 6px 10px;
    border: 0;
    border-radius: $button-radius;
    background: $panel-background;
    color: $panel-text-color;
  }

  &__stats {
    margin: 16px 20px 0 auto;
    width: fit-content;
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

  &__save-overlay {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.5);
    pointer-events: auto;
    z-index: 100;
  }

  &__save-box {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 16px;
    border-radius: $banner-radius;
    background: $banner-background;
    color: $panel-text-color;
  }
}
</style>