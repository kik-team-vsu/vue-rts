import { UNIT_TYPES } from './config'
import type { Unit } from './types'

export const getNationStrengths = (units: readonly Unit[]): Record<number, number> => {
  const strengths: Record<number, number> = {}
  for (const unit of units) {
    if (unit.group > 0 && unit.hp > 0) {
      const type = UNIT_TYPES[unit.type]
      strengths[unit.group] = (strengths[unit.group] ?? 0) + type.strength * type.attackSpeed
    }
  }
  return strengths
}

export const allianceDecision = (sender: number, recipient: number, enemyStrengths: number[]) => {
  if (recipient > sender) {
    return 'stronger'
  }
  return enemyStrengths.some((strength) => strength > recipient) ? 'accepted' : 'no-threat'
}
