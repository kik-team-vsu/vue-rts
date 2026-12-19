import { shallowRef } from 'vue'
import type { Scenario } from '@/game/types'

const STORAGE_KEY = 'vue-rts:custom-scenarios'

const clonePlain = <T>(value: T): T => JSON.parse(JSON.stringify(value))

const loadFromStorage = (): Scenario[] => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (!raw) {
            return []
        }
        const parsed = JSON.parse(raw)
        return Array.isArray(parsed) ? parsed : []
    } catch {
        return []
    }
}

const persistToStorage = (scenarios: Scenario[]) => {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(scenarios))
    } catch (e) {
        console.error('Не удалось сохранить сценарии:', e)
    }
}

export const customScenarios = shallowRef<Scenario[]>(loadFromStorage())

export const saveCustomScenario = (scenario: Scenario): Scenario => {
    const copy = clonePlain(scenario)
    const list = [...customScenarios.value]
    const index = list.findIndex((s) => s.id === copy.id)
    if (index >= 0) {
        list[index] = copy
    } else {
        list.push(copy)
    }
    customScenarios.value = list
    persistToStorage(list)
    return copy
}

export const deleteCustomScenario = (id: string) => {
    const list = customScenarios.value.filter((s) => s.id !== id)
    customScenarios.value = list
    persistToStorage(list)
}