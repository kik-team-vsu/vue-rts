import { isBlocked, isSegmentFreeStatic, isSweepBlockersFree } from './obstacles'
import type { NavigationOptions } from './obstacles'
import {
  cellToPoint, cellX, cellY, componentAt, nearestReachableCell, navigationGrid, pointToCell,
  withDynamicBlockers,
} from './navigation'
import { COLLISION_EPSILON, findNearestFreePosition, SEARCH_STEP, squareFootprint, unitFootprint } from './spatial'
import type { Point, StaticObject } from './types'

const STEP = SEARCH_STEP

const distance = (a: Point, b: Point) => Math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2)

interface PathOptions extends NavigationOptions {
  allowPartial?: boolean
}

interface PathNode {
  cell: number
  cost: number
  priority: number
}

class PathQueue {
  private items: PathNode[] = []

  get length() { return this.items.length }

  push(item: PathNode) {
    let index = this.items.length
    this.items.push(item)
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2)
      if (this.items[parent].priority <= item.priority) {
        break
      }
      this.items[index] = this.items[parent]
      index = parent
    }
    this.items[index] = item
  }

  pop() {
    const first = this.items[0]
    const last = this.items.pop()!
    if (this.items.length) {
      let index = 0
      while (index * 2 + 1 < this.items.length) {
        let child = index * 2 + 1
        if (child + 1 < this.items.length && this.items[child + 1].priority < this.items[child].priority) {
          child++
        }
        if (last.priority <= this.items[child].priority) {
          break
        }
        this.items[index] = this.items[child]
        index = child
      }
      this.items[index] = last
    }
    return first
  }
}

const smoothPath = (from: Point, points: Point[], free: (a: Point, b: Point) => boolean): Point[] => {
  if (!points.length) {
    return points
  }
  const result: Point[] = []
  const last = points.length - 1
  let anchor = from
  let index = 0
  while (index < last) {
    if (free(anchor, points[last])) {
      break
    }
    let lo = index
    let hi = last
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (free(anchor, points[mid])) {
        lo = mid
      }
      else hi = mid
    }
    result.push(points[lo])
    anchor = points[lo]
    index = lo + 1
  }
  result.push(points[last])
  return result
}

