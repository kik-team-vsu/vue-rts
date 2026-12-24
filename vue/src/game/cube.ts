import { boxStyle, worldToScreen } from './coords'

const SIDES = ['front', 'right', 'back', 'left'] as const

export const buildIsoCube = (size: number, height: number, zBottom: number, angle: number, color: string) => {
  const half = size / 2
  const fx = Math.cos(angle)
  const fy = Math.sin(angle)
  const rx = -fy
  const ry = fx
  const corner = (forward: number, right: number) => worldToScreen({
    x: half * forward * fx + half * right * rx,
    y: half * forward * fy + half * right * ry,
  })
  const corners = [corner(1, -1), corner(1, 1), corner(-1, 1), corner(-1, -1)]
  const normals = [fx + fy, rx + ry, -fx - fy, -rx - ry]

  const walls = SIDES.flatMap((side, index) => {
    const from = corners[index]
    const to = corners[(index + 1) % SIDES.length]
    return normals[index] > 0.01 ? [{
      side,
      style: {
        ...boxStyle(to.x, to.y - zBottom - height, size, height),
        backgroundColor: color,
        transform: `matrix(${(from.x - to.x) / size}, ${(from.y - to.y) / size}, 0, 1, 0, 0)`,
      },
    }] : []
  })

  const topStyle = {
    ...boxStyle(-half, -half - zBottom - height, size, size),
    backgroundColor: color,
    transform: `scaleY(0.5) rotate(45deg) rotate(${angle}rad)`,
  }

  return { walls, topStyle }
}
