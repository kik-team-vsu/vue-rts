// Основные настройки игры

import type { BuildingType, Command, ObjectType, ResourceType, StaticObject, TerrainZone, Unit, UnitType } from './types'

export const MAP = { width: 3000, height: 3000, cell: 50 }

const WATER_ZONES: TerrainZone[] = [
  { type: 'river', col: 23, row: 0, cols: 5, rows: 40 },
  { type: 'river', col: 23, row: 17, cols: 19, rows: 5 },
  { type: 'lake', col: 42, row: 16, cols: 10, rows: 9 },
  { type: 'lake', col: 21, row: 40, cols: 10, rows: 8 },
]

// Зоны гор
const MOUNTAINS_ZONES: TerrainZone[] = [
  { type: 'mountain', col: 5, row: 5, cols: 10, rows: 10 },
  { type: 'mountain', col: 15, row: 55, cols: 25, rows: 5 },
  { type: 'mountain', col: 55, row: 0, cols: 5, rows: 15 },
]

// зоны местности: озёра и реки - вода, горы - непроходимы, всё вне зон - суша
export const TERRAIN_ZONES: TerrainZone[] = [...WATER_ZONES, ...MOUNTAINS_ZONES]

// edgePx - зона у края экрана, где камера начинает двигаться
export const CAMERA = { speedPxPerSecond: 500, edgePx: 80 }

// размер в пикселях по размеру в клетках
const cells = (count: number) => count * MAP.cell

export const OBJECT_TYPES: Record<string, ObjectType | BuildingType> = {
  house: { name: 'Дом', width: cells(2), height: cells(2), color: '#a16207', wallHeight: 50, roofHeight: 40, roofColor: '#b91c1c', size: 2, maxHp: 200, spawns: ['worker'], maxPerGroup: 3, buildSeconds: 6, vision: 300, cost: { wood: 50, stone: 20 } },
  castle: { name: 'Замок', width: cells(4), height: cells(4), color: '#6b7280', wallHeight: 110, roofHeight: 18, roofType: 'battlements', size: 4, maxHp: 500, spawns: ['worker', 'warrior', 'archer'], maxPerGroup: 1, buildSeconds: 12, vision: 450, cost: { wood: 100, stone: 100, ore: 40, gold: 20 } },
  tower: { name: 'Башня', width: cells(1), height: cells(1), color: '#78716c', wallHeight: 90, roofHeight: 30, roofColor: '#44403c', size: 1, maxHp: 120, maxPerGroup: 3, buildSeconds: 4, vision: 500, cost: { wood: 30, stone: 50 } },
  barracks: { name: 'Казарма', width: cells(3), height: cells(3), color: '#92400e', wallHeight: 45, roofHeight: 30, roofColor: '#166534', size: 3, maxHp: 350, spawns: ['warrior', 'archer'], maxPerGroup: 2, buildSeconds: 9, vision: 350, cost: { wood: 70, stone: 40, ore: 20 } },
  dock: { name: 'Пристань', width: cells(2), height: cells(2), color: '#a8a29e', wallHeight: 30, roofHeight: 25, roofColor: '#0369a1', size: 2, maxHp: 150, spawns: ['boat', 'warship'], maxPerGroup: 2, buildSeconds: 6, vision: 350, cost: { wood: 60, stone: 20 } },
  bridge: { name: 'Мост', width: cells(7), height: cells(2), color: '#92400e', image: 'bridge.svg', passable: true },
  'bridge-vertical': { name: 'Мост', width: cells(2), height: cells(7), color: '#92400e', image: 'bridge-vertical.svg', passable: true },
  tree: { name: 'Дерево', width: 10, height: 10, color: '#7c4a1e', wallHeight: 80, branchColor: '#16a34a', resource: 'wood', resourceAmount: 30 },
  forest: { name: 'Лес', width: cells(2), height: cells(2), color: '#7c4a1e', groundColor: '#5d4037', branchColor: '#16a34a', resource: 'wood', resourceAmount: 150, shape: 'grove' },
  stone: { name: 'Камень', width: cells(1.5), height: cells(1.5), color: '#9ca3af', resource: 'stone', resourceAmount: 100, shape: 'rocks' },
  ore: { name: 'Руда', width: cells(1.5), height: cells(1.5), color: '#64748b', resource: 'ore', resourceAmount: 80, shape: 'rocks' },
  gold: { name: 'Золото', width: cells(1.5), height: cells(1.5), color: '#a8a29e', resource: 'gold', resourceAmount: 60, shape: 'rocks' },
  warehouse: { name: 'Склад', width: cells(2), height: cells(2), color: '#713f12', wallHeight: 55, roofHeight: 30, roofColor: '#57534e', roofType: 'pyramid', size: 2, maxHp: 250, maxPerGroup: 2, buildSeconds: 8, storage: true, vision: 300, cost: { wood: 40, stone: 20 } },
  // рынок: обмен ресурсов группы с комиссией (game/market.ts)
  market: { name: 'Рынок', width: cells(2), height: cells(2), color: '#b45309', wallHeight: 35, roofHeight: 35, roofColor: '#facc15', roofType: 'pyramid', size: 2, maxHp: 220, maxPerGroup: 1, buildSeconds: 7, market: true, vision: 300, cost: { wood: 60, stone: 30 } },
}

