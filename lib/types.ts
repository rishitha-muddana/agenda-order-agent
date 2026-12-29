/** Money is whole cents, ingredients are whole grams (eggs are counted), days are YYYY-MM-DD. */
export type Day = string
export type Item = 'flour' | 'butter' | 'sugar' | 'eggs'
export type Stock = Record<Item, number>
export type ProductId = 'cupcake' | 'cookie' | 'cake'
export type SupplierId = 'mill' | 'grocer'
export type OptionKey = 'asked' | 'kitchen' | 'priced' | 'later' | 'smaller'

export type Request = { product: ProductId; qty: number; due: Day }
export type Draft = Partial<Request>
/** What one message says. `also` is a second product that was in the same message. */
export type Reading = Draft & { also?: ProductId }

export type Purchase = {
  id: string
  supplier: SupplierId
  items: Partial<Stock>
  cost: number
  arrives: Day
}

export type Option = {
  key: OptionKey
  qty: number
  due: Day
  bakeDay: Day
  price: number
  oven: number
  needs: Stock
  kitchen: number
  buy: Purchase | null
  cost: { ingredients: number; labor: number; extras: number }
  profit: number
  margin: number
  /** Lowest projected bank balance over the next ten days if this goes ahead. */
  low: number
  /** Cash that leaves the bank to make this order possible. */
  spend: number
  passes: boolean
  problem: string | null
  score: number
}

export type Check = { id: 'message' | 'oven' | 'stock' | 'margin' | 'cash'; ok: boolean; title: string; detail: string }

type Body =
  | { type: 'message.received'; customer: string; message: string; text: string }
  | { type: 'order.understood'; order: string; customer: string; message: string; request: Request; by: 'rules' | 'model' }
  | { type: 'question.asked'; customer: string; message: string; draft: Draft; text: string }
  | { type: 'handed.over'; customer: string; message: string; text: string }
  | { type: 'decision.made'; order: string; options: Option[]; pick: number | null; checks: Check[]; summary: string }
  | { type: 'owner.approved'; order: string }
  | { type: 'owner.chose'; order: string; option: number }
  | { type: 'owner.declined'; order: string; text: string }
  | { type: 'quote.sent'; order: string; option: number; text: string }
  | { type: 'quote.pushback'; order: string; text: string }
  | { type: 'quote.closed'; order: string; text: string }
  | { type: 'deposit.paid'; order: string; amount: number }
  | { type: 'order.booked'; order: string }
  | { type: 'purchase.placed'; order: string; purchase: Purchase }
  | { type: 'purchase.cancelled'; order: string; purchase: string }
  | { type: 'supplies.arrived'; order: string; purchase: string }
  | { type: 'oven.down'; day: Day }
  | { type: 'fix.found'; order: string; fix: Fix }
  | { type: 'fix.approved'; order: string }
  | { type: 'kitchen.rented'; order: string; cost: number }
  | { type: 'update.sent'; order: string; text: string }
  | { type: 'order.baked'; order: string }
  | { type: 'order.delivered'; order: string; text: string }
  | { type: 'reminder.sent'; order: string; text: string }
  | { type: 'balance.paid'; order: string; amount: number }
  | { type: 'receivable.delayed'; id: string; to: Day }
  | { type: 'cash.warned'; warning: Warning }
  | { type: 'bill.moved'; bill: string; to: Day }
  | { type: 'limit.set'; amount: number }
  | { type: 'day.started'; day: Day }

export type Fix =
  | { kind: 'supplier'; purchase: Purchase; extra: number; needsOk: boolean; text: string }
  | { kind: 'kitchen'; extra: number; needsOk: boolean; text: string }

export type Warning = { low: number; day: Day; bill: string; to: Day; lowAfter: number; text: string }

export type EventBody = Body
export type AgendaEvent = { n: number; at: number } & Body

export type OrderStatus = 'new' | 'decided' | 'quoted' | 'paid' | 'booked' | 'baked' | 'delivered' | 'done' | 'closed'

export type Order = {
  id: string
  customer: string
  message: string
  request: Request
  status: OrderStatus
  options: Option[]
  pick: number | null
  checks: Check[]
  summary: string
  approved: boolean
  offered: number[]
  quoted: number | null
  pushback: boolean
  deposit: number
  purchase: (Purchase & { state: 'ordered' | 'cancelled' | 'arrived' }) | null
  rented: boolean
  /** Unplanned costs paid to keep this order on track. */
  extras: number
  fix: (Fix & { state: 'open' | 'approved' | 'done' }) | null
  told: boolean
  reminded: Day | null
}

export type Bill = { id: string; name: string; amount: number; due: Day; movable?: Day; paid?: boolean }

export type State = {
  day: Day
  cash: number
  limit: number
  stock: Stock
  reserved: Stock
  ovenBooked: Record<Day, number>
  ovenDown: Day[]
  bills: Bill[]
  owed: Bill[]
  orders: Order[]
  drafts: Record<string, Draft>
  unread: { customer: string; message: string; text: string }[]
  warning: (Warning & { state: 'open' | 'done' }) | null
}
