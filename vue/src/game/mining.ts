import { OBJECT_TYPES, UNIT_TYPES } from './config'
import type { GameObject, ResourceCost, ResourceType, StaticObject, Unit } from './types'

export const MINING_SECONDS_PER_UNIT = 1
export const MINING_RANGE = 25

export type ResourceStock = Record<ResourceType, number>

export const emptyStock = (): ResourceStock => ({ wood: 0, stone: 0, ore: 0, gold: 0 })

export const canAfford = (stock: ResourceStock | undefined, cost: ResourceCost): boolean =>
  !!stock && (Object.keys(cost) as ResourceType[]).every((resource) => stock[resource] >= (cost[resource] ?? 0))

export const spend = (stock: ResourceStock, cost: ResourceCost): void => {
  for (const resource of Object.keys(cost) as ResourceType[]) {
    stock[resource] -= cost[resource] ?? 0
  }
}

export const resourceOf = (object: GameObject | null | undefined): ResourceType | undefined =>
  object ? OBJECT_TYPES[object.type]?.resource : undefined

export const isDeposit = (object: GameObject | null | undefined): boolean => !!resourceOf(object)

export const carryCapacity = (unit: Unit): number => UNIT_TYPES[unit.type]?.carryCapacity ?? 0

export const canMine = (unit: Unit): boolean => carryCapacity(unit) > 0

export const nearestWarehouse = (
  objects: readonly StaticObject[], unit: Unit, isBuilt: (object: StaticObject) => boolean,
): StaticObject | null => {
  let warehouse: StaticObject | null = null
  let bestDistance = Infinity
  for (const object of objects) {
    if (OBJECT_TYPES[object.type]?.storage && object.group === unit.group && isBuilt(object)) {
      const distance = Math.hypot(object.position.x - unit.position.x, object.position.y - unit.position.y)
      if (distance < bestDistance) {
        warehouse = object
        bestDistance = distance
      }
    }
  }
  return warehouse
}

export const mine = (unit: Unit, deposit: StaticObject, secondsPassed: number): void => {
  const progress = (unit.miningProgress ?? 0) + secondsPassed / MINING_SECONDS_PER_UNIT
  const taken = Math.max(0, Math.min(
    Math.floor(progress),
    carryCapacity(unit) - (unit.cargo ?? 0),
    deposit.amount ?? 0,
  ))
  unit.miningProgress = progress - taken
  unit.cargo = (unit.cargo ?? 0) + taken
  const resource = resourceOf(deposit)
  if (taken > 0 && resource) {
    unit.cargoType = resource
  }
  deposit.amount = (deposit.amount ?? 0) - taken
}
