<template>
  <div class="editor-page">
    <div v-if="!ready" class="editor-page__setup">
      <h2 class="editor-page__title">Редактор карты N × N</h2>
      <label class="editor-page__field">
        Название сценария
        <input v-model.trim="name" class="editor-page__input" type="text" maxlength="40" placeholder="Моя карта">
      </label>
      <label class="editor-page__field">
        Размер карты (N × N, до 60): <b>{{ size }} × {{ size }}</b>
        <input v-model.number="size" class="editor-page__input" type="number" min="10" max="60" step="2">
      </label>
      <div class="editor-page__row">
        <button class="editor-page__button editor-page__button--ok" @click="() => newMap()">Создать</button>
        <button class="editor-page__button" @click="() => goHome()">На главную</button>
      </div>
      <div v-if="customScenarios.length" class="editor-page__saved">
        <div v-for="s in customScenarios" :key="s.id" class="editor-page__saved-item">
          <span>{{ s.name }} ({{ sizeOf(s) }}×{{ sizeOf(s) }})</span>
          <div class="editor-page__row">
            <button class="editor-page__button" @click="() => editSaved(s)">Изм.</button>
            <button class="editor-page__button editor-page__button--ok" @click="() => play(s)">Играть</button>
            <button class="editor-page__button editor-page__button--del" @click="() => deleteCustomScenario(s.id)">×</button>
          </div>
        </div>
      </div>
    </div>

    <template v-else>
      <div
          ref="viewport"
          class="editor-page__canvas"
          @mousedown.left="(event) => onMouseDown(event)"
          @mousemove="(event) => onMouseMove(event)"
          @mouseup="() => { painting = false }"
          @mouseleave="() => { painting = false }"
          @mousedown.middle.prevent="(event) => startDrag(event)"
          @contextmenu.prevent="(event) => onRightClick(event)">
        <div class="editor-page__world" :style="worldStyle">
          <GameGround :terrain-map="terrainMap" />
          <div v-for="layer in layers" :key="layer.name" class="editor-page__layer" :class="layer.modifier">
            <GameStaticObject
                v-for="o in layer.objects"
                :key="o.id"
                :object="o"
                :type="OBJECT_TYPES[o.type]"
                :selected="selectedId === o.id"
                @select="() => onSelect(o.id)" />
          </div>
          <GameUnit
              v-for="u in units"
              :key="u.id"
              :unit="u"
              :type="UNIT_TYPES[u.type]"
              :selected="selectedId === u.id"
              @select="() => onSelect(u.id)" />
        </div>

        <div class="editor-page__bar" @mousedown.stop>
          <b>{{ name || 'Без названия' }} ({{ size }}×{{ size }})</b>
          <span v-if="hint" class="editor-page__hint">{{ hint }}</span>
          <div class="editor-page__row">
            <button class="editor-page__button" @click="() => { cam.x = cam.y = 0 }">Центр</button>
            <button class="editor-page__button" @click="() => { ready = false }">Размер</button>
            <button class="editor-page__button" @click="() => save()">Сохранить</button>
            <button class="editor-page__button editor-page__button--ok" @click="() => saveAndPlay()">Играть</button>
            <button class="editor-page__button" @click="() => goHome()">Выход</button>
          </div>
        </div>
      </div>

      <aside class="editor-page__panel" @mousedown.stop>
        <div class="editor-page__grid">
          <button
              v-for="t in TABS"
              :key="t.id"
              class="editor-page__button"
              :class="{ 'editor-page__button--active': tab === t.id }"
              @click="() => { tab = t.id }">
            {{ t.label }}
          </button>
        </div>

        <div v-if="showsGroups" class="editor-page__col">
          <button
              v-for="g in GROUPS"
              :key="g.id"
              class="editor-page__button editor-page__button--group"
              :class="{ 'editor-page__button--active': group === g.id }"
              :style="{ borderLeftColor: g.color }"
              @click="() => { group = g.id }">
            Нация {{ g.id }}
          </button>
        </div>

        <div v-if="tab === 'terrain'" class="editor-page__grid">
          <button
              v-for="b in BRUSHES"
              :key="b.id"
              class="editor-page__button"
              :class="{ 'editor-page__button--active': brush === b.id }"
              @click="() => { brush = b.id }">
            {{ b.label }}
          </button>
        </div>

        <div v-else-if="tab === 'building'" class="editor-page__col">
          <div class="editor-page__grid">
            <button
                v-for="[id, t] in buildings"
                :key="id"
                class="editor-page__button"
                :class="{ 'editor-page__button--active': buildingId === id }"
                @click="() => { buildingId = id }">
              {{ t.name }}
            </button>
          </div>
          <template v-if="buildingId === 'bridge'">
            <label class="editor-page__field">
              Длина моста, клеток
              <input v-model.number="bridgeLength" class="editor-page__input" type="number" min="2" max="20">
            </label>
            <button class="editor-page__button" @click="() => bridgeVertical = !bridgeVertical">
              Направление: {{ bridgeDirection }}
            </button>
          </template>
        </div>

        <div v-else-if="tab === 'resource'" class="editor-page__col">
          <div class="editor-page__grid">
            <button
                v-for="[id, t] in depositTypes"
                :key="id"
                class="editor-page__button"
                :class="{ 'editor-page__button--active': depositId === id }"
                @click="() => pickDeposit(id)">
              {{ t.name }}
            </button>
          </div>
          <label class="editor-page__field">
            Запас ресурса
            <input v-model.number="depositAmount" class="editor-page__input" type="number" min="10" max="5000" step="10">
          </label>
        </div>

        <div v-else-if="tab === 'unit'" class="editor-page__col">
          <div class="editor-page__grid">
            <button
                v-for="[id, t] in unitTypes"
                :key="id"
                class="editor-page__button"
                :class="{ 'editor-page__button--active': unitId === id }"
                @click="() => { unitId = id }">
              {{ t.name }}
            </button>
          </div>
          <label class="editor-page__field">
            Направление
            <select v-model.number="dirIndex" class="editor-page__input">
              <option v-for="d in DIRS" :key="d.i" :value="d.i">{{ d.label }}</option>
            </select>
          </label>
        </div>

        <small v-else class="editor-page__note">Кликните по объекту, юниту или клетке местности (либо ПКМ в любом режиме).</small>

        <div class="editor-page__col">
          <b>Начальные ресурсы</b>
          <div v-for="g in GROUPS" :key="g.id" class="editor-page__res">
            <div :style="{ color: g.color }">Нация {{ g.id }}</div>
            <div class="editor-page__grid">
              <label v-for="(label, key) in RESOURCE_NAMES" :key="key" class="editor-page__field">
                {{ label }}
                <input v-model.number="resources[g.id][key]" class="editor-page__input" type="number" min="0" max="9999">
              </label>
            </div>
          </div>
        </div>
      </aside>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useStore } from 'vuex'
