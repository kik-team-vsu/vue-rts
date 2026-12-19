export interface Point {
  x: number
  y: number
}

export interface Nation {
  id: number
  name: string
  color: string
}

export type TerrainType = 'land' | 'water' | 'mountain'

export type ResourceType = 'wood' | 'stone' | 'ore' | 'gold'

export type ResourceCost = Partial<Record<ResourceType, number>>

export type TerrainZoneType = 'lake' | 'river' | 'mountain'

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
  image?: string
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

export type CombatType = 'melee' | 'ranged'

export interface UnitType extends Omit<ObjectType, 'shape'> {
  speedPxPerSecond: number
  maxHp: number
  strength: number
  attackSpeed: number
  attackRange?: number
  combatType?: CombatType
  buildSeconds: number
  maxPerGroup: number
  terrain?: TerrainType | 'both'
  shape?: 'human' | 'boat' | 'warship'
  weapon?: 'axe' | 'hammer' | 'bow'
  footprint?: number
  carryCapacity?: number
  cost: ResourceCost
}

export interface ProductionJob {
  buildingId: number
  unitType: string
  elapsed: number
  duration: number
}

export interface ConstructionJob {
  objectId: number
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
  type: string
  hp?: number
  amount?: number
}

export interface DisplayObject extends StaticObject {
  fogged?: boolean
  constructing?: boolean
}

export interface Unit extends GameObject {
  type: string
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

export type GameEventType = 'move' | 'attack' | 'mining'

export type GameEventStatus = 'active' | 'waiting'

export interface GameEvent {
  id: number
  type: GameEventType
  actorId: number
  target: Point | null
  targetId: number | null
  status: GameEventStatus
  started: boolean
  nextId: number | null
}

export interface ScenarioEvent {
  at: number
  unitId: number
  target: Point
}

export interface Scenario {
  id: string
  name: string
  size?: number
  nations?: Nation[]
  objects: StaticObject[]
  units: Unit[]
  terrain: TerrainZone[]
  events: ScenarioEvent[]
  resources?: Record<number, ResourceCost>
}

export interface Command {
  id: string
  label: string
  action: string
  payload?: string
}
