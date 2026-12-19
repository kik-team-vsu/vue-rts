import { MAP, OBJECT_TYPES, UNIT_TYPES } from './config'
import { areEnemyNations } from './nations'
import type { StaticObject, Unit } from './types'

export const ATTACK_RANGE = 50
export const CLICK_RADIUS = 20
export const AUTO_ATTACK_RANGE = 2 * MAP.cell

export const unitAttackRange = (unit: Unit): number =>
    UNIT_TYPES[unit.type]?.attackRange ?? ATTACK_RANGE

export const isRangedUnit = (unit: Unit): boolean =>
    UNIT_TYPES[unit.type]?.combatType === 'ranged' || unitAttackRange(unit) > ATTACK_RANGE

export const attackRange = (unit: Unit, target: Unit): number => {
  const range = unitAttackRange(unit)
  const contact = (UNIT_TYPES[unit.type].width + UNIT_TYPES[target.type].width) / 2
  return contact <= range ? range : contact + range
}

export const canAutoAttack = (unit: Unit): boolean => unit.group > 0 && (UNIT_TYPES[unit.type]?.strength ?? 0) > 0

export const nearestEnemy = (
  unit: Unit, units: readonly Unit[], areEnemies = areEnemyNations,
): Unit | null => {
  let enemy: Unit | null = null
  let bestDistance = 0
  const detectRange = Math.max(AUTO_ATTACK_RANGE, unitAttackRange(unit))
  for (const other of units) {
    if (areEnemies(unit.group, other.group)) {
      const distance = Math.hypot(other.position.x - unit.position.x, other.position.y - unit.position.y)
      if (distance <= detectRange && (!enemy || distance < bestDistance)) {
        enemy = other
        bestDistance = distance
      }
    }
  }
  return enemy
}

export const isAttackableBuilding = (object: StaticObject): boolean =>
  Object.hasOwn(OBJECT_TYPES, object.type) && object.hp !== undefined

export const distanceToBuilding = (unit: Unit, building: StaticObject): number => {
  const type = OBJECT_TYPES[building.type]
  const dx = Math.max(Math.abs(unit.position.x - building.position.x) - type.width / 2, 0)
  const dy = Math.max(Math.abs(unit.position.y - building.position.y) - type.height / 2, 0)
  return Math.hypot(dx, dy)
}
