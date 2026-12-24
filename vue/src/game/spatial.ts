import { MAP, OBJECT_TYPES, UNIT_TYPES } from './config'
import { worldToScreen } from './coords'
import type { TerrainMap } from './terrain'
import type { GameObject, Point, StaticObject, Unit } from './types'

export interface Footprint {
  position: Point
  halfWidth: number
  halfHeight: number
}

export interface CollisionWorld {
  objects: readonly StaticObject[]
  units: readonly Unit[]
  terrainMap?: TerrainMap
}

export interface CollisionOptions {
  ignoreId?: number
  reserved?: readonly Footprint[]
}

export interface ScreenBox {
  left: number
  top: number
  width: number
  height: number
}

export const COLLISION_EPSILON = 1e-7
export const SEARCH_STEP = MAP.cell / 2

export const isPassable = (object: { type: string }): boolean => !!OBJECT_TYPES[object.type]?.passable

export const unitFootprint = (unit: Unit): Footprint => ({
  position: unit.position,
  halfWidth: UNIT_TYPES[unit.type]?.width / 2,
  halfHeight: UNIT_TYPES[unit.type]?.width / 2,
})

export const objectSize = (object: Pick<StaticObject, 'type' | 'length' | 'vertical'>) => {
  const type = OBJECT_TYPES[object.type]
  const width = object.length ? object.length * MAP.cell : type.width
  return object.vertical ? { width: type.height, height: width } : { width, height: type.height }
}

export const staticFootprint = (object: StaticObject): Footprint => {
  const { width, height } = objectSize(object)
  return { position: object.position, halfWidth: width / 2, halfHeight: height / 2 }
}

export const squareFootprint = (position: Point, margin: number): Footprint => ({
  position, halfWidth: margin, halfHeight: margin,
})

export const isInsideFootprint = (object: StaticObject, point: Point): boolean => {
  const { width, height } = objectSize(object)
  return Math.abs(object.position.x - point.x) < width / 2 && Math.abs(object.position.y - point.y) < height / 2
}

export const isInsideMap = (area: Footprint, mapSize: { width: number; height: number } = MAP): boolean =>
  Math.abs(area.position.x) + area.halfWidth <= mapSize.width / 2 + COLLISION_EPSILON &&
  Math.abs(area.position.y) + area.halfHeight <= mapSize.height / 2 + COLLISION_EPSILON

export const overlaps = (a: Footprint, b: Footprint): boolean =>
  Math.abs(a.position.x - b.position.x) < a.halfWidth + b.halfWidth - COLLISION_EPSILON &&
  Math.abs(a.position.y - b.position.y) < a.halfHeight + b.halfHeight - COLLISION_EPSILON

export const cellsAround = (cell: number, cols: number, rows: number): number[] => {
  const col = cell % cols
  const row = Math.floor(cell / cols)
  const cells: number[] = []
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nextCol = col + dx
      const nextRow = row + dy
      if (nextCol >= 0 && nextCol < cols && nextRow >= 0 && nextRow < rows) {
        cells.push(nextRow * cols + nextCol)
      }
    }
  }
  return cells
}

export const someCellUnder = (
  area: Footprint, grid: Pick<TerrainMap, 'cols' | 'rows' | 'width' | 'height'>, test: (index: number) => boolean,
): boolean => {
  const minCol = Math.max(0, Math.floor((area.position.x - area.halfWidth + grid.width / 2) / MAP.cell))
  const maxCol = Math.min(grid.cols - 1, Math.ceil((area.position.x + area.halfWidth + grid.width / 2) / MAP.cell) - 1)
  const minRow = Math.max(0, Math.floor((area.position.y - area.halfHeight + grid.height / 2) / MAP.cell))
  const maxRow = Math.min(grid.rows - 1, Math.ceil((area.position.y + area.halfHeight + grid.height / 2) / MAP.cell) - 1)
  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      if (test(row * grid.cols + col)) {
        return true
      }
    }
  }
  return false
}

export const nearest = <T extends { position: Point }>(
  items: readonly T[], from: Point, accept: (item: T) => boolean, range = Infinity,
): T | null => {
  let best: T | null = null
  let bestDistance = Infinity
  for (const item of items) {
    if (accept(item)) {
      const distance = Math.hypot(item.position.x - from.x, item.position.y - from.y)
      if (distance <= range && distance < bestDistance) {
        best = item
        bestDistance = distance
      }
    }
  }
  return best
}

const segmentIntersectsObstacle = (from: Point, to: Point, area: Footprint, obstacle: Footprint): boolean => {
  let enter = 0
  let leave = 1
  for (const axis of ['x', 'y'] as const) {
    const half = axis === 'x'
      ? area.halfWidth + obstacle.halfWidth - COLLISION_EPSILON
      : area.halfHeight + obstacle.halfHeight - COLLISION_EPSILON
    const delta = to[axis] - from[axis]
    const min = obstacle.position[axis] - half
    const max = obstacle.position[axis] + half
    if (delta === 0) {
      if (from[axis] <= min || from[axis] >= max) {
        return false
      }
    } else {
      const t1 = (min - from[axis]) / delta
      const t2 = (max - from[axis]) / delta
      enter = Math.max(enter, Math.min(t1, t2))
      leave = Math.min(leave, Math.max(t1, t2))
      if (enter >= leave) {
        return false
      }
    }
  }
  return enter < leave
}

