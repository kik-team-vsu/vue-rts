import type { GameObject, ResourceType } from '@/game/types'

// Режимы игры: по ним решаем, когда игра закончилась и кто победил
export type GameMode = 'destroy' | 'demolish' | 'economy'

export interface ModeInfo {
  id: GameMode
  name: string
  hint: string // правило режима, показываем в меню
  drawText: string // текст, если не осталось ни одной группы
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

// Цель режима экономики: какой ресурс и сколько единиц нужно набрать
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

// Запас ресурсов по номерам групп (стор world)
type GroupResources = Record<number, Record<ResourceType, number>>

// Победитель режима экономики: группа, у которой запас цели достиг нужного значения.
// Если таких несколько, берём ту, у кого запас больше. Нет таких - null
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

// Группы, которые ещё в игре (группа 0 - нейтральные, её не считаем).
// destroy: группа жива, пока есть хотя бы один персонаж.
// demolish и economy: группа жива, пока есть персонаж или здание.
export const getAliveGroupsByMode = (mode: GameMode, units: GameObject[], objects: GameObject[]): number[] => {
  const items = mode === 'destroy' ? units : [...units, ...objects]
  return [...new Set(items.map((o) => o.group).filter((group) => group > 0))]
}
