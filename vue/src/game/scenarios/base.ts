import START_UNITS, { START_OBJECTS, TERRAIN_ZONES } from '@/game/config'
import type { Scenario } from '@/game/types'

export const BASE: Scenario = {
  id: 'base',
  name: 'Базовый',
  objects: START_OBJECTS,
  units: START_UNITS,
  terrain: TERRAIN_ZONES,
  events: [],
}