// cost - цена создания юнита
export const UNIT_TYPES: Record<string, UnitType> = {
  worker: { name: 'Рабочий', width: 24, height: 40, color: '#0000ff', speedPxPerSecond: 80, maxHp: 50, strength: 5, attackSpeed: 1, attackRange: 50, combatType: 'melee', buildSeconds: 3, maxPerGroup: 6, terrain: 'land', weapon: 'hammer', carryCapacity: 10, vision: 250, cost: { wood: 30 } },
  warrior: { name: 'Воин', width: 32, height: 52, color: '#ff0000', speedPxPerSecond: 150, maxHp: 100, strength: 15, attackSpeed: 1.5, attackRange: 50, combatType: 'melee', buildSeconds: 6, maxPerGroup: 10, terrain: 'land', weapon: 'axe', vision: 250, cost: { wood: 30, ore: 15 } },
  archer: { name: 'Лучник', width: 28, height: 48, color: '#15803d', speedPxPerSecond: 135, maxHp: 65, strength: 10, attackSpeed: 1.2, attackRange: 250, combatType: 'ranged', buildSeconds: 5, maxPerGroup: 10, terrain: 'land', weapon: 'bow', vision: 350, cost: { wood: 35, ore: 10 } },
  boat: { name: 'Лодка', width: 84, height: 46, color: '#c2853b', speedPxPerSecond: 150, maxHp: 80, strength: 0, attackSpeed: 0, buildSeconds: 6, maxPerGroup: 5, terrain: 'water', shape: 'boat', vision: 300, cost: { wood: 40 } },
  warship: { name: 'Военный корабль', width: 132, height: 72, color: '#8b9199', speedPxPerSecond: 110, maxHp: 250, strength: 30, attackSpeed: 1, attackRange: 200, combatType: 'ranged', buildSeconds: 8, maxPerGroup: 3, terrain: 'water', shape: 'warship', vision: 350, cost: { wood: 80, ore: 30 } },
}

// стартовый запас ресурсов каждой группы
export const START_RESOURCES: Record<ResourceType, number> = { wood: 30, stone: 20, ore: 15, gold: 0 }

// цвета групп
export const GROUP_PALETTE = ['#2563eb', '#dc2626', '#9333ea']

// цвет группы; у нейтральных (группа 0) цвета нет, берём чёрный
export const groupColor = (group: number) => {
  if (group <= 0) {
    return '#000'
  }
  return GROUP_PALETTE[(group - 1) % GROUP_PALETTE.length]
}

// группа игрока, остальные группы - враги
export const PLAYER_GROUP = 1

