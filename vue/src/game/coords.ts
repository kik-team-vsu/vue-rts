import { MAP } from './config'
import type { Point } from './types'

export const ISO_SCALE = Math.SQRT1_2

export const worldToScreen = (point: Point): Point => ({
  x: (point.x - point.y) * ISO_SCALE,
  y: ((point.x + point.y) * ISO_SCALE) / 2,
})

export const screenToWorld = (point: Point): Point => ({
  x: (point.x + 2 * point.y) / (2 * ISO_SCALE),
  y: (2 * point.y - point.x) / (2 * ISO_SCALE),
})

export const depthZIndex = (screenPoint: Point): number => Math.round(screenPoint.y) + 20000

export const clampToMap = (point: Point, mapSize?: { width?: number; height?: number } | null): Point => {
  const width = mapSize?.width ?? MAP.width
  const height = mapSize?.height ?? MAP.height
  return {
    x: Math.max(-width / 2, Math.min(width / 2, point.x)),
    y: Math.max(-height / 2, Math.min(height / 2, point.y)),
  }
}

export const lineStyle = (from: Point, to: Point) => {
  const dx = to.x - from.x
  const dy = to.y - from.y
  return {
    left: from.x + 'px',
    top: from.y + 'px',
    width: Math.hypot(dx, dy) + 'px',
    transform: `rotate(${Math.atan2(dy, dx)}rad)`,
  }
}

export const DIRECTIONS_COUNT = 8
export const DIRECTION_STEP = (Math.PI * 2) / DIRECTIONS_COUNT

export const snapTo8Directions = (angle: number): number =>
    Math.round(angle / DIRECTION_STEP) * DIRECTION_STEP

const DIRECTION_NAMES: Record<number, string> = {
  0: 'Юго-восток',
  1: 'Юг',
  2: 'Юго-запад',
  3: 'Запад',
  4: 'Северо-запад',
  5: 'Север',
  6: 'Северо-восток',
  7: 'Восток',
}

export const directionName = (facing: number): string => {
  const index = ((Math.round(facing / DIRECTION_STEP) % DIRECTIONS_COUNT) + DIRECTIONS_COUNT) % DIRECTIONS_COUNT
  return DIRECTION_NAMES[index]
}