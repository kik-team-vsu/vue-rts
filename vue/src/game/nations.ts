import { groupColor } from './config'
import type { Nation, Scenario } from './types'

export const isNationId = (id: number): boolean => Number.isSafeInteger(id) && id > 0

// Описания наций дополняются группами из старых сценариев
export const getScenarioNations = (scenario: Scenario): Nation[] => {
  const definitions = scenario.nations ?? []
  const ids = new Set([
    ...definitions.map((nation) => nation.id),
    ...scenario.objects.map((object) => object.group),
    ...scenario.units.map((unit) => unit.group),
  ].filter(isNationId))

  return [...ids].sort((a, b) => a - b).map((id) => {
    const definition = definitions.find((nation) => nation.id === id)
    return {
      id,
      name: definition?.name.trim() || `Нация ${id}`,
      color: definition?.color || groupColor(id),
    }
  })
}

// Нейтральная группа 0 не участвует в войнах; разные нации изначально враждебны
export const areEnemyNations = (first: number, second: number): boolean =>
  isNationId(first) && isNationId(second) && first !== second
