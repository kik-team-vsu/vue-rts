import { boxStyle, ISO_SCALE, lineStyle, pointStyle, px, worldToScreen } from './coords'
import { objectSize } from './spatial'
import type { ObjectType, Point, StaticObject } from './types'

export interface ShapePart {
  element: string
  modifier?: string
  style: object
}

const TOOTH_SIZE = 20
const TRUNK_WIDTH = 10
const BRANCH_PAIRS = 4
const BRANCH_ANGLE = 25
const TREES = [
  { at: { x: 26, y: -28 }, trunk: 66 },
  { at: { x: -30, y: -16 }, trunk: 58 },
  { at: { x: -2, y: 22 }, trunk: 52 },
]
const BOULDERS = [
  { at: { x: 0, y: -14 }, widthPart: 0.95, heightPart: 0.5, brightness: 0.75 },
  { at: { x: -22, y: 16 }, widthPart: 0.55, heightPart: 0.38, brightness: 1 },
  { at: { x: 20, y: 18 }, widthPart: 0.42, heightPart: 0.3, brightness: 0.85 },
]

const part = (element: string, style: object, modifier?: string): ShapePart => ({ element, modifier, style })

const polygon = (points: Point[], color: string, brightness: number) => {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  return part('slope', {
    ...boxStyle(left, top, Math.max(...xs) - left, Math.max(...ys) - top),
    backgroundColor: color,
    filter: `brightness(${brightness})`,
    clipPath: `polygon(${points.map((p) => `${p.x - left}px ${p.y - top}px`).join(', ')})`,
  })
}

const edge = (from: Point, to: Point) => part('edge', lineStyle(from, to))

const pyramidRoof = ({ width, height, color, wallHeight = 0, roofHeight = 0, roofColor }: ObjectType) => {
  const corner = (x: number, y: number): Point => {
    const point = worldToScreen({ x, y })
    return { x: point.x, y: point.y - wallHeight }
  }
  const back = corner(-width / 2, -height / 2)
  const left = corner(-width / 2, height / 2)
  const right = corner(width / 2, -height / 2)
  const front = corner(width / 2, height / 2)
  const peak = { x: 0, y: -wallHeight - roofHeight }
  const fill = roofColor ?? color
  return [
    polygon([back, left, peak], fill, 0.8), polygon([back, right, peak], fill, 0.6),
    edge(back, left), edge(back, right), edge(back, peak),
    polygon([left, front, peak], fill, 1), polygon([front, right, peak], fill, 0.7),
    edge(left, peak), edge(front, peak), edge(right, peak),
  ]
}

const battlements = ({ width, height, color, wallHeight = 0, roofHeight = 0, roofColor }: ObjectType) => {
  const row = (alongX: boolean, fixed: number) => {
    const length = alongX ? width : height
    const count = Math.max(2, Math.round((length / TOOTH_SIZE + 1) / 2))
    const size = length / (2 * count - 1)
    return Array.from({ length: count }, (_, index) => {
      const offset = index * 2 * size
      const start = alongX
        ? worldToScreen({ x: -width / 2 + offset, y: fixed })
        : worldToScreen({ x: fixed, y: height / 2 - offset })
      return part('tooth', {
        ...boxStyle(start.x, start.y - wallHeight - roofHeight, size, roofHeight),
        backgroundColor: roofColor ?? color,
        transform: `matrix(${ISO_SCALE}, ${((alongX ? 1 : -1) * ISO_SCALE) / 2}, 0, 1, 0, 0)`,
      }, alongX ? undefined : 'right')
    })
  }
  return [...row(true, -height / 2), ...row(false, -width / 2), ...row(true, height / 2), ...row(false, width / 2)]
}

const grove = ({ color, branchColor }: ObjectType) => TREES.flatMap(({ at, trunk }) => {
  const base = worldToScreen(at)
  return [
    part('trunk', {
      ...boxStyle(base.x - TRUNK_WIDTH / 2, base.y - trunk, TRUNK_WIDTH, trunk),
      backgroundColor: color,
    }),
    ...Array.from({ length: BRANCH_PAIRS }, (_, i) => [BRANCH_ANGLE, 180 - BRANCH_ANGLE].map((angle) => part('branch', {
      ...pointStyle({ x: base.x, y: base.y - trunk * (0.3 + i * 0.2) }),
      width: px(trunk * 0.35 * (1 - i * 0.2)),
      backgroundColor: branchColor,
      transform: `rotate(${angle}deg)`,
    }))).flat(),
  ]
})

const rocks = ({ width, color }: ObjectType) => BOULDERS.map(({ at, widthPart, heightPart, brightness }) => {
  const base = worldToScreen(at)
  return part('stone', {
    ...boxStyle(base.x - (width * widthPart) / 2, base.y - width * heightPart, width * widthPart, width * heightPart),
    backgroundColor: color,
    filter: `brightness(${brightness})`,
  })
})

export const objectFaces = (object: StaticObject, type: ObjectType) => {
  const { width, height } = objectSize(object)
  const color = type.groundColor ?? type.color
  const wallHeight = type.wallHeight ?? 0
  const wall = (corner: Point, length: number, skew: number) => ({
    ...boxStyle(corner.x, corner.y - wallHeight, length, wallHeight),
    backgroundColor: color,
    transform: `matrix(${ISO_SCALE}, ${skew}, 0, 1, 0, 0)`,
  })
  return {
    leftWall: wall(worldToScreen({ x: -width / 2, y: height / 2 }), width, ISO_SCALE / 2),
    rightWall: wall(worldToScreen({ x: width / 2, y: height / 2 }), height, -ISO_SCALE / 2),
    top: { ...boxStyle(-width / 2, -height / 2 - wallHeight, width, height), backgroundColor: color },
  }
}

export const objectParts = (type: ObjectType): ShapePart[] => {
  const roof = !type.roofHeight ? [] : type.roofType === 'battlements' ? battlements(type) : pyramidRoof(type)
  const shape = type.shape === 'grove' ? grove(type) : type.shape === 'rocks' ? rocks(type) : []
  return [...roof, ...shape]
}

export const roofTopOffset = ({ width, height, wallHeight = 0, roofHeight = 0, roofType }: ObjectType): number => {
  const backCorner = -worldToScreen({ x: -width / 2, y: -height / 2 }).y
  return roofType === 'battlements'
    ? wallHeight + backCorner + roofHeight
    : wallHeight + Math.max(backCorner, roofHeight)
}