const isSolid = (item: GameObject, ignoreId?: number): boolean => item.id !== ignoreId && !isPassable(item)

const fillBox = (scratch: Footprint, position: Point, halfWidth: number, halfHeight: number): Footprint => {
  scratch.position = position
  scratch.halfWidth = halfWidth
  scratch.halfHeight = halfHeight
  return scratch
}

const objectBox = (object: StaticObject, scratch: Footprint): Footprint => {
  const type = OBJECT_TYPES[object.type]
  return fillBox(scratch, object.position, type.width / 2, type.height / 2)
}

const unitBox = (unit: Unit, scratch: Footprint): Footprint => {
  const halfSize = UNIT_TYPES[unit.type].width / 2
  return fillBox(scratch, unit.position, halfSize, halfSize)
}

export const objectsSweepFree = (
  objects: readonly StaticObject[], from: Point, to: Point, area: Footprint,
  scratch: Footprint, ignoreId?: number,
): boolean => {
  for (const object of objects) {
    if (isSolid(object, ignoreId) && segmentIntersectsObstacle(from, to, area, objectBox(object, scratch))) {
      return false
    }
  }
  return true
}

export const sweepFootprintsFree = (
  footprints: readonly Footprint[], from: Point, to: Point, area: Footprint,
): boolean => footprints.every((obstacle) => !segmentIntersectsObstacle(from, to, area, obstacle))

export const isAreaFree = (world: CollisionWorld, area: Footprint, options: CollisionOptions = {}): boolean => {
  if (!isInsideMap(area, world.terrainMap ?? MAP)) {
    return false
  }
  const scratch: Footprint = { position: { x: 0, y: 0 }, halfWidth: 0, halfHeight: 0 }
  for (const object of world.objects) {
    if (isSolid(object, options.ignoreId) && overlaps(area, objectBox(object, scratch))) {
      return false
    }
  }
  for (const unit of world.units) {
    if (unit.id !== options.ignoreId && overlaps(area, unitBox(unit, scratch))) {
      return false
    }
  }
  return (options.reserved ?? []).every((obstacle) => !overlaps(area, obstacle))
}

export const clampFootprintToMap = (area: Footprint, mapSize: { width: number; height: number } = MAP): Point => ({
  x: Math.max(-mapSize.width / 2 + area.halfWidth, Math.min(mapSize.width / 2 - area.halfWidth, area.position.x)),
  y: Math.max(-mapSize.height / 2 + area.halfHeight, Math.min(mapSize.height / 2 - area.halfHeight, area.position.y)),
})

export const findNearestFreePosition = (
  world: CollisionWorld,
  area: Footprint,
  options: CollisionOptions & { accept?: (point: Point) => boolean } = {},
): Point | null => {
  const mapSize = world.terrainMap ?? MAP
  if (area.halfWidth * 2 > mapSize.width || area.halfHeight * 2 > mapSize.height) {
    return null
  }
  const origin = clampFootprintToMap(area, mapSize)
  const available = (point: Point) => isAreaFree(world, { ...area, position: point }, options) &&
    (options.accept?.(point) ?? true)
  if (available(origin)) {
    return origin
  }

  let best: Point | null = null
  let bestDistance = Infinity
  const visit = (dx: number, dy: number) => {
    const distance = (dx * dx + dy * dy) * SEARCH_STEP ** 2
    const point = { x: origin.x + dx * SEARCH_STEP, y: origin.y + dy * SEARCH_STEP }
    if (distance < bestDistance && available(point)) {
      best = point
      bestDistance = distance
    }
  }
  const rings = Math.ceil(Math.max(mapSize.width, mapSize.height) / SEARCH_STEP)
  for (let ring = 1; ring <= rings && (ring * SEARCH_STEP) ** 2 <= bestDistance; ring++) {
    for (let offset = -ring; offset <= ring; offset++) {
      visit(-ring, offset)
      visit(ring, offset)
      if (Math.abs(offset) !== ring) {
        visit(offset, -ring)
        visit(offset, ring)
      }
    }
  }
  return best
}

export const unitIdsInsideBox = (
  units: readonly Unit[], box: ScreenBox, camera: Point, viewport: { width: number; height: number },
): number[] =>
  units
    .filter((unit) => {
      const point = worldToScreen(unit.position)
      const x = point.x - camera.x + viewport.width / 2
      const y = point.y - camera.y + viewport.height / 2 - UNIT_TYPES[unit.type].height / 2
      return x >= box.left && x <= box.left + box.width && y >= box.top && y <= box.top + box.height
    })
    .map((unit) => unit.id)
