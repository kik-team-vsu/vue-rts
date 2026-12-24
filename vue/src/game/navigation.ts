import { OBJECT_TYPES } from './config'
import { ISO_SCALE } from './coords'
import { cellsAround, isInsideMap, isPassable, SEARCH_STEP, squareFootprint, staticFootprint } from './spatial'
import type { Footprint } from './spatial'
import { bridgesOf, EMPTY_TERRAIN, isFootprintTerrainPassable } from './terrain'
import type { TerrainMap } from './terrain'
import type { Point, StaticObject, TerrainType } from './types'

const EDGE_PAD = SEARCH_STEP * Math.SQRT1_2 + 1

interface NavigationGrid {
  cols: number
  rows: number
  width: number
  height: number
  blocked: Uint8Array
  hidden: Uint8Array
  near: Uint8Array
  component: Int32Array
  edge: Uint8Array
}

export const cellX = (grid: Pick<NavigationGrid, 'width'>, col: number) => -grid.width / 2 + col * SEARCH_STEP
export const cellY = (grid: Pick<NavigationGrid, 'height'>, row: number) => -grid.height / 2 + row * SEARCH_STEP
export const cellToPoint = (grid: Pick<NavigationGrid, 'cols' | 'width' | 'height'>, cell: number): Point => ({
  x: cellX(grid, cell % grid.cols),
  y: cellY(grid, Math.floor(cell / grid.cols)),
})

export const pointToCell = (grid: Pick<NavigationGrid, 'cols' | 'rows' | 'width' | 'height'>, point: Point): number => {
  const col = Math.round((point.x + grid.width / 2) / SEARCH_STEP)
  const row = Math.round((point.y + grid.height / 2) / SEARCH_STEP)
  if (col < 0 || col >= grid.cols || row < 0 || row >= grid.rows) {
    return -1
  }
  return row * grid.cols + col
}

const paint = (grid: NavigationGrid, mask: Uint8Array, position: Point, halfWidth: number, halfHeight: number) => {
  const minCol = Math.max(0, Math.floor((position.x - halfWidth + grid.width / 2) / SEARCH_STEP))
  const maxCol = Math.min(grid.cols - 1, Math.ceil((position.x + halfWidth + grid.width / 2) / SEARCH_STEP))
  const minRow = Math.max(0, Math.floor((position.y - halfHeight + grid.height / 2) / SEARCH_STEP))
  const maxRow = Math.min(grid.rows - 1, Math.ceil((position.y + halfHeight + grid.height / 2) / SEARCH_STEP))
  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      if (Math.abs(cellX(grid, col) - position.x) < halfWidth && Math.abs(cellY(grid, row) - position.y) < halfHeight) {
        mask[row * grid.cols + col] = 1
      }
    }
  }
}

const paintArea = (grid: NavigationGrid, blocked: Uint8Array, near: Uint8Array, area: Footprint, margin: number) => {
  paint(grid, blocked, area.position, area.halfWidth + margin, area.halfHeight + margin)
  paint(grid, near, area.position, area.halfWidth + margin + EDGE_PAD, area.halfHeight + margin + EDGE_PAD)
}

const paintHidden = (grid: NavigationGrid, hidden: Uint8Array, near: Uint8Array, object: StaticObject, margin: number) => {
  const type = OBJECT_TYPES[object.type]
  if (!type?.wallHeight) {
    return
  }
  const height = (type.wallHeight + (type.roofHeight ?? 0)) / ISO_SCALE
  const steps = Math.ceil(height / (SEARCH_STEP / 2))
  for (let i = 0; i <= steps; i++) {
    const shift = height * i / steps
    paintArea(grid, hidden, near, {
      position: { x: object.position.x - shift, y: object.position.y - shift },
      halfWidth: type.width / 2,
      halfHeight: type.height / 2,
    }, margin)
  }
}

const labelComponents = (grid: NavigationGrid) => {
  const { blocked, hidden, component, cols, rows } = grid
  const isFree = (cell: number) => !blocked[cell] && !hidden[cell] && component[cell] === -1
  component.fill(-1)
  const queue = new Int32Array(cols * rows)
  let next = 0
  for (let start = 0; start < component.length; start++) {
    if (isFree(start)) {
      let head = 0
      let tail = 0
      queue[tail++] = start
      component[start] = next
      while (head < tail) {
        for (const cell of cellsAround(queue[head++], cols, rows)) {
          if (isFree(cell)) {
            component[cell] = next
            queue[tail++] = cell
          }
        }
      }
      next++
    }
  }
}

