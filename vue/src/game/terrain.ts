import { MAP } from './config'
import { cellsAround, isPassable, someCellUnder, staticFootprint } from './spatial'
import type { Footprint } from './spatial'
import type { StaticObject, TerrainType, TerrainZone } from './types'

const DEFAULT_TERRAIN_COLS = MAP.width / MAP.cell
const DEFAULT_TERRAIN_ROWS = MAP.height / MAP.cell
const TERRAIN_INSET = 4

const CELL_LAND = 0
export const CELL_SAND = 1
export const CELL_WATER = 2

export interface TerrainMap {
  cols: number
  rows: number
  width: number
  height: number
  cells: Uint8Array
  hasSolid: boolean
  key: string
}

export interface TerrainRect {
  code: number
  col: number
  row: number
  cols: number
  rows: number
}

const isWaterCell = (cell: number): boolean => cell === CELL_WATER

const terrainClassOfCell = (cell: number): TerrainType => (isWaterCell(cell) ? 'water' : 'land')

const bridgeCache = new WeakMap<readonly StaticObject[], Footprint[]>()
export const bridgesOf = (objects: readonly StaticObject[]): Footprint[] => {
  let bridges = bridgeCache.get(objects)
  if (!bridges) {
    bridges = objects.filter(isPassable).map(staticFootprint)
    bridgeCache.set(objects, bridges)
  }
  return bridges
}

const isOnBridgeXY = (x: number, y: number, bridges: readonly Footprint[]): boolean =>
  bridges.some((area) =>
    Math.abs(x - area.position.x) <= area.halfWidth &&
    Math.abs(y - area.position.y) <= area.halfHeight)

const paintWater = (cells: Uint8Array, cols: number, rows: number, zone: TerrainZone) => {
  const minCol = Math.max(0, zone.col)
  const maxCol = Math.min(cols - 1, zone.col + zone.cols - 1)
  const minRow = Math.max(0, zone.row)
  const maxRow = Math.min(rows - 1, zone.row + zone.rows - 1)
  for (let row = minRow; row <= maxRow; row++) {
    cells.fill(CELL_WATER, row * cols + minCol, row * cols + maxCol + 1)
  }
}

export const buildTerrainMap = (
  zones: readonly TerrainZone[],
  cols: number = DEFAULT_TERRAIN_COLS,
  rows: number = DEFAULT_TERRAIN_ROWS,
): TerrainMap => {
  const cells = new Uint8Array(cols * rows)
  for (const zone of zones) {
    paintWater(cells, cols, rows, zone)
  }
  cells.forEach((cell, index) => {
    if (isWaterCell(cell)) {
      for (const next of cellsAround(index, cols, rows)) {
        if (cells[next] === CELL_LAND) {
          cells[next] = CELL_SAND
        }
      }
    }
  })
  return {
    cols,
    rows,
    width: cols * MAP.cell,
    height: rows * MAP.cell,
    cells,
    hasSolid: cells.some(isWaterCell),
    key: `${cols}x${rows}|` + zones.map((zone) => `${zone.type}:${zone.col},${zone.row},${zone.cols},${zone.rows}`).join('|'),
  }
}

export const EMPTY_TERRAIN: TerrainMap = buildTerrainMap([])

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
  finished.push(...open.values())
  return finished
}

const terrainCellAt = (map: TerrainMap, x: number, y: number): number => {
  const col = Math.floor((x + map.width / 2) / MAP.cell)
  const row = Math.floor((y + map.height / 2) / MAP.cell)
  if (col < 0 || col >= map.cols || row < 0 || row >= map.rows) {
    return CELL_LAND
  }
  return map.cells[row * map.cols + col]
}

export const hasSolidTerrainUnder = (map: TerrainMap | undefined, area: Footprint): boolean =>
  !!map?.hasSolid && someCellUnder(area, map, (index) => isWaterCell(map.cells[index]))

export const isFootprintTerrainPassable = (
  area: Footprint, map: TerrainMap, terrain?: TerrainType | 'both', bridges: readonly Footprint[] = [],
): boolean => {
  const dx = Math.max(0, area.halfWidth - TERRAIN_INSET)
  const dy = Math.max(0, area.halfHeight - TERRAIN_INSET)
  const { x, y } = area.position
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const cell = terrainCellAt(map, x + i * dx, y + j * dy)
      if (!(terrain === undefined || terrain === 'both' || terrainClassOfCell(cell) === terrain ||
          isOnBridgeXY(x + i * dx, y + j * dy, bridges))) {
        return false
      }
    }
  }
  return true
}
