import { makeBuilding, makeNeutral, makeUnit } from './helpers'
import type { Scenario } from '@/game/types'

export const BATTLE: Scenario = {
  id: 'battle',
  name: 'Битва',
  objects: [
    makeBuilding(1, 'castle', 1, -600, 0),
    makeBuilding(2, 'castle', 2, 600, 0),
    makeNeutral(3, 'forest', 0, -250),
    makeNeutral(4, 'forest', 0, 250),
  ],
  units: [
    makeUnit(5, 'warrior', 1, -350, -60),
    makeUnit(6, 'warrior', 1, -350, 60),
    makeUnit(7, 'worker', 1, -420, 0),
    makeUnit(8, 'warrior', 2, 350, -60),
    makeUnit(9, 'warrior', 2, 350, 60),
    makeUnit(10, 'worker', 2, 420, 0),
  ],
  terrain: [],
}
