import { makeBuilding, makeUnit } from './helpers'
import type { Scenario } from '@/game/types'

// Номера наций не зависят от места в списке или количества цветов палитры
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
    makeBuilding(1, 'house', 1, -600, -600),
    makeBuilding(2, 'house', 4, 600, -600),
    makeBuilding(3, 'house', 7, -600, 600),
    makeBuilding(4, 'house', 10, 600, 600),
    makeBuilding(5, 'warehouse', 1, -600, -400),
    makeBuilding(6, 'warehouse', 4, 600, -400),
    makeBuilding(7, 'warehouse', 7, -600, 400),
    makeBuilding(8, 'warehouse', 10, 600, 400),
    { id: 17, type: 'forest', group: 0, position: { x: -850, y: -600 } },
    { id: 18, type: 'forest', group: 0, position: { x: 850, y: -600 } },
    { id: 19, type: 'forest', group: 0, position: { x: -850, y: 600 } },
    { id: 20, type: 'forest', group: 0, position: { x: 850, y: 600 } },
    { id: 21, type: 'stone', group: 0, position: { x: 0, y: -200 } },
    { id: 22, type: 'gold', group: 0, position: { x: 0, y: 200 } },
    { id: 23, type: 'ore', group: 0, position: { x: 200, y: 0 } },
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
  events: [],
}
