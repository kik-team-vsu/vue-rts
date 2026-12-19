import { OBJECT_TYPES } from './config'
import type { ResourceType, StaticObject } from './types'

export const MARKET_FEE = 0.2

export const RESOURCE_VALUE: Record<ResourceType, number> = {
  wood: 1,
  stone: 1.5,
  ore: 2,
  gold: 5,
}

export const MARKET_RESOURCES = Object.keys(RESOURCE_VALUE) as ResourceType[]

export const MARKET_LOTS = [10, 25, 50]

export interface ExchangeQuote {
  give: number
  receive: number
  fee: number
}

export const isResourceType = (value: unknown): value is ResourceType =>
  typeof value === 'string' && Object.hasOwn(RESOURCE_VALUE, value)

export const exchangeQuote = (from: ResourceType, to: ResourceType, amount: number): ExchangeQuote => {
  if (from === to || !Number.isInteger(amount) || amount <= 0) {
    return { give: amount, receive: 0, fee: 0 }
  }
  const gross = amount * RESOURCE_VALUE[from] / RESOURCE_VALUE[to]
  const receive = Math.floor(gross * (1 - MARKET_FEE) + 1e-9)
  return { give: amount, receive, fee: Math.round((gross - receive) * 100) / 100 }
}

export const isMarket = (object: StaticObject | null | undefined): boolean =>
  !!object && !!OBJECT_TYPES[object.type]?.market
