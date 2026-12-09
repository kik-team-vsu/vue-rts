// Общая логика для работы с ресурсами

import { OBJECT_TYPES, UNIT_TYPES } from './config'
import type { GameObject, ResourceCost, ResourceType, StaticObject, Unit } from './types'

// сколько секунд добывается одна единица ресурса
export const MINING_SECONDS_PER_UNIT = 1
// на каком расстоянии от стен месторождения или склада рабочий работает
export const MINING_RANGE = 25

// Запас ресурсов группы: сколько единиц каждого ресурса рабочие сдали на склад
export type ResourceStock = Record<ResourceType, number>

export const emptyStock = (): ResourceStock => ({ wood: 0, stone: 0, ore: 0, gold: 0 })

// Хватает ли ресурсов у группы
export const canAfford = (stock: ResourceStock | undefined, cost: ResourceCost): boolean =>
  !!stock && (Object.keys(cost) as ResourceType[]).every((resource) => stock[resource] >= (cost[resource] ?? 0))

// Списать цену из запаса
export const spend = (stock: ResourceStock, cost: ResourceCost): void => {
  for (const resource of Object.keys(cost) as ResourceType[]) {
    stock[resource] -= cost[resource] ?? 0
  }
}

// Ресурс, который добывают из объекта; undefined - это не месторождение
export const resourceOf = (object: GameObject | null | undefined): ResourceType | undefined =>
  object ? OBJECT_TYPES[object.type]?.resource : undefined

// Месторождение - объект с ресурсом: лес, камни, руда, золото, дерево
export const isDeposit = (object: GameObject | null | undefined): boolean => !!resourceOf(object)

// Грузоподъёмность юнита: сколько единиц ресурса он несёт; 0 - юнит не добывает
export const carryCapacity = (unit: Unit): number => UNIT_TYPES[unit.type]?.carryCapacity ?? 0

export const canMine = (unit: Unit): boolean => carryCapacity(unit) > 0

// Ближайший к юниту склад его группы. Груз принимает только достроенный склад -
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

// Шаг добычи: за MINING_SECONDS_PER_UNIT рабочий вынимает из месторождения одну единицу ресурса.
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
