// Основные функции для поддержки местности и карты клеток

import { MAP, OBJECT_TYPES } from './config'
import { staticFootprint } from './spatial'
import type { Footprint } from './spatial'
import type { StaticObject, TerrainType, TerrainZone } from './types'

// Местность - карта клеток N × N (по умолчанию 60 × 60). Зоны сценария задаются
// прямоугольниками из клеток, карта собирается один раз при загрузке сценария

export const DEFAULT_TERRAIN_COLS = MAP.width / MAP.cell
export const DEFAULT_TERRAIN_ROWS = MAP.height / MAP.cell

export const CELL_LAND = 0
export const CELL_SAND = 1
export const CELL_LAKE = 2
export const CELL_RIVER_H = 3
export const CELL_RIVER_V = 4
export const CELL_MOUNTAIN = 5

const isWaterCell = (cell: number): boolean => cell >= CELL_LAKE && cell <= CELL_RIVER_V
const isSolidCell = (cell: number): boolean => cell === CELL_MOUNTAIN || isWaterCell(cell)

// класс местности клетки: река и озеро - вода, песок - суша, горы - горы
const terrainClassOfCell = (cell: number): TerrainType =>
    cell === CELL_MOUNTAIN ? 'mountain' : isWaterCell(cell) ? 'water' : 'land'

// Карта местности сценария: не меняется в пределах партии
export interface TerrainMap {
  cols: number // количество секций по ширине (N)
  rows: number // количество секций по высоте (N)
  width: number // ширина карты в мировых пикселях (cols * MAP.cell)
  height: number // высота карты в мировых пикселях (rows * MAP.cell)
  cells: Uint8Array // cols × rows, код клетки
  hasSolid: boolean // есть ли вода или горы: без них проверки местности можно пропускать
  key: string // подпись содержимого для кэша навигационной сетки
}

// Прямоугольники мостов (passable-объектов): их настил делает воду проходимой для сухопутных юнитов.
// Кэш по массиву объектов: он заменяется целиком при загрузке сценария и удалении объекта
const bridgeCache = new WeakMap<readonly StaticObject[], Footprint[]>()
export const bridgesOf = (objects: readonly StaticObject[]): Footprint[] => {
  let bridges = bridgeCache.get(objects)
  if (!bridges) {
    bridges = objects.filter((object) => OBJECT_TYPES[object.type]?.passable).map(staticFootprint)
    bridgeCache.set(objects, bridges)
  }
  return bridges
}

// Точка на настиле моста
const isOnBridgeXY = (x: number, y: number, bridges: readonly Footprint[]): boolean =>
    bridges.some((area) =>
        Math.abs(x - area.position.x) <= area.halfWidth &&
        Math.abs(y - area.position.y) <= area.halfHeight)

// Закрасить прямоугольник зоны, обрезанный по карте
const paintZone = (cells: Uint8Array, cols: number, rows: number, zone: TerrainZone, code: number) => {
  const minCol = Math.max(0, zone.col)
  const maxCol = Math.min(cols - 1, zone.col + zone.cols - 1)
  const minRow = Math.max(0, zone.row)
  const maxRow = Math.min(rows - 1, zone.row + zone.rows - 1)
  for (let row = minRow; row <= maxRow; row++) {
    cells.fill(code, row * cols + minCol, row * cols + maxCol + 1)
  }
}

export const buildTerrainMap = (
    zones: readonly TerrainZone[],
    cols: number = DEFAULT_TERRAIN_COLS,
    rows: number = DEFAULT_TERRAIN_ROWS,
): TerrainMap => {
  const cells = new Uint8Array(cols * rows)
  for (const zone of zones.filter((zone) => zone.type !== 'mountain')) {
    paintZone(cells, cols, rows, zone, zone.type === 'lake' ? CELL_LAKE : zone.rows > zone.cols ? CELL_RIVER_V : CELL_RIVER_H)
  }
  for (const zone of zones.filter((zone) => zone.type === 'mountain')) {
    paintZone(cells, cols, rows, zone, CELL_MOUNTAIN)
  }
  const water: number[] = []
  for (let i = 0; i < cells.length; i++) {
    if (isWaterCell(cells[i])) {
      water.push(i)
    }
  }
  for (const i of water) {
    const col = i % cols
    const row = (i - col) / cols
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nextCol = col + dx
        const nextRow = row + dy
        if (nextCol >= 0 && nextCol < cols && nextRow >= 0 && nextRow < rows) {
          const j = nextRow * cols + nextCol
          if (cells[j] === CELL_LAND) {
            cells[j] = CELL_SAND
          }
        }
      }
    }
  }
  const hasSolid = cells.some(isSolidCell)
  return {
    cols,
    rows,
    width: cols * MAP.cell,
    height: rows * MAP.cell,
    cells,
    hasSolid,
    key: `${cols}x${rows}|` + zones.map((zone) => `${zone.type}:${zone.col},${zone.row},${zone.cols},${zone.rows}`).join('|'),
  }
}

