import { addDays } from './format'
import { itemIds, opening, ovenMinutes, rules, shop } from './shop'
import type { AgendaEvent, Day, Option, Order, State, Stock } from './types'

const empty = (): Stock => ({ flour: 0, butter: 0, sugar: 0, eggs: 0 })

export const initial = (): State => ({
  day: shop.opens,
  cash: opening.cash,
  limit: rules.spendLimit,
  stock: { ...opening.stock },
  reserved: empty(),
  ovenBooked: { ...opening.oven },
  ovenDown: [],
  bills: opening.bills.map((b) => ({ ...b })),
  owed: opening.owed.map((b) => ({ ...b })),
  orders: [],
  drafts: {},
  unread: [],
  warning: null,
})

export const quoted = (o: Order): Option | null => (o.quoted == null ? null : o.options[o.quoted])
export const deposit = (o: Option) => Math.round(o.price * rules.depositShare)
export const balance = (o: Option) => o.price - deposit(o)
export const ovenLeft = (s: State, d: Day) =>
  s.ovenDown.includes(d) ? 0 : ovenMinutes - (s.ovenBooked[d] ?? opening.usualOven)
const live = (o: Order) => ['paid', 'booked', 'baked', 'delivered'].includes(o.status)

/** What is on the shelf by a given morning, after everything already promised. Below zero means something is missing. */
export function freeStock(s: State, by: Day): Stock {
  const free = empty()
  for (const i of itemIds) free[i] = s.stock[i] - s.reserved[i]
  for (const o of s.orders) {
    if (o.purchase?.state === 'ordered' && o.purchase.arrives <= by) for (const i of itemIds) free[i] += o.purchase.items[i] ?? 0
    // An open quote will buy its own supplies once it is paid. What it has left over may never come.
    const q = quoted(o)
    if (q?.buy && !o.purchase && ['quoted', 'paid', 'booked'].includes(o.status))
      for (const i of itemIds) free[i] += Math.min(q.needs[i], q.buy.items[i] ?? 0)
  }
  return free
}

export type CashDay = { day: Day; balance: number; notes: { text: string; amount: number }[] }

/** End-of-day bank balance for the next days, using only money that is already promised. */
export function forecast(s: State, extra: { day: Day; amount: number; text: string }[] = [], days = 10): CashDay[] {
  const moves = [...extra]
  for (const b of s.bills) if (!b.paid) moves.push({ day: b.due, amount: -b.amount, text: b.name })
  for (const b of s.owed) if (!b.paid) moves.push({ day: b.due, amount: b.amount, text: b.name })
  for (const o of s.orders) {
    const q = quoted(o)
    if (q && live(o)) moves.push({ day: addDays(q.due, 1), amount: balance(q), text: 'Order balance' })
  }
  let cash = s.cash
  return Array.from({ length: days }, (_, k) => {
    const day = addDays(s.day, k)
    // Money that is late is expected tomorrow, never assumed to be here already.
    const notes = moves.filter((m) => (m.day <= s.day && !extra.includes(m) ? addDays(s.day, 1) : m.day) === day)
    cash += notes.reduce((sum, m) => sum + m.amount, 0)
    return { day, balance: cash, notes: notes.map(({ text, amount }) => ({ text, amount })) }
  })
}
export const lowest = (f: CashDay[]) => f.reduce((a, b) => (b.balance < a.balance ? b : a))

function hold(s: State, o: Option, sign: 1 | -1) {
  if (!o.kitchen) s.ovenBooked[o.bakeDay] = (s.ovenBooked[o.bakeDay] ?? opening.usualOven) + sign * o.oven
  for (const i of itemIds) s.reserved[i] += sign * o.needs[i]
}

/** The shop as it would be without this order's open quote. */
export function without(s: State, o: Order): State {
  const free = structuredClone(s)
  const q = quoted(o)
  if (q) hold(free, q, -1)
  free.orders = free.orders.filter((x) => x.id !== o.id)
  return free
}

