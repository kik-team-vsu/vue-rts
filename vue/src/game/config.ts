import type { BuildingType, Command, ObjectType, ResourceType, UnitType } from './types'

export const MAP = { width: 3000, height: 3000, cell: 50 }

export const CAMERA = { speedPxPerSecond: 500, edgePx: 80 }

const cells = (count: number) => count * MAP.cell

export const OBJECT_TYPES: Record<string, ObjectType | BuildingType> = {
  castle: { name: 'Замок', width: cells(4), height: cells(4), color: '#6b7280', wallHeight: 110, roofHeight: 18, roofType: 'battlements', size: 4, maxHp: 500, spawns: ['worker', 'warrior', 'archer'], maxPerGroup: 2, buildSeconds: 12, vision: 450, cost: { wood: 100, stone: 100, ore: 40, gold: 20 } },
  dock: { name: 'Пристань', width: cells(2), height: cells(2), color: '#a8a29e', wallHeight: 30, roofHeight: 25, roofColor: '#0369a1', size: 2, maxHp: 150, spawns: ['boat'], maxPerGroup: 2, buildSeconds: 6, vision: 350, cost: { wood: 60, stone: 20 } },
  bridge: { name: 'Мост', width: cells(7), height: cells(2), color: '#92400e', passable: true },
  forest: { name: 'Лес', width: cells(2), height: cells(2), color: '#7c4a1e', groundColor: '#5d4037', branchColor: '#16a34a', resource: 'wood', resourceAmount: 150, shape: 'grove' },
  stone: { name: 'Камень', width: cells(1.5), height: cells(1.5), color: '#9ca3af', resource: 'stone', resourceAmount: 100, shape: 'rocks' },
  ore: { name: 'Руда', width: cells(1.5), height: cells(1.5), color: '#64748b', resource: 'ore', resourceAmount: 80, shape: 'rocks' },
  gold: { name: 'Золото', width: cells(1.5), height: cells(1.5), color: '#a8a29e', resource: 'gold', resourceAmount: 60, shape: 'rocks' },
  warehouse: { name: 'Склад', width: cells(2), height: cells(2), color: '#713f12', wallHeight: 55, roofHeight: 30, roofColor: '#57534e', size: 2, maxHp: 250, maxPerGroup: 2, buildSeconds: 8, storage: true, vision: 300, cost: { wood: 40, stone: 20 } },
  market: { name: 'Рынок', width: cells(2), height: cells(2), color: '#b45309', wallHeight: 35, roofHeight: 35, roofColor: '#facc15', size: 2, maxHp: 220, maxPerGroup: 2, buildSeconds: 7, market: true, vision: 300, cost: { wood: 60, stone: 30 } },
}

export const UNIT_TYPES: Record<string, UnitType> = {
  worker: { name: 'Рабочий', width: 24, height: 40, color: '#0000ff', speedPxPerSecond: 80, maxHp: 50, strength: 5, attackSpeed: 1, attackRange: 50, combatType: 'melee', buildSeconds: 3, maxPerGroup: 5, terrain: 'land', weapon: 'axe', carryCapacity: 10, vision: 250, cost: { wood: 30 } },
  warrior: { name: 'Воин', width: 32, height: 52, color: '#ff0000', speedPxPerSecond: 150, maxHp: 100, strength: 15, attackSpeed: 1.5, attackRange: 50, combatType: 'melee', buildSeconds: 6, maxPerGroup: 5, terrain: 'land', weapon: 'axe', vision: 250, cost: { wood: 30, ore: 15 } },
  archer: { name: 'Лучник', width: 28, height: 48, color: '#15803d', speedPxPerSecond: 135, maxHp: 65, strength: 10, attackSpeed: 1.2, attackRange: 250, combatType: 'ranged', buildSeconds: 5, maxPerGroup: 5, terrain: 'land', weapon: 'bow', vision: 350, cost: { wood: 35, ore: 10 } },
  boat: { name: 'Лодка', width: 84, height: 46, color: '#c2853b', speedPxPerSecond: 150, maxHp: 80, strength: 15, attackSpeed: 1, buildSeconds: 6, maxPerGroup: 3, terrain: 'water', shape: 'boat', vision: 300, cost: { wood: 40 } },
}

export const START_RESOURCES: Record<ResourceType, number> = { wood: 30, stone: 20, ore: 15, gold: 0 }

export const GROUP_PALETTE = ['#2563eb', '#dc2626', '#9333ea']

export const groupColor = (group: number) => (group <= 0 ? '#000' : GROUP_PALETTE[(group - 1) % GROUP_PALETTE.length])

export const PLAYER_GROUP = 1

export const COMMANDS: Record<string, Command> = {
  destroy: { id: 'destroy', label: 'Самоуничтожение', action: 'world/destroySelectedUnits' },
}
