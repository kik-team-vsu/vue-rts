import { shallowRef } from 'vue'
import type { Scenario } from '@/game/types'

const STORAGE_KEY = 'vue-rts:custom-scenarios'

export const clonePlain = <T>(value: T): T => JSON.parse(JSON.stringify(value))

const loadFromStorage = (): Scenario[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export const customScenarios = shallowRef<Scenario[]>(loadFromStorage())

const persist = (scenarios: Scenario[]) => {
  customScenarios.value = scenarios
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(scenarios))
  } catch (e) {
    console.error('Не удалось сохранить сценарии:', e)
  }
}

export const saveCustomScenario = (scenario: Scenario): Scenario => {
  const copy = clonePlain(scenario)
  const list = [...customScenarios.value]
  const index = list.findIndex((s) => s.id === copy.id)
  list[index >= 0 ? index : list.length] = copy
  persist(list)
  return copy
}

export const deleteCustomScenario = (id: string) => persist(customScenarios.value.filter((s) => s.id !== id))