export const findPath = (
    from: Point, to: Point, objects: readonly StaticObject[], margin: number, options: PathOptions = {},
): Point[] => {
  const blockers = [
    ...(options.units ?? []).filter((unit) => unit.id !== options.ignoreId).map(unitFootprint),
    ...(options.reserved ?? []),
  ]
  const grid = withDynamicBlockers(navigationGrid(objects, margin, options.terrain, options.terrainMap), blockers, margin)
  const { blocked, hidden, near, edge, cols, rows } = grid

  const dynamicFree = (a: Point, b: Point) => isSweepBlockersFree(a, b, blockers, margin)
  const staticFree = (a: Point, b: Point) => isSegmentFreeStatic(a, b, objects, margin, {
    terrain: options.terrain, terrainMap: options.terrainMap,
  })
  const free = (a: Point, b: Point) => staticFree(a, b) && dynamicFree(a, b)
  if (!free(from, from)) {
    return []
  }

  const seeds: number[] = []
  const startCell = pointToCell(grid, from)
  const startCol = startCell % cols
  const startRow = Math.floor(startCell / cols)
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const col = startCol + dx
      const row = startRow + dy
      if (col >= 0 && col < cols && row >= 0 && row < rows) {
        const cell = row * cols + col
        if (!blocked[cell] && free(from, cellToPoint(grid, cell))) {
          seeds.push(cell)
        }
      }
    }
  }
  const startComponents = new Set(seeds.map((cell) => grid.component[cell]))
  const knownStart = seeds.length > 0 && !startComponents.has(-1)

  let goal = findNearestFreePosition(
      { objects, units: options.units ?? [], terrainMap: options.terrainMap }, squareFootprint(to, margin),
      { ...options, accept: (point) => !isBlocked(point, objects, margin, options) },
  )
  if (knownStart && (!goal || !startComponents.has(componentAt(grid, goal)))) {
    if (options.allowPartial === false) {
      return []
    }
    const cell = nearestReachableCell(grid, pointToCell(grid, goal ?? to), startComponents)
    goal = cell === -1 ? null : cellToPoint(grid, cell)
  }
  if (!goal || distance(from, goal) < COLLISION_EPSILON) {
    return []
  }
  if (free(from, goal)) {
    return [goal]
  }

  const goalX = goal.x
  const goalY = goal.y
  const cost = new Float64Array(cols * rows).fill(Infinity)
  const parent = new Int32Array(cols * rows).fill(-1)
  const closed = new Uint8Array(cols * rows)
  const open = new PathQueue()
  for (const cell of seeds) {
    const point = cellToPoint(grid, cell)
    cost[cell] = distance(from, point)
    open.push({ cell, cost: cost[cell], priority: cost[cell] + distance(point, goal) })
  }

  const cellPt: Point = { x: 0, y: 0 }
  const nextPt: Point = { x: 0, y: 0 }
  let best = -1
  let bestDistance = distance(from, goal)
  let reached = false
  while (open.length) {
    const entry = open.pop()
    const cell = entry.cell
    if (!closed[cell] && entry.cost === cost[cell]) {
      closed[cell] = 1
      const col = cell % cols
      const row = (cell - col) / cols
      const px = cellX(grid, col)
      const py = cellY(grid, row)
      const remaining = Math.sqrt((goalX - px) ** 2 + (goalY - py) ** 2)
      if (remaining < bestDistance) {
        best = cell
        bestDistance = remaining
      }
      if (remaining <= STEP * Math.SQRT2) {
        cellPt.x = px
        cellPt.y = py
        if (free(cellPt, goal)) {
          best = cell
          reached = true
          break
        }
      }
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nextCol = col + dx
          const nextRow = row + dy
          const next = cell + dy * cols + dx
          const nextCost = cost[cell] + (dx && dy ? STEP * Math.SQRT2 : STEP)
          const visitable = (dx || dy) && nextCol >= 0 && nextCol < cols && nextRow >= 0 && nextRow < rows &&
              !closed[next] && !blocked[next] && !(hidden[next] && !hidden[cell]) && nextCost < cost[next]
          if (visitable) {
            let edgeFree = true
            if (near[cell] || near[next]) {
              cellPt.x = px
              cellPt.y = py
              nextPt.x = px + dx * STEP
              nextPt.y = py + dy * STEP
              edgeFree = dynamicFree(cellPt, nextPt)
              if (edgeFree) {
                const forward = dy === 1 || (dy === 0 && dx === 1)
                const base = forward ? cell : next
                const cdx = forward ? dx : -dx
                const field = forward && dy === 0 ? 0 : cdx === 1 ? 1 : cdx === 0 ? 2 : 3
                const shift = field * 2
                let verdict = (edge[base] >> shift) & 3
                if (!verdict) {
                  verdict = staticFree(cellPt, nextPt) ? 1 : 2
                  edge[base] = (edge[base] & ~(3 << shift)) | (verdict << shift)
                }
                edgeFree = verdict !== 2
              }
            }
            if (edgeFree) {
              cost[next] = nextCost
              parent[next] = cell
              const nx = px + dx * STEP
              const ny = py + dy * STEP
              open.push({ cell: next, cost: nextCost, priority: nextCost + Math.sqrt((goalX - nx) ** 2 + (goalY - ny) ** 2) })
            }
          }
        }
      }
    }
  }

  if (best === -1 || (!reached && options.allowPartial === false)) {
    return []
  }
  const points: Point[] = []
  for (let cell = best; cell !== -1; cell = parent[cell]) points.push(cellToPoint(grid, cell))
  points.reverse()
  if (reached) {
    points.push(goal)
  }
  return smoothPath(from, points, free).filter((point) => distance(from, point) > COLLISION_EPSILON)
}
