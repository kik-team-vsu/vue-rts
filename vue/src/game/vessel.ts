import { worldToScreen } from './coords'
import type { Point } from './types'

const LENGTH = 84
const BEAM = 34

const HULL: [number, number][] = [[0.5, 0], [0.44, -0.42], [0, -0.5], [-0.44, -0.42], [-0.5, 0], [-0.44, 0.42], [0, 0.5], [0.44, 0.42]]
const DECK = HULL.map(([x, y]): [number, number] => [x * 0.85, y * 0.8])

export const BOAT_SIZE = Math.round(LENGTH * 2.2 + BEAM)

export const boatOutline = (position: Point, facing: number) => {
  const cos = Math.cos(facing)
  const sin = Math.sin(facing)
  const center = worldToScreen(position)
  const outline = (points: [number, number][], shiftY = 0) => points.map(([x, y]) => {
    const p = worldToScreen({
      x: position.x + x * LENGTH * cos - y * BEAM * sin,
      y: position.y + x * LENGTH * sin + y * BEAM * cos,
    })
    return `${(p.x - center.x).toFixed(1)},${(p.y - center.y + shiftY).toFixed(1)}`
  }).join(' ')
  return { keel: outline(HULL, 7), hull: outline(HULL), deck: outline(DECK) }
}