const buildGrid = (
  objects: readonly StaticObject[], margin: number, terrain: TerrainType | 'both' | undefined, map: TerrainMap,
): NavigationGrid => {
  const cols = Math.floor(map.width / SEARCH_STEP) + 1
  const rows = Math.floor(map.height / SEARCH_STEP) + 1
  const size = cols * rows
  const grid: NavigationGrid = {
    cols,
    rows,
    width: map.width,
    height: map.height,
    blocked: new Uint8Array(size),
    hidden: new Uint8Array(size),
    near: new Uint8Array(size),
    component: new Int32Array(size),
    edge: new Uint8Array(size),
  }
  for (const object of objects) {
    if (!isPassable(object)) {
      paintArea(grid, grid.blocked, grid.near, staticFootprint(object), margin)
      paintHidden(grid, grid.hidden, grid.near, object, margin)
    }
  }
  const bridges = bridgesOf(objects)
  for (let cell = 0; cell < size; cell++) {
    if (!grid.blocked[cell]) {
      const point = cellToPoint(grid, cell)
      const area = squareFootprint(point, margin)
      if (!isInsideMap(area, map) || !isFootprintTerrainPassable(area, map, terrain, bridges)) {
        grid.blocked[cell] = 1
        grid.near[cell] = 1
      } else if (!grid.near[cell] && map.hasSolid &&
          !isFootprintTerrainPassable(squareFootprint(point, margin + EDGE_PAD), map, terrain, bridges)) {
        grid.near[cell] = 1
      }
    }
  }
  labelComponents(grid)
  return grid
}

const signature = (objects: readonly StaticObject[], margin: number, terrain: string | undefined, map: TerrainMap) =>
  `${margin}|${terrain}|${map.key}|` +
  objects.map((o) => `${o.type},${o.position.x},${o.position.y}`).join(';')

const GRID_CACHE_SIZE = 16
const gridCache = new Map<string, NavigationGrid>()

export const navigationGrid = (
  objects: readonly StaticObject[], margin: number, terrain?: TerrainType | 'both', map: TerrainMap = EMPTY_TERRAIN,
): NavigationGrid => {
  const key = signature(objects, margin, terrain, map)
  let grid = gridCache.get(key)
  if (!grid) {
    grid = buildGrid(objects, margin, terrain, map)
    if (gridCache.size >= GRID_CACHE_SIZE) {
      gridCache.delete(gridCache.keys().next().value!)
    }
  }
  gridCache.delete(key)
  gridCache.set(key, grid)
  return grid
}

export const withDynamicBlockers = (grid: NavigationGrid, blockers: readonly Footprint[], margin: number): NavigationGrid => {
  if (!blockers.length) {
    return grid
  }
  const blocked = grid.blocked.slice()
  const near = grid.near.slice()
  for (const area of blockers) {
    paintArea(grid, blocked, near, area, margin)
  }
  return { ...grid, blocked, near }
}

export const nearestReachableCell = (grid: NavigationGrid, goalCell: number, components: ReadonlySet<number>): number => {
  if (goalCell < 0) {
    return -1
  }
  const { cols, rows } = grid
  const distances = new Int32Array(cols * rows).fill(-1)
  const queue = new Int32Array(cols * rows)
  let head = 0
  let tail = 0
  queue[tail++] = goalCell
  distances[goalCell] = 0
  while (head < tail) {
    const cell = queue[head++]
    for (const next of cellsAround(cell, cols, rows)) {
      if (distances[next] === -1) {
        distances[next] = distances[cell] + 1
        queue[tail++] = next
      }
    }
  }
  let best = -1
  let bestDistance = Infinity
  for (let cell = 0; cell < distances.length; cell++) {
    if (distances[cell] !== -1 && distances[cell] < bestDistance &&
        !grid.blocked[cell] && components.has(grid.component[cell])) {
      best = cell
      bestDistance = distances[cell]
    }
  }
  return best
}

export const componentAt = (grid: NavigationGrid, point: Point): number => {
  const cell = pointToCell(grid, point)
  if (cell < 0) {
    return -1
  }
  if (grid.component[cell] >= 0) {
    return grid.component[cell]
  }
  return cellsAround(cell, grid.cols, grid.rows).map((next) => grid.component[next]).find((component) => component >= 0) ?? -1
}
