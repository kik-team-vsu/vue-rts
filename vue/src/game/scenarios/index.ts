import { computed } from 'vue'
import { BASE } from './base'
import { BATTLE } from './battle'
import { DUEL } from './duel'
import { THREE_SIDES } from '@/game/scenarios/three-sides'
import { customScenarios } from './custom'
import type { Scenario } from '@/game/types'

// встроенные сценарии
export const SCENARIOS: Scenario[] = [BASE, DUEL, BATTLE, THREE_SIDES]

// все сценарии: встроенные + созданные в редакторе
export const allScenarios = computed<Scenario[]>(() => [...SCENARIOS, ...customScenarios.value])

export const findScenarioById = (id: string): Scenario | undefined =>
    allScenarios.value.find((s) => s.id === id)