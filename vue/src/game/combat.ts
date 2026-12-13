// Общая логика для поддержки атаки юнитов друг друга и зданий

import { MAP, OBJECT_TYPES, UNIT_TYPES } from './config'
import { areEnemyNations } from './nations'
import type { StaticObject, Unit } from './types'

export const ATTACK_RANGE = 50 // минимальная дальность атаки между центрами юнитов
export const CLICK_RADIUS = 20 // радиус поиска юнита под правым кликом
// с какого расстояния юнит без приказов замечает врага и атакует его сам
export const AUTO_ATTACK_RANGE = 2 * MAP.cell

// Дальность атаки пары юнитов
export const attackRange = (unit: Unit, target: Unit): number => {
  const contact = (UNIT_TYPES[unit.type].width + UNIT_TYPES[target.type].width) / 2
  return contact <= ATTACK_RANGE ? ATTACK_RANGE : contact + ATTACK_RANGE
}

// Автоматическая аттака
export const canAutoAttack = (unit: Unit): boolean => unit.group > 0 && (UNIT_TYPES[unit.type]?.strength ?? 0) > 0

// Ближайший враг юнита в пределах обзора
export const nearestEnemy = (
  unit: Unit, units: readonly Unit[], areEnemies = areEnemyNations,
): Unit | null => {
  let enemy: Unit | null = null
  let bestDistance = 0
  for (const other of units) {
    if (areEnemies(unit.group, other.group)) {
      const distance = Math.hypot(other.position.x - unit.position.x, other.position.y - unit.position.y)
      if (distance <= AUTO_ATTACK_RANGE && (!enemy || distance < bestDistance)) {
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
