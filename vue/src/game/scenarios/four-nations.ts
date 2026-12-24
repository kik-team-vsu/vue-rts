import { makeBuilding, makeNeutral, makeUnit } from './helpers'
import type { Scenario } from '@/game/types'

export const FOUR_NATIONS: Scenario = {
  id: 'four-nations',
  name: 'Четыре нации',
  nations: [
    { id: 1, name: 'Северяне', color: '#2563eb' },
    { id: 4, name: 'Степняки', color: '#15803d' },
    { id: 7, name: 'Горцы', color: '#ea580c' },
    { id: 10, name: 'Островитяне', color: '#9333ea' },
  ],
  objects: [
    makeBuilding(1, 'castle', 1, -600, -600),
    makeBuilding(2, 'castle', 4, 600, -600),
    makeBuilding(3, 'castle', 7, -600, 600),
    makeBuilding(4, 'castle', 10, 600, 600),
    makeBuilding(5, 'warehouse', 1, -600, -400),
    makeBuilding(6, 'warehouse', 4, 600, -400),
    makeBuilding(7, 'warehouse', 7, -600, 400),
    makeBuilding(8, 'warehouse', 10, 600, 400),
    makeNeutral(17, 'forest', -850, -600),
    makeNeutral(18, 'forest', 850, -600),
    makeNeutral(19, 'forest', -850, 600),
    makeNeutral(20, 'forest', 850, 600),
    makeNeutral(21, 'stone', 0, -200),
    makeNeutral(22, 'gold', 0, 200),
    makeNeutral(23, 'ore', 200, 0),
  ],
  units: [
    makeUnit(9, 'worker', 1, -450, -600),
    makeUnit(10, 'warrior', 1, -450, -500),
    makeUnit(11, 'worker', 4, 450, -600),
    makeUnit(12, 'warrior', 4, 450, -500),
    makeUnit(13, 'worker', 7, -450, 600),
    makeUnit(14, 'warrior', 7, -450, 500),
    makeUnit(15, 'worker', 10, 450, 600),
    makeUnit(16, 'warrior', 10, 450, 500),
  ],
  terrain: [],
}
