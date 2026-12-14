// Туман войны: карта разбита на секции MAP.cell × MAP.cell (те же клетки, что у местности).
// У каждой группы своя сетка флагов: EXPLORED - секцию хоть раз видели (карта остаётся в памяти),
// VISIBLE - секцию прямо сейчас видит юнит или здание группы. В начале сценария всё закрыто (0)

import { MAP, OBJECT_TYPES, UNIT_TYPES } from './config'
import type { Footprint } from './spatial'
import type { DisplayObject, Point, StaticObject, Unit } from './types'

export const FOG_COLS = MAP.width / MAP.cell
export const FOG_ROWS = MAP.height / MAP.cell

export const FOG_EXPLORED = 1
export const FOG_VISIBLE = 2

export type FogGrid = Uint8Array

// Обзор, если в типе он не задан: у юнитов и зданий групп; нейтральные объекты не видят
export const DEFAULT_UNIT_VISION = 4 * MAP.cell
export const DEFAULT_BUILDING_VISION = 4 * MAP.cell

export const createFogGrid = (): FogGrid => new Uint8Array(FOG_COLS * FOG_ROWS)

// Радиус обзора объекта или юнита (в мировых пикселях от центра); 0 - объект ничего не открывает
export const visionOf = (item: StaticObject | Unit): number => {
  if (item.group <= 0) {
    return 0
  }
  if (Object.hasOwn(UNIT_TYPES, item.type)) {
    return UNIT_TYPES[item.type].vision ?? DEFAULT_UNIT_VISION
  }
  const type = OBJECT_TYPES[item.type]
  return type ? type.vision ?? DEFAULT_BUILDING_VISION : 0
}

// Новый кадр: всё, что было видно, становится просто разведанным
export const clearVisible = (grid: FogGrid): void => {
  for (let i = 0; i < grid.length; i++) {
    grid[i] &= ~FOG_VISIBLE
  }
}

// Открыть круг обзора: секция видна, если её центр внутри круга
export const revealCircle = (grid: FogGrid, center: Point, radius: number): void => {
  if (!(radius > 0) || !Number.isFinite(center.x) || !Number.isFinite(center.y)) {
    return
  }
  const col0 = (center.x + MAP.width / 2) / MAP.cell
  const row0 = (center.y + MAP.height / 2) / MAP.cell
  const r = radius / MAP.cell
  const minRow = Math.max(0, Math.floor(row0 - r))
  const maxRow = Math.min(FOG_ROWS - 1, Math.ceil(row0 + r))
  const minCol = Math.max(0, Math.floor(col0 - r))
  const maxCol = Math.min(FOG_COLS - 1, Math.ceil(col0 + r))
  for (let row = minRow; row <= maxRow; row++) {
    const dy = row + 0.5 - row0
    for (let col = minCol; col <= maxCol; col++) {
      const dx = col + 0.5 - col0
      if (dx * dx + dy * dy <= r * r) {
        grid[row * FOG_COLS + col] |= FOG_EXPLORED | FOG_VISIBLE
      }
    }
  }
  // секция, в которой стоит сам объект, видна всегда, даже при крошечном радиусе
  const col = Math.floor(col0)
  const row = Math.floor(row0)
  if (col >= 0 && col < FOG_COLS && row >= 0 && row < FOG_ROWS) {
    grid[row * FOG_COLS + col] |= FOG_EXPLORED | FOG_VISIBLE
  }
}

// Пересчитать видимость сетки группы по её юнитам и зданиям
export const updateFogGrid = (grid: FogGrid, sources: readonly (StaticObject | Unit)[]): void => {
  clearVisible(grid)
  for (const item of sources) {
    revealCircle(grid, item.position, visionOf(item))
  }
}