import { useRouter } from 'vue-router'
import GameGround from '@/components/game/GameGround.vue'
import GameStaticObject from '@/components/game/GameStaticObject.vue'
import GameUnit from '@/components/game/GameUnit.vue'
import { useWindowEvent } from '@/composables/useWindowEvent'
import { GROUP_PALETTE, MAP, OBJECT_TYPES, START_RESOURCES, UNIT_TYPES } from '@/game/config'
import { DIRECTION_STEP, clientToView, directionName, viewToWorld } from '@/game/coords'
import { RESOURCE_NAMES } from '@/game/modes'
import { clonePlain, customScenarios, deleteCustomScenario, saveCustomScenario } from '@/game/scenarios/custom'
import { isAreaFree, isInsideFootprint, isPassable, objectSize, staticFootprint, unitFootprint } from '@/game/spatial'
import type { Footprint } from '@/game/spatial'
import { bridgesOf, buildTerrainMap, isFootprintTerrainPassable } from '@/game/terrain'
import type { Point, ResourceType, Scenario, StaticObject, TerrainType, TerrainZone, TerrainZoneType, Unit } from '@/game/types'
import { ROUTES } from '@/router/index.js'

type Tab = 'terrain' | 'building' | 'resource' | 'unit' | 'erase'
type Brush = 'land' | TerrainZoneType

