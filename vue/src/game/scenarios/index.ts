import { computed } from 'vue'
import { BASE } from './base'
import { BATTLE } from './battle'
import { FOUR_NATIONS } from './four-nations'
import { DUEL } from './duel'
import { THREE_SIDES } from '@/game/scenarios/three-sides'
import { customScenarios } from './custom'
import type { Scenario } from '@/game/types'

export const SCENARIOS: Scenario[] = [BASE, DUEL, BATTLE, THREE_SIDES, FOUR_NATIONS]
export const allScenarios = computed(() => [...SCENARIOS, ...customScenarios.value])
export const findScenarioById = (id: string) => allScenarios.value.find((s) => s.id === id)