/** Applies one event. The state is always rebuilt from events, so replaying history is free. */
export function apply(prev: State, e: AgendaEvent): State {
  const s: State = structuredClone(prev)
  const order = 'order' in e ? s.orders.find((o) => o.id === e.order) : undefined
  const need = () => {
    if (!order) throw new Error(`Event ${e.n} (${e.type}) refers to a missing order`)
    return order
  }
  const read = (message: string) => (s.unread = s.unread.filter((m) => m.message !== message))
  switch (e.type) {
    case 'message.received':
      s.unread.push({ customer: e.customer, message: e.message, text: e.text })
      break
    case 'question.asked':
      read(e.message)
      s.drafts[e.customer] = e.draft
      break
    case 'handed.over':
      read(e.message)
      break
    case 'order.understood':
      read(e.message)
      delete s.drafts[e.customer]
      s.orders.push({
        id: e.order, customer: e.customer, message: e.message, request: e.request, status: 'new', options: [], pick: null,
        checks: [], summary: '', approved: false, offered: [], quoted: null, pushback: false, deposit: 0, purchase: null,
        rented: false, extras: 0, fix: null, told: false, reminded: null,
      })
      break
    case 'decision.made':
      Object.assign(need(), { options: e.options, pick: e.pick, checks: e.checks, summary: e.summary, status: 'decided', approved: false })
      break
    case 'owner.approved':
      need().approved = true
      break
    case 'owner.chose':
      Object.assign(need(), { pick: e.option, approved: true })
      break
    case 'owner.declined':
      need().status = 'closed'
      break
    case 'quote.sent': {
      const o = need()
      const old = quoted(o)
      if (old) hold(s, old, -1)
      Object.assign(o, { quoted: e.option, status: 'quoted', pushback: false })
      o.offered.push(e.option)
      hold(s, o.options[e.option], 1)
      break
    }
    case 'quote.pushback':
      // An OK covers one offer. The next one can cost far more.
      Object.assign(need(), { pushback: true, approved: false })
      break
    case 'quote.closed': {
      const o = need()
      const q = quoted(o)
      if (q) hold(s, q, -1)
      o.status = 'closed'
      break
    }
    case 'deposit.paid':
      Object.assign(need(), { status: 'paid', deposit: e.amount })
      s.cash += e.amount
      break
    case 'order.booked': {
      const o = need()
      o.status = 'booked'
      const fee = quoted(o)!.kitchen
      if (fee) {
        s.cash -= fee
        o.rented = true
      }
      break
    }
    case 'purchase.placed': {
      const o = need()
      o.purchase = { ...e.purchase, state: 'ordered' }
      s.cash -= e.purchase.cost
      if (o.fix?.kind === 'supplier') {
        o.fix.state = 'done'
        o.extras += o.fix.extra
      }
      break
    }
    case 'purchase.cancelled': {
      const o = need()
      if (o.purchase) {
        s.cash += o.purchase.cost
        o.purchase.state = 'cancelled'
      }
      o.fix = null
      o.told = false
      break
    }
    case 'supplies.arrived': {
      const o = need()
      if (o.purchase) {
        o.purchase.state = 'arrived'
        for (const i of itemIds) s.stock[i] += o.purchase.items[i] ?? 0
      }
      break
    }
    case 'oven.down':
      s.ovenDown.push(e.day)
      break
    case 'fix.found':
      Object.assign(need(), { fix: { ...e.fix, state: 'open' }, told: false })
      break
    case 'fix.approved':
      need().fix!.state = 'approved'
      break
    case 'kitchen.rented': {
      const o = need()
      s.cash -= e.cost
      o.rented = true
      o.extras += e.cost
      o.fix!.state = 'done'
      const q = quoted(o)!
      s.ovenBooked[q.bakeDay] -= q.oven
      break
    }
    case 'update.sent':
      need().told = true
      break
    case 'order.baked': {
      const o = need()
      o.status = 'baked'
      const q = quoted(o)!
      for (const i of itemIds) {
        s.stock[i] -= q.needs[i]
        s.reserved[i] -= q.needs[i]
      }
      break
    }
    case 'order.delivered':
      need().status = 'delivered'
      break
    case 'reminder.sent':
      need().reminded = s.day
      break
    case 'balance.paid':
      need().status = 'done'
      s.cash += e.amount
      break
    case 'receivable.delayed':
      for (const b of s.owed) if (b.id === e.id) b.due = e.to
      break
    case 'cash.warned':
      s.warning = { ...e.warning, state: 'open' }
      break
    case 'bill.moved':
      for (const b of s.bills) if (b.id === e.bill) Object.assign(b, { due: e.to, movable: undefined })
      if (s.warning) s.warning.state = 'done'
      break
    case 'limit.set':
      s.limit = e.amount
      break
    case 'day.started':
      s.day = e.day
      for (const b of s.bills)
        if (!b.paid && b.due <= e.day) {
          b.paid = true
          s.cash -= b.amount
        }
      for (const b of s.owed)
        if (!b.paid && b.due <= e.day) {
          b.paid = true
          s.cash += b.amount
        }
      break
  }
  return s
}

export const replay = (events: AgendaEvent[]) => events.reduce(apply, initial())
