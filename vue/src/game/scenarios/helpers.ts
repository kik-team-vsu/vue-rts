import { OBJECT_TYPES, UNIT_TYPES } from '@/game/config'
import type { BuildingType, StaticObject, Unit } from '@/game/types'

export const makeUnit = (id: number, type: string, group: number, x: number, y: number): Unit => ({
  id,
  type,
  group,
  hp: UNIT_TYPES[type].maxHp,
  position: { x, y },
  target: null,
})

export const makeBuilding = (id: number, type: string, group: number, x: number, y: number): StaticObject => ({
  id,
  type,
  group,
  hp: (OBJECT_TYPES[type] as BuildingType).maxHp,
  position: { x, y },
})

export const makeNeutral = (id: number, type: string, x: number, y: number): StaticObject => ({
  id,
  type,
  group: 0,
  position: { x, y },
})
