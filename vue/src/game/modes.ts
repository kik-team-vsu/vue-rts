import type { GameObject } from '@/game/types'

// Режимы игры: по ним решаем, когда игра закончилась и кто победил.
// Режим экономики будет позже, когда у групп появятся ресурсы
export type GameMode = 'destroy' | 'demolish'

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
]

export const DEFAULT_MODE: GameMode = 'destroy'

export const getModeInfo = (mode: GameMode): ModeInfo =>
  GAME_MODES.find((m) => m.id === mode) ?? GAME_MODES[0]

// Группы, которые ещё в игре (группа 0 - нейтральные, её не считаем).
// destroy: группа жива, пока есть хотя бы один персонаж.
// demolish: группа жива, пока есть персонаж или здание.
export const getAliveGroupsByMode = (mode: GameMode, units: GameObject[], objects: GameObject[]): number[] => {
  const items = mode === 'destroy' ? units : [...units, ...objects]
  return [...new Set(items.map((o) => o.group).filter((group) => group > 0))]
}
