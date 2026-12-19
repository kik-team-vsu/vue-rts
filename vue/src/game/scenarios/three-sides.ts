import { makeBuilding, makeUnit } from './helpers'
import type { Scenario } from '@/game/types'

export const THREE_SIDES: Scenario = {
    id: 'three-sides',
    name: 'Три стороны',
    objects: [
        makeBuilding(1, 'castle', 1, -400, 0),
        makeBuilding(2, 'castle', 2, 400, 0),
        makeBuilding(3, 'castle', 3, 0, -400),
        { id: 4, type: 'forest', group: 0, position: { x: 0, y: 0 } },
    ],
    units: [
        makeUnit(5, 'warrior', 1, -250, 0),
        makeUnit(6, 'worker', 1, -250, 60),
        makeUnit(7, 'warrior', 2, 250, 0),
        makeUnit(8, 'worker', 2, 250, 60),
        makeUnit(9, 'warrior', 3, 0, -250),
        makeUnit(10, 'worker', 3, 60, -250),
    ],
    terrain: [],
    events: [],
}