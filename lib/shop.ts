import type { Bill, Day, Item, ProductId, Stock, SupplierId } from './types'

/** Marigold Bakery is fictional. Every number the agent uses to decide lives in this file. */
export const shop = { name: 'Marigold Bakery', owner: 'Nora', opens: '2026-06-11' as Day }

export const rules = {
  minMargin: 0.35,
  cashFloor: 200_00,
  depositShare: 0.5,
  spendLimit: 40_00,
  laborPerHour: 20_00,
  /** What an option costs the customer, in cents, when options are ranked. */
  perDayLate: 15_00,
  perPercentSmaller: 1_00,
  priceRiseWeight: 1.5,
}

export const ovenMinutes = 360
export const kitchen = { name: 'Shared kitchen', fee: 95_00, minutes: 240 }

export const products: Record<
  ProductId,
  { one: string; many: string; batch: number; price: number; oven: number; hands: number; keeps: number; recipe: Stock }
> = {
  cupcake: { one: 'cupcake', many: 'cupcakes', batch: 12, price: 3_50, oven: 30, hands: 36, keeps: 1, recipe: { flour: 420, butter: 360, sugar: 480, eggs: 5 } },
  cookie: { one: 'cookie', many: 'cookies', batch: 24, price: 1_75, oven: 24, hands: 24, keeps: 3, recipe: { flour: 500, butter: 300, sugar: 350, eggs: 3 } },
  cake: { one: 'cake', many: 'cakes', batch: 1, price: 72_00, oven: 60, hands: 75, keeps: 2, recipe: { flour: 600, butter: 500, sugar: 700, eggs: 8 } },
}

export const items: Record<Item, { name: string; unit: 'g' | ''; pack: number; price: number }> = {
  flour: { name: 'flour', unit: 'g', pack: 1000, price: 1_80 },
  butter: { name: 'butter', unit: 'g', pack: 500, price: 4_75 },
  sugar: { name: 'sugar', unit: 'g', pack: 1000, price: 1_60 },
  eggs: { name: 'eggs', unit: '', pack: 12, price: 3_84 },
}
export const itemIds = Object.keys(items) as Item[]

export const suppliers: Record<SupplierId, { name: string; markup: number; delivery: number; days: number }> = {
  mill: { name: 'Mill & Co', markup: 1, delivery: 0, days: 1 },
  grocer: { name: 'City Grocer', markup: 1.3, delivery: 12_00, days: 0 },
}

export const opening = {
  cash: 1100_00,
  stock: { flour: 1500, butter: 700, sugar: 5000, eggs: 18 } as Stock,
  oven: {
    '2026-06-11': 330,
    '2026-06-12': 300,
    '2026-06-13': 180,
    '2026-06-14': 240,
    '2026-06-15': 300,
    '2026-06-16': 120,
    '2026-06-17': 90,
    '2026-06-18': 120,
    '2026-06-19': 200,
    '2026-06-20': 150,
  } as Record<Day, number>,
  usualOven: 120,
  bills: [
    { id: 'packaging', name: 'Packaging', amount: 380_00, due: '2026-06-13', movable: '2026-06-20' },
    { id: 'rent', name: 'Rent', amount: 900_00, due: '2026-06-15' },
  ] as Bill[],
  owed: [{ id: 'cafe', name: 'Corner Café', amount: 780_00, due: '2026-06-12' }] as Bill[],
}
export const cafeLate: Day = '2026-06-18'