const TABS: { id: Tab; label: string }[] = [
  { id: 'terrain', label: 'Местность' },
  { id: 'building', label: 'Здания' },
  { id: 'resource', label: 'Ресурсы' },
  { id: 'unit', label: 'Юниты' },
  { id: 'erase', label: 'Ластик' },
]
const BRUSHES: { id: Brush; label: string }[] = [
  { id: 'land', label: 'Суша' },
  { id: 'water', label: 'Вода' },
]
const GROUPS = GROUP_PALETTE.map((color, i) => ({ id: i + 1, color }))
const DIRS = Array.from({ length: 8 }, (_, i) => ({ i, label: directionName(i * DIRECTION_STEP) }))
const buildings = Object.entries(OBJECT_TYPES).filter(([, t]) => !t.resource)
const depositTypes = Object.entries(OBJECT_TYPES).filter(([, t]) => t.resource)
const unitTypes = Object.entries(UNIT_TYPES)

const store = useStore()
const router = useRouter()

const ready = ref(false)
const scenarioId = ref('')
const name = ref('Моя карта')
const size = ref(30)
const hint = ref('')

const terrain = ref<TerrainZone[]>([])
const objects = ref<StaticObject[]>([])
const units = ref<Unit[]>([])
const selectedId = ref<number | null>(null)
const resources = reactive<Record<number, Record<ResourceType, number>>>(
  Object.fromEntries(GROUPS.map((g) => [g.id, { ...START_RESOURCES }])),
)
let nextId = 1

const tab = ref<Tab>('terrain')
const brush = ref<Brush>('water')
const group = ref(1)
const buildingId = ref('castle')
const bridgeLength = ref(7)
const bridgeVertical = ref(false)
const depositId = ref('forest')
const depositAmount = ref(OBJECT_TYPES.forest.resourceAmount ?? 150)
const unitId = ref('worker')
const dirIndex = ref(1)

const viewport = ref<HTMLElement | null>(null)
const cam = reactive<Point>({ x: 0, y: 0 })
let dragging = false
let lastMouse: Point = { x: 0, y: 0 }
let painting = false

const showsGroups = computed(() => tab.value === 'building' || tab.value === 'unit')
const bridgeDirection = computed(() => (bridgeVertical.value ? 'вертикальный' : 'горизонтальный'))
const terrainMap = computed(() => buildTerrainMap(terrain.value, size.value, size.value))
const layers = computed(() => [
  { name: 'objects', modifier: 'editor-page__layer--objects', objects: objects.value.filter((o) => !isPassable(o)) },
  { name: 'bridges', modifier: 'editor-page__layer--bridges', objects: objects.value.filter(isPassable) },
])
const worldStyle = computed(() => ({ transform: `translate(${-cam.x}px, ${-cam.y}px)` }))

const sizeOf = (scenario: Scenario) => scenario.size ?? 60

const pickDeposit = (id: string) => {
  depositId.value = id
  depositAmount.value = OBJECT_TYPES[id]?.resourceAmount ?? 100
}

const editSaved = (s: Scenario) => {
  scenarioId.value = s.id
  name.value = s.name
  size.value = sizeOf(s)
  terrain.value = clonePlain(s.terrain)
  objects.value = clonePlain(s.objects)
  units.value = clonePlain(s.units)
  nextId = Math.max(0, ...objects.value.map((o) => o.id), ...units.value.map((u) => u.id)) + 1
  for (const g of GROUPS) {
    resources[g.id] = { ...START_RESOURCES, ...s.resources?.[g.id] }
  }
  cam.x = cam.y = 0
  hint.value = ''
  ready.value = true
}

const newMap = () => {
  const mapSize = Math.max(10, Math.min(60, Math.floor(Number(size.value) || 30)))
  editSaved({ id: `custom-${Date.now()}`, name: name.value || `Карта ${mapSize}×${mapSize}`, size: mapSize, objects: [], units: [], terrain: [] })
}

const toWorld = (e: MouseEvent): Point | null => {
  const rect = viewport.value?.getBoundingClientRect()
  return rect ? viewToWorld(clientToView(e, rect), rect, cam) : null
}

