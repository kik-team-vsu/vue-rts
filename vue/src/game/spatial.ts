import { MAP, OBJECT_TYPES, UNIT_TYPES } from './config'
import { worldToScreen } from './coords'
import type { TerrainMap } from './terrain'
import type { Point, StaticObject, Unit } from './types'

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

export const COLLISION_EPSILON = 1e-7
export const SEARCH_STEP = MAP.cell / 2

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

export const objectsSweepFree = (
  objects: readonly StaticObject[], from: Point, to: Point, area: Footprint,
  scratch: Footprint, ignoreId?: number,
): boolean => {
  for (const object of objects) {
    if (object.id !== ignoreId && !OBJECT_TYPES[object.type]?.passable) {
      const type = OBJECT_TYPES[object.type]
      scratch.position = object.position
      scratch.halfWidth = type.width / 2
      scratch.halfHeight = type.height / 2
      if (segmentIntersectsObstacle(from, to, area, scratch)) {
        return false
      }
    }
  }
  return true
}

export const sweepFootprintsFree = (
  footprints: readonly Footprint[], from: Point, to: Point, area: Footprint,
): boolean => {
  for (const obstacle of footprints) {
    if (segmentIntersectsObstacle(from, to, area, obstacle)) {
      return false
    }
  }
  return true
}

export const isAreaFree = (world: CollisionWorld, area: Footprint, options: CollisionOptions = {}): boolean => {
  if (!isInsideMap(area, world.terrainMap ?? MAP)) {
    return false
  }
  const scratch: Footprint = { position: { x: 0, y: 0 }, halfWidth: 0, halfHeight: 0 }
  for (const object of world.objects) {
    if (object.id !== options.ignoreId && !OBJECT_TYPES[object.type]?.passable) {
      const type = OBJECT_TYPES[object.type]
      scratch.position = object.position
      scratch.halfWidth = type.width / 2
      scratch.halfHeight = type.height / 2
      if (overlaps(area, scratch)) {
        return false
      }
    }
  }
  for (const unit of world.units) {
    if (unit.id !== options.ignoreId) {
      const type = UNIT_TYPES[unit.type]
      scratch.position = unit.position
      scratch.halfWidth = type.width / 2
      scratch.halfHeight = type.width / 2
      if (overlaps(area, scratch)) {
        return false
      }
    }
  }
  for (const obstacle of options.reserved ?? []) {
    if (overlaps(area, obstacle)) {
      return false
    }
  }
  return true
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
    if (distance >= bestDistance) {
      return
    }
    const point = { x: origin.x + dx * SEARCH_STEP, y: origin.y + dy * SEARCH_STEP }
    if (available(point)) {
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

export interface ScreenBox {
  left: number
  top: number
  width: number
  height: number
}

export const unitIdsInsideBox = (
  units: readonly Unit[], box: ScreenBox, camera: Point, viewport: { width: number, height: number },
): number[] =>
  units
    .filter((unit) => {
      const point = worldToScreen(unit.position)
      const x = point.x - camera.x + viewport.width / 2
      const y = point.y - camera.y + viewport.height / 2 - UNIT_TYPES[unit.type].height / 2
      return x >= box.left && x <= box.left + box.width && y >= box.top && y <= box.top + box.height
    })
    .map((unit) => unit.id)
