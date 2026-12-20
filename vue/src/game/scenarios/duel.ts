import { makeUnit } from './helpers'
import type { Scenario } from '@/game/types'

export const DUEL: Scenario = {
  id: 'duel',
  name: 'Дуэль',
  objects: [],
  units: [
    makeUnit(2, 'warrior', 1, -200, 0),
    makeUnit(3, 'warrior', 2, 200, 0),
  ],
  terrain: [],
}
