import type { Point } from './types'

export const ISO_SCALE = Math.SQRT1_2

const DIRECTIONS_COUNT = 8
export const DIRECTION_STEP = (Math.PI * 2) / DIRECTIONS_COUNT
const DIRECTION_NAMES = ['Юго-восток', 'Юг', 'Юго-запад', 'Запад', 'Северо-запад', 'Север', 'Северо-восток', 'Восток']

export const px = (value: number) => `${value}px`

export const pointStyle = (point: Point) => ({ left: px(point.x), top: px(point.y) })

export const boxStyle = (left: number, top: number, width: number, height: number) => ({
  left: px(left),
  top: px(top),
  width: px(width),
  height: px(height),
})

export const worldToScreen = (point: Point): Point => ({
  x: (point.x - point.y) * ISO_SCALE,
  y: ((point.x + point.y) * ISO_SCALE) / 2,
})

export const screenToWorld = (point: Point): Point => ({
  x: (point.x + 2 * point.y) / (2 * ISO_SCALE),
  y: (2 * point.y - point.x) / (2 * ISO_SCALE),
})

export const viewToWorld = (point: Point, view: { width: number; height: number }, camera: Point): Point => screenToWorld({
  x: point.x - view.width / 2 + camera.x,
  y: point.y - view.height / 2 + camera.y,
})

export const clientToView = (event: MouseEvent, rect: DOMRect): Point => ({
  x: event.clientX - rect.left,
  y: event.clientY - rect.top,
})

export const depthZIndex = (screenPoint: Point): number => Math.round(screenPoint.y) + 20000

export const lineStyle = (from: Point, to: Point) => ({
  ...pointStyle(from),
  width: px(Math.hypot(to.x - from.x, to.y - from.y)),
  transform: `rotate(${Math.atan2(to.y - from.y, to.x - from.x)}rad)`,
})

export const snapTo8Directions = (angle: number): number =>
  Math.round(angle / DIRECTION_STEP) * DIRECTION_STEP

export const directionName = (facing: number): string => {
  const index = ((Math.round(facing / DIRECTION_STEP) % DIRECTIONS_COUNT) + DIRECTIONS_COUNT) % DIRECTIONS_COUNT
  return DIRECTION_NAMES[index]
}