const snap = (v: number, px: number) =>
  Math.round(px / MAP.cell) % 2 ? (Math.floor(v / MAP.cell) + 0.5) * MAP.cell : Math.round(v / MAP.cell) * MAP.cell

const overlapsZone = (a: TerrainZone, b: TerrainZone) =>
  a.col < b.col + b.cols && a.col + a.cols > b.col &&
  a.row < b.row + b.rows && a.row + a.rows > b.row

const paintCell = (pt: Point, type: Brush) => {
  const half = (size.value * MAP.cell) / 2
  const col = Math.floor((pt.x + half) / MAP.cell)
  const row = Math.floor((pt.y + half) / MAP.cell)
  if (col < 0 || col >= size.value || row < 0 || row >= size.value) {
    return
  }
  const zone: TerrainZone = { type: 'water', col, row, cols: 1, rows: 1 }
  terrain.value = terrain.value.filter((z) => !overlapsZone(z, zone))
  if (type !== 'land') {
    terrain.value.push(zone)
  }
}

const place = <T extends StaticObject | Unit>(
  list: T[], item: T, area: Footprint, terrainType: TerrainType | 'both' | undefined, [busyHint, terrainHint]: [string, string],
) => {
  const world = { objects: objects.value, units: units.value, terrainMap: terrainMap.value }
  hint.value = !isAreaFree(world, area) ? busyHint
    : !isFootprintTerrainPassable(area, terrainMap.value, terrainType, bridgesOf(objects.value)) ? terrainHint
    : ''
  if (!hint.value) {
    list.push(item)
    nextId++
  }
}

const placeObject = (pt: Point, typeId: string, amount?: number) => {
  const type = OBJECT_TYPES[typeId]
  const bridge = type.passable ? { length: bridgeLength.value, vertical: bridgeVertical.value } : {}
  const { width, height } = objectSize({ type: typeId, ...bridge })
  const object: StaticObject = {
    id: nextId,
    type: typeId,
    group: type.passable || type.resource ? 0 : group.value,
    position: { x: snap(pt.x, width), y: snap(pt.y, height) },
    ...bridge,
    ...('maxHp' in type ? { hp: type.maxHp } : {}),
    ...(type.resource ? { amount: amount || type.resourceAmount } : {}),
  }
  place(objects.value, object, staticFootprint(object), type.passable ? undefined : 'land',
    ['Место занято или вне карты', 'Можно ставить только на сушу'])
}

const placeUnit = (pt: Point) => {
  const type = UNIT_TYPES[unitId.value]
  const unit: Unit = {
    id: nextId,
    type: unitId.value,
    group: group.value,
    hp: type.maxHp,
    position: { x: Math.round(pt.x), y: Math.round(pt.y) },
    target: null,
    facing: dirIndex.value * DIRECTION_STEP,
  }
  place(units.value, unit, unitFootprint(unit), type.terrain,
    ['Место занято', type.terrain === 'water' ? 'Только на воду' : 'Только на сушу'])
}

const removeById = (id: number) => {
  objects.value = objects.value.filter((o) => o.id !== id)
  units.value = units.value.filter((u) => u.id !== id)
  if (selectedId.value === id) {
    selectedId.value = null
  }
}

const onSelect = (id: number) => (tab.value === 'erase' ? removeById(id) : (selectedId.value = id))

const tools: Record<Tab, (pt: Point) => void> = {
  terrain: (pt) => {
    painting = true
    paintCell(pt, brush.value)
  },
  building: (pt) => placeObject(pt, buildingId.value),
  resource: (pt) => placeObject(pt, depositId.value, depositAmount.value),
  unit: (pt) => placeUnit(pt),
  erase: (pt) => paintCell(pt, 'land'),
}

const startDrag = (e: MouseEvent) => {
  dragging = true
  lastMouse = { x: e.clientX, y: e.clientY }
}

const onMouseDown = (e: MouseEvent) => {
  if (e.shiftKey) {
    startDrag(e)
    return
  }
  const pt = toWorld(e)
  if (pt) {
    tools[tab.value](pt)
  }
}

