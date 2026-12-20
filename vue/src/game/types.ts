export interface Point {
  x: number
  y: number
}

export interface Nation {
  id: number
  name: string
  color: string
}

export type TerrainType = 'land' | 'water'

export type ResourceType = 'wood' | 'stone' | 'ore' | 'gold'

export type ResourceCost = Partial<Record<ResourceType, number>>

export type TerrainZoneType = 'water'

export interface TerrainZone {
  type: TerrainZoneType
  col: number
  row: number
  cols: number
  rows: number
}

export interface ObjectType {
  name: string
  width: number
  height: number
  color: string
  wallHeight?: number
  roofHeight?: number
  roofColor?: string
  roofType?: 'pyramid' | 'battlements'
  branchColor?: string
  groundColor?: string
  passable?: boolean
  resource?: ResourceType
  resourceAmount?: number
  shape?: 'grove' | 'rocks'
  storage?: boolean
  market?: boolean
  vision?: number
}

export interface BuildingType extends ObjectType {
  size: number
  maxHp: number
  spawns?: string[]
  maxPerGroup: number
  buildSeconds: number
  cost: ResourceCost
}

export interface UnitType extends Omit<ObjectType, 'shape'> {
  speedPxPerSecond: number
  maxHp: number
  strength: number
  attackSpeed: number
  attackRange?: number
  combatType?: 'melee' | 'ranged'
  buildSeconds: number
  maxPerGroup: number
  terrain?: TerrainType | 'both'
  shape?: 'human' | 'boat'
  weapon?: 'axe' | 'bow'
  carryCapacity?: number
  cost: ResourceCost
}

export interface ProductionJob {
  buildingId: number
  unitType: string
  elapsed: number
  duration: number
}

export interface GameObject {
  id: number
  type: string
  position: Point
  group: number
}

export interface StaticObject extends GameObject {
  hp?: number
  amount?: number
  length?: number
  vertical?: boolean
}

export interface DisplayObject extends StaticObject {
  fogged?: boolean
  constructing?: boolean
}

export interface Unit extends GameObject {
  hp: number
  target: Point | null
  path?: Point[] | null
  blockedFor?: number
  targetId?: number | null
  isAttacking?: boolean
  facing?: number
  isMining?: boolean
  miningProgress?: number
  cargo?: number
  cargoType?: ResourceType | null
}

export interface GameEvent {
  id: number
  type: 'move' | 'attack' | 'mining'
  actorId: number
  target: Point | null
  targetId: number | null
  status: 'active' | 'waiting'
  started: boolean
  nextId: number | null
}

export interface Scenario {
  id: string
  name: string
  size?: number
  nations?: Nation[]
  objects: StaticObject[]
  units: Unit[]
  terrain: TerrainZone[]
  resources?: Record<number, ResourceCost>
}

export interface Command {
  id: string
  label: string
  action: string
  payload?: string
}