// Диапазон секций под основанием (обрезан по карте); null - основание вне карты
const cellRange = (area: Footprint) => {
  const minCol = Math.max(0, Math.floor((area.position.x - area.halfWidth + MAP.width / 2) / MAP.cell))
  const maxCol = Math.min(FOG_COLS - 1, Math.ceil((area.position.x + area.halfWidth + MAP.width / 2) / MAP.cell) - 1)
  const minRow = Math.max(0, Math.floor((area.position.y - area.halfHeight + MAP.height / 2) / MAP.cell))
  const maxRow = Math.min(FOG_ROWS - 1, Math.ceil((area.position.y + area.halfHeight + MAP.height / 2) / MAP.cell) - 1)
  return minCol > maxCol || minRow > maxRow ? null : { minCol, maxCol, minRow, maxRow }
}

const someCell = (grid: FogGrid, area: Footprint, flag: number): boolean => {
  const range = cellRange(area)
  if (!range) {
    return false
  }
  for (let row = range.minRow; row <= range.maxRow; row++) {
    for (let col = range.minCol; col <= range.maxCol; col++) {
      if (grid[row * FOG_COLS + col] & flag) {
        return true
      }
    }
  }
  return false
}

// Объект на основании area виден, если видна хотя бы одна секция под ним
export const isAreaVisible = (grid: FogGrid, area: Footprint): boolean => someCell(grid, area, FOG_VISIBLE)

// Участок полностью разведан: ни одной закрытой секции под ним (для строительства)
export const isAreaExplored = (grid: FogGrid, area: Footprint): boolean => {
  const range = cellRange(area)
  if (!range) {
    return false
  }
  for (let row = range.minRow; row <= range.maxRow; row++) {
    for (let col = range.minCol; col <= range.maxCol; col++) {
      if (!(grid[row * FOG_COLS + col] & FOG_EXPLORED)) {
        return false
      }
    }
  }
  return true
}

// Снимок объекта, каким группа его увидела: здание помнится, даже когда юниты ушли.
// Прежний снимок возвращаем как есть, если ничего не изменилось - меньше перерисовок
export const snapshotObject = (object: StaticObject, constructing: boolean, previous?: DisplayObject): DisplayObject => {
  if (previous && previous.hp === object.hp && previous.amount === object.amount &&
    previous.constructing === constructing && previous.group === object.group && previous.type === object.type) {
    return previous
  }
  return { ...object, position: { ...object.position }, fogged: true, constructing }
}

// Память группы о статичных объектах: видимые сейчас обновляются, а запомненные, место которых
// снова видно, но объекта там уже нет (разрушен или исчерпан), забываются.
// Объект, построенный вне обзора, в память не попадает, пока его явно не увидят
export const updateMemory = (
  memory: Map<number, DisplayObject>,
  grid: FogGrid,
  objects: readonly StaticObject[],
  footprint: (object: StaticObject) => Footprint,
  isConstructing: (object: StaticObject) => boolean,
): void => {
  const seen = new Set<number>()
  for (const object of objects) {
    if (isAreaVisible(grid, footprint(object))) {
      memory.set(object.id, snapshotObject(object, isConstructing(object), memory.get(object.id)))
      seen.add(object.id)
    }
  }
  for (const [id, snapshot] of memory) {
    if (!seen.has(id) && isAreaVisible(grid, footprint(snapshot))) {
      memory.delete(id)
    }
  }
}

// Цвет тумана: закрытая карта непроглядна, разведанная без обзора - затемнена
const FOG_RGB = [10, 10, 12]
const ALPHA_HIDDEN = 255
const ALPHA_EXPLORED = 150

// Заполнить пиксели картинки FOG_COLS × FOG_ROWS (RGBA) по сетке; без сетки всё закрыто
export const paintFogImage = (grid: FogGrid | null, pixels: Uint8ClampedArray): void => {
  for (let i = 0; i < FOG_COLS * FOG_ROWS; i++) {
    const flags = grid ? grid[i] : 0
    const offset = i * 4
    pixels[offset] = FOG_RGB[0]
    pixels[offset + 1] = FOG_RGB[1]
    pixels[offset + 2] = FOG_RGB[2]
    pixels[offset + 3] = flags & FOG_VISIBLE ? 0 : flags & FOG_EXPLORED ? ALPHA_EXPLORED : ALPHA_HIDDEN
  }
}