// Чистая суша: карта сценариев без зон и значение по умолчанию
export const EMPTY_TERRAIN: TerrainMap = buildTerrainMap([])

// Прямоугольник одинаковых клеток: результат склейки карты для отрисовки
export interface TerrainRect {
  code: number // код клетки (CELL_*)
  col: number
  row: number
  cols: number
  rows: number
}

// Склейка карты в прямоугольники: сначала горизонтальные ряды одинаковых клеток,
// затем соседние ряды того же кода и ширины. Прямоугольники суши тоже попадают
// в результат - отрисовка пропускает их сама
export const terrainRects = (map: TerrainMap): TerrainRect[] => {
  const finished: TerrainRect[] = []
  const open = new Map<string, TerrainRect>()
  for (let row = 0; row < map.rows; row++) {
    let start = -1
    let code = -1
    const extended = new Set<string>()
    for (let col = 0; col <= map.cols; col++) {
      const next = col < map.cols ? map.cells[row * map.cols + col] : -1
      if (next !== code) {
        if (start >= 0 && code >= 0) {
          const key = `${code}:${start}:${col - start}`
          extended.add(key)
          const rect = open.get(key)
          if (rect) {
            rect.rows++
          } else {
            open.set(key, { code, col: start, row, cols: col - start, rows: 1 })
          }
        }
        start = col
        code = next
      }
    }
    for (const [key, rect] of open) {
      if (!extended.has(key)) {
        finished.push(rect)
        open.delete(key)
      }
    }
  }
  for (const rect of open.values()) finished.push(rect)
  return finished
}

// Клетка под точкой; за пределами карты - суша
const terrainCellAt = (map: TerrainMap, x: number, y: number): number => {
  const col = Math.floor((x + map.width / 2) / MAP.cell)
  const row = Math.floor((y + map.height / 2) / MAP.cell)
  if (col < 0 || col >= map.cols || row < 0 || row >= map.rows) {
    return CELL_LAND
  }
  return map.cells[row * map.cols + col]
}

export const hasSolidTerrainUnder = (map: TerrainMap | undefined, area: Footprint): boolean => {
  if (!map?.hasSolid) {
    return false
  }
  const minCol = Math.max(0, Math.floor((area.position.x - area.halfWidth + map.width / 2) / MAP.cell))
  const maxCol = Math.min(map.cols - 1, Math.ceil((area.position.x + area.halfWidth + map.width / 2) / MAP.cell) - 1)
  const minRow = Math.max(0, Math.floor((area.position.y - area.halfHeight + map.height / 2) / MAP.cell))
  const maxRow = Math.min(map.rows - 1, Math.ceil((area.position.y + area.halfHeight + map.height / 2) / MAP.cell) - 1)
  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      if (isSolidCell(map.cells[row * map.cols + col])) {
        return true
      }
    }
  }
  return false
}

// Насколько углы проверки основания сдвинуты внутрь, чтобы касание края не считалось выходом
const TERRAIN_INSET = 4

export const isFootprintTerrainPassable = (
    area: Footprint, map: TerrainMap, terrain?: TerrainType | 'both', bridges: readonly Footprint[] = [],
): boolean => {
  const dx = Math.max(0, area.halfWidth - TERRAIN_INSET)
  const dy = Math.max(0, area.halfHeight - TERRAIN_INSET)
  const { x, y } = area.position
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const cell = terrainCellAt(map, x + i * dx, y + j * dy)
      if (cell === CELL_MOUNTAIN) {
        return false
      }
      if (!(terrain === undefined || terrain === 'both' || terrainClassOfCell(cell) === terrain ||
          isOnBridgeXY(x + i * dx, y + j * dy, bridges))) return false
    }
  }
  return true
}