const onMouseMove = (e: MouseEvent) => {
  const pt = painting && tab.value === 'terrain' ? toWorld(e) : null
  if (pt) {
    paintCell(pt, brush.value)
  }
}

const onRightClick = (e: MouseEvent) => {
  const pt = toWorld(e)
  if (!pt) {
    return
  }
  const target = units.value.find((u) => Math.hypot(u.position.x - pt.x, u.position.y - pt.y) <= 25) ??
    [...objects.value].reverse().find((o) => isInsideFootprint(o, pt))
  if (target) {
    removeById(target.id)
  } else {
    paintCell(pt, 'land')
  }
}

const onDragMove = (e: MouseEvent) => {
  if (dragging) {
    cam.x += lastMouse.x - e.clientX
    cam.y += lastMouse.y - e.clientY
    lastMouse = { x: e.clientX, y: e.clientY }
  }
}

const stopDrag = () => {
  dragging = false
}

const buildScenario = (): Scenario => ({
  id: scenarioId.value,
  name: name.value || `Карта ${size.value}×${size.value}`,
  size: size.value,
  objects: clonePlain(objects.value),
  units: clonePlain(units.value),
  terrain: clonePlain(terrain.value),
  resources: clonePlain(resources),
})

const save = () => (hint.value = `Сохранено: ${saveCustomScenario(buildScenario()).name}`)

const play = async (s: Scenario) => {
  await store.dispatch('game/loadScenario', s.id)
  router.push({ name: ROUTES.GAME })
}

const saveAndPlay = () => play(saveCustomScenario(buildScenario()))
const goHome = () => router.push({ name: ROUTES.INDEX })

useWindowEvent('mousemove', onDragMove)
useWindowEvent('mouseup', stopDrag)
</script>

<style scoped lang="scss">
@use '@/assets/styles/mixins' as *;

.editor-page {
  position: fixed;
  inset: 0;
  display: flex;
  background: $field-background;
  color: $panel-text-color;
  user-select: none;

  &__setup {
    margin: auto;
    width: min(460px, 90vw);
    padding: 20px;
    border-radius: $banner-radius;
    background: $banner-background;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  &__saved {
    border-top: 1px solid rgba(255, 255, 255, 0.15);
    padding-top: 10px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  &__saved-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    font-size: 14px;
  }

  &__canvas {
    position: relative;
    flex: 1;
    overflow: hidden;
    cursor: crosshair;
  }

  &__world {
    position: absolute;
    left: 50%;
    top: 50%;
  }

  &__layer {
    position: absolute;

    &--objects {
      z-index: $z-objects;
    }

    &--bridges {
      z-index: $z-bridges;
    }
  }

  &__bar {
    position: absolute;
    inset: 12px 12px auto;
    z-index: 20000;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 12px;
    border-radius: $banner-radius;
    background: $banner-background;
    cursor: default;
  }

  &__hint {
    font-size: 13px;
    color: #fde047;
  }

  &__panel {
    width: 290px;
    padding: 12px;
    background: $banner-background;
    border-left: 1px solid rgba(255, 255, 255, 0.15);
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 12px;
    z-index: 20000;
  }

  &__row {
    display: flex;
    gap: 6px;
  }

  &__col {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  &__grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }

  &__note {
    font-size: 12px;
    opacity: 0.85;
  }

  &__res {
    padding: 6px;
    border-radius: $button-radius;
    background: rgba(0, 0, 0, 0.2);
    font-size: 12px;
  }

  &__field {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 12px;
  }

  &__input {
    width: 100%;
    padding: 5px 7px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: $button-radius;
    background: $panel-background;
    color: $panel-text-color;
  }

  &__button {
    font-size: 13px;

    @include button($panel-background, 6px 10px, $panel-background-hover, 1px solid transparent);

    &--active {
      border-color: $selected-color;
    }

    &--group {
      border-left-width: 4px;
      text-align: left;
    }

    &--ok {
      background: $action-color;

      &:hover {
        background: $action-color-hover;
      }
    }

    &--del {
      background: #b91c1c;

      &:hover {
        background: #991b1b;
      }
    }
  }
}
</style>
