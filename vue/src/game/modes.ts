import type { GameObject, ResourceType } from './types'

export type GameMode = 'destroy' | 'demolish' | 'economy'

interface ModeInfo {
  id: GameMode
  name: string
  hint: string
  drawText: string
}

export const GAME_MODES: ModeInfo[] = [
  {
    id: 'destroy',
    name: 'Уничтожение',
    hint: 'Нужно уничтожить всех вражеских персонажей',
    drawText: 'Ничья: не осталось ни одного персонажа',
  },
  {
    id: 'demolish',
    name: 'Разрушение',
    hint: 'Нужно уничтожить всех персонажей и все здания врага',
    drawText: 'Ничья: на карте никого не осталось',
  },
  {
    id: 'economy',
    name: 'Экономика',
    hint: 'Нужно первым набрать столько ресурса, сколько указано в цели',
    drawText: 'Ничья',
  },
]

export const DEFAULT_MODE: GameMode = 'destroy'

export interface EconomyGoal {
  resource: ResourceType
  amount: number
}

export const DEFAULT_GOAL: EconomyGoal = { resource: 'gold', amount: 50 }

export const RESOURCE_NAMES: Record<ResourceType, string> = {
  wood: 'Древесина',
  stone: 'Камень',
  ore: 'Руда',
  gold: 'Золото',
}

type GroupResources = Record<number, Record<ResourceType, number>>

export const getEconomyWinner = (goal: EconomyGoal, resources: GroupResources): number | null => {
  let winner: number | null = null
  let best = goal.amount - 1
  for (const group of Object.keys(resources).map(Number).sort((a, b) => a - b)) {
    const value = resources[group][goal.resource]
    if (value > best) {
      winner = group
      best = value
    }
  }
  return winner
}

export const getModeInfo = (mode: GameMode): ModeInfo =>
  GAME_MODES.find((m) => m.id === mode) ?? GAME_MODES[0]

export const aliveGroups = (items: readonly GameObject[]): number[] =>
  [...new Set(items.map((item) => item.group).filter((group) => group > 0))]

export const getAliveGroupsByMode = (mode: GameMode, units: GameObject[], objects: GameObject[]): number[] =>
  aliveGroups(mode === 'destroy' ? units : [...units, ...objects])
