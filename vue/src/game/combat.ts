// Общая логика для поддержки атаки юнитов друг друга и зданий

import { MAP, OBJECT_TYPES, UNIT_TYPES } from './config'
import { areEnemyNations } from './nations'
import type { StaticObject, Unit } from './types'

export const ATTACK_RANGE = 50 // минимальная дальность атаки между центрами юнитов
export const CLICK_RADIUS = 20 // радиус поиска юнита под правым кликом
// с какого расстояния юнит без приказов замечает врага и атакует его сам
export const AUTO_ATTACK_RANGE = 2 * MAP.cell

// Индивидуальная дальность атаки юнита
export const unitAttackRange = (unit: Unit): number =>
    UNIT_TYPES[unit.type]?.attackRange ?? ATTACK_RANGE

// Является ли юнит бойцом дальнего боя
export const isRangedUnit = (unit: Unit): boolean =>
    UNIT_TYPES[unit.type]?.combatType === 'ranged' || unitAttackRange(unit) > ATTACK_RANGE

// Дальность атаки пары юнитов
export const attackRange = (unit: Unit, target: Unit): number => {
  const range = unitAttackRange(unit)
  const contact = (UNIT_TYPES[unit.type].width + UNIT_TYPES[target.type].width) / 2
  return contact <= range ? range : contact + range
}

// Автоматическая аттака
export const canAutoAttack = (unit: Unit): boolean => unit.group > 0 && (UNIT_TYPES[unit.type]?.strength ?? 0) > 0

// Ближайший враг юнита в пределах обзора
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

// Здание можно атаковать: это статический объект с hp (у деревьев и мостов hp нет)
export const isAttackableBuilding = (object: StaticObject): boolean =>
  Object.hasOwn(OBJECT_TYPES, object.type) && object.hp !== undefined

// Расстояние от центра юнита до стен здания
export const distanceToBuilding = (unit: Unit, building: StaticObject): number => {
  const type = OBJECT_TYPES[building.type]
  const dx = Math.max(Math.abs(unit.position.x - building.position.x) - type.width / 2, 0)
  const dy = Math.max(Math.abs(unit.position.y - building.position.y) - type.height / 2, 0)
  return Math.hypot(dx, dy)
}