// group: 0 - нейтральные, 1 и 2 - разные группы; hp здания равен maxHp его типа
export const START_OBJECTS: StaticObject[] = [
  { id: 1, type: 'house', group: 1, hp: 200, position: { x: -800, y: 100 } },
  { id: 2, type: 'house', group: 2, hp: 200, position: { x: 350, y: 550 } },
  { id: 3, type: 'tree', group: 0, position: { x: 150, y: -300 } },
  { id: 4, type: 'tree', group: 0, position: { x: -550, y: 250 } },
  { id: 5, type: 'tree', group: 0, position: { x: 550, y: -150 } },
  { id: 6, type: 'castle', group: 1, hp: 500, position: { x: -900, y: -200 } },
  { id: 7, type: 'castle', group: 2, hp: 500, position: { x: 600, y: 300 } },
  { id: 30, type: 'castle', group: 3, hp: 500, position: { x: 250, y: -1100 } },
  { id: 18, type: 'tower', group: 1, hp: 120, position: { x: -500, y: -225 } },
  { id: 19, type: 'barracks', group: 2, hp: 350, position: { x: 325, y: 875 } },
  { id: 20, type: 'barracks', group: 3, hp: 350, position: { x: 625, y: -1125 } },
  { id: 21, type: 'tower', group: 3, hp: 120, position: { x: 875, y: -975 } },
  { id: 22, type: 'house', group: 3, hp: 200, position: { x: 900, y: -1250 } },
  { id: 26, type: 'dock', group: 1, hp: 150, position: { x: -500, y: 700 } },
  { id: 27, type: 'dock', group: 2, hp: 150, position: { x: 850, y: -200 } },
  { id: 28, type: 'bridge', group: 0, position: { x: -225, y: 300 } },
  { id: 29, type: 'bridge-vertical', group: 0, position: { x: 400, y: -545 } },
  { id: 31, type: 'warehouse', group: 1, hp: 250, position: { x: -850, y: 450 } },
  { id: 32, type: 'warehouse', group: 2, hp: 250, position: { x: 600, y: 675 } },
  { id: 33, type: 'warehouse', group: 3, hp: 250, position: { x: 350, y: -850 } },
  { id: 34, type: 'forest', group: 0, position: { x: -1150, y: 300 } },
  { id: 35, type: 'forest', group: 0, position: { x: -1150, y: 400 } },
  { id: 36, type: 'forest', group: 0, position: { x: 750, y: 800 } },
  { id: 37, type: 'forest', group: 0, position: { x: 1000, y: 150 } },
  { id: 38, type: 'forest', group: 0, position: { x: -500, y: -1250 } },
  { id: 39, type: 'forest', group: 0, position: { x: 1000, y: 50 } },
  { id: 40, type: 'forest', group: 0, position: { x: 1000, y: 150 } },
  { id: 41, type: 'forest', group: 0, position: { x: 400, y: -1350 } },
  { id: 42, type: 'stone', group: 0, position: { x: -1050, y: -700 } },
  { id: 43, type: 'stone', group: 0, position: { x: -1150, y: -700 } },
  { id: 44, type: 'stone', group: 0, position: { x: -400, y: 1200 } },
  { id: 45, type: 'stone', group: 0, position: { x: -300, y: 1200 } },
  { id: 46, type: 'ore', group: 0, position: { x: -650, y: -1200 } },
  { id: 47, type: 'ore', group: 0, position: { x: -650, y: -1300 } },
  { id: 48, type: 'ore', group: 0, position: { x: 300, y: 1200 } },
  { id: 49, type: 'ore', group: 0, position: { x: 400, y: 1200 } },
  { id: 50, type: 'gold', group: 0, position: { x: 1200, y: -1100 } },
  { id: 51, type: 'gold', group: 0, position: { x: 1200, y: -1000 } },
]

const START_UNITS: Unit[] = [
  { id: 8, type: 'worker', group: 1, hp: UNIT_TYPES.worker.maxHp, position: { x: -650, y: 0 }, target: null },
  { id: 9, type: 'worker', group: 2, hp: UNIT_TYPES.worker.maxHp, position: { x: 60, y: 40 }, target: null },
  { id: 10, type: 'warrior', group: 1, hp: UNIT_TYPES.warrior.maxHp, position: { x: -600, y: 120 }, target: null },
  { id: 11, type: 'warrior', group: 1, hp: UNIT_TYPES.warrior.maxHp, position: { x: -650, y: -150 }, target: null },
  { id: 12, type: 'warrior', group: 2, hp: UNIT_TYPES.warrior.maxHp, position: { x: 100, y: 100 }, target: null },
  { id: 13, type: 'warrior', group: 2, hp: UNIT_TYPES.warrior.maxHp, position: { x: 200, y: 300 }, target: null },
  { id: 14, type: 'boat', group: 2, hp: UNIT_TYPES.boat.maxHp, position: { x: 700, y: -470 }, target: null },
  { id: 15, type: 'boat', group: 1, hp: UNIT_TYPES.boat.maxHp, position: { x: -350, y: 700 }, target: null },
  { id: 16, type: 'warship', group: 2, hp: UNIT_TYPES.warship.maxHp, position: { x: 900, y: -600 }, target: null },
  { id: 17, type: 'warship', group: 1, hp: UNIT_TYPES.warship.maxHp, position: { x: -200, y: 700 }, target: null },
  { id: 23, type: 'worker', group: 3, hp: UNIT_TYPES.worker.maxHp, position: { x: 500, y: -950 }, target: null },
  { id: 24, type: 'warrior', group: 3, hp: UNIT_TYPES.warrior.maxHp, position: { x: 750, y: -950 }, target: null },
  { id: 25, type: 'warrior', group: 3, hp: UNIT_TYPES.warrior.maxHp, position: { x: 700, y: -1300 }, target: null },
  { id: 52, type: 'archer', group: 1, hp: UNIT_TYPES.archer.maxHp, position: { x: -720, y: 60 }, target: null },
  { id: 53, type: 'archer', group: 2, hp: UNIT_TYPES.archer.maxHp, position: { x: 240, y: 220 }, target: null },
  { id: 54, type: 'archer', group: 3, hp: UNIT_TYPES.archer.maxHp, position: { x: 640, y: -1050 }, target: null },
]
export default START_UNITS

// кнопки панели, action вызывается из стора
export const COMMANDS: Record<string, Command> = {
  destroy: { id: 'destroy', label: 'Самоуничтожение', action: 'world/destroySelectedUnits' },
}
