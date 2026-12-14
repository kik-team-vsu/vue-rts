// Рынок: обмен ресурсов группы одних на другие с комиссией

import { OBJECT_TYPES } from './config'
import type { ResourceType, StaticObject } from './types'

// Доля, которую рынок забирает себе с каждой сделки
export const MARKET_FEE = 0.2

// Ценность единицы ресурса: чем реже ресурс, тем он дороже
export const RESOURCE_VALUE: Record<ResourceType, number> = {
  wood: 1,
  stone: 1.5,
  ore: 2,
  gold: 5,
}

export const MARKET_RESOURCES = Object.keys(RESOURCE_VALUE) as ResourceType[]

// Размеры партий, которые можно отдать за одну сделку
export const MARKET_LOTS = [10, 25, 50]

export interface ExchangeQuote {
  give: number // сколько ресурса отдаём
  receive: number // сколько получим после комиссии (целое, округление вниз)
  fee: number // сколько получаемого ресурса забрала комиссия (с учётом округления)
}

export const isResourceType = (value: unknown): value is ResourceType =>
  typeof value === 'string' && Object.hasOwn(RESOURCE_VALUE, value)

// Сделка: amount единиц from меняем на to по курсу ценностей, минус комиссия.
// Тот же ресурс или пустая партия - сделки нет (receive = 0)
export const exchangeQuote = (from: ResourceType, to: ResourceType, amount: number): ExchangeQuote => {
  if (from === to || !Number.isInteger(amount) || amount <= 0) {
    return { give: amount, receive: 0, fee: 0 }
  }
  const gross = amount * RESOURCE_VALUE[from] / RESOURCE_VALUE[to]
  // небольшой допуск, чтобы 7.9999999 из-за дробей не округлилось до 7
  const receive = Math.floor(gross * (1 - MARKET_FEE) + 1e-9)
  return { give: amount, receive, fee: Math.round((gross - receive) * 100) / 100 }
}

// Рынок - объект с флагом market в OBJECT_TYPES
export const isMarket = (object: StaticObject | null | undefined): boolean =>
  !!object && !!OBJECT_TYPES[object.type]?.market
