import { counter, decide, holds, needsOk, purchaseFor } from './decide'
import { addDays, count, money, weekday, when } from './format'
import { kitchen, products, rules, shop, suppliers } from './shop'
import { balance, deposit, forecast, freeStock, lowest, quoted } from './state'
import type { Draft, EventBody, Option, Order, Reading, Request, State } from './types'

type Unread = State['unread'][number]

/** Nobody may promise these but the owner. */
const special = /\ballerg|\b(gluten|vegan|celiac|coeliac|kosher|halal)\b|\b(nut|peanut|dairy|lactose|egg|sugar)s?[- ]free\b/i
const no = /^\W*(no|nope|nah|never ?mind|cancel|forget (it|that)|stop)\b/i

/** Turns one unread message into an order, a question, or a handover to the owner. */
export function receive(s: State, m: Unread, { also, ...found }: Reading, by: 'rules' | 'model', orderId: string): EventBody {
  const base = { customer: m.customer, message: m.message }
  const known = s.drafts[m.customer]
  const draft: Draft = { ...known, ...found }
  // 30 of the first thing doesn't mean 30 of the next one
  if (known?.product && found.product && found.product !== known.product && !found.qty) delete draft.qty
  const ask = (text: string, keep: Draft): EventBody => ({ type: 'question.asked', ...base, draft: keep, text })
  if (special.test(m.text)) return { type: 'handed.over', ...base, text: `${shop.owner} checks allergies and special recipes herself, so I’ve passed this to her. She’ll reply soon.` }
  if (known && no.test(m.text) && !found.product && !found.qty && !found.due) return ask('No problem. What would you like instead?', {})
  if (!draft.product) {
    if (known || draft.qty || draft.due) return ask('Happy to help. Is that cupcakes, cookies or a cake?', draft)
    return { type: 'handed.over', ...base, text: `I’ve passed this to ${shop.owner}. She’ll reply herself.` }
  }
  const { many, batch, one } = products[draft.product]
  if (also)
    return ask(`I take one thing at a time, so nothing gets mixed up. Shall we start with ${draft.qty ? count(draft.product, draft.qty) : `the ${many}`}?`, draft)
  if (!draft.qty) return ask(`How many ${many} would you like?`, draft)
  if (draft.qty > 2000)
    return { type: 'handed.over', ...base, text: `That’s a big one. I’ve passed it to ${shop.owner} so she can call you.` }
  if (!draft.due) return ask(`What day do you need the ${draft.qty === 1 ? one : many}?`, draft)
  if (draft.due <= s.day)
    return ask(draft.due === s.day ? 'We can’t make a same-day order. Which other day works?' : 'That date has passed. Which day do you need?', { ...draft, due: undefined })
  if (draft.qty < batch && draft.product !== 'cake') return ask(`Our smallest box is ${batch}. Shall I make it ${batch}?`, { ...draft, qty: batch })
  return { type: 'order.understood', order: orderId, ...base, request: draft as Request, by }
}

function quoteText(s: State, o: Order, x: Option) {
  const p = o.request.product
  const terms = `That’s ${money(x.price)}, with ${money(deposit(x))} now to hold it.`
  const day = when(x.due, s.day)
  if (o.offered.length) {
    return x.key === 'smaller'
      ? `For ${day} I can do ${count(p, x.qty)}. ${terms}`
      : `I can make ${day} work by renting a second oven. ${terms}`
  }
  if (x.key === 'asked') return `Yes, we can do ${count(p, x.qty)} for ${day}. ${terms}`
  if (x.key === 'later') return `${when(o.request.due, s.day)} is full, but I can have ${count(p, x.qty)} ready on ${day}. ${terms}`
  if (x.key === 'smaller') return `I can’t fit ${o.request.qty} in, but I can do ${count(p, x.qty)} for ${day}. ${terms}`
  return `Yes, I can do ${count(p, x.qty)} for ${day} by renting a second oven. ${terms}`
}

const working = (o: Order) => o.status === 'paid' || o.status === 'booked'
/** The oven this order was counting on is out of action. */
const stranded = (s: State, o: Order) => {
  const q = quoted(o)
  return !!q && o.status === 'booked' && !o.rented && s.ovenDown.includes(q.bakeDay)
}

/**
 * One turn of the loop. Looks at the whole shop and returns the single next thing to do,
 * or null when everything is waiting on a person or on tomorrow.
 */
export function next(s: State): EventBody | null {
  for (const o of s.orders) {
    const step = advance(s, o)
    if (step) return step
  }
  return watchCash(s)
}

function advance(s: State, o: Order): EventBody | null {
  const order = o.id
  const q = quoted(o)
  if (o.status === 'new') return { type: 'decision.made', order, ...decide(s, o) }
  if (o.status === 'decided') {
    if (!o.options.length)
      return { type: 'owner.declined', order, text: 'I’m sorry, we can’t make that in time. Is there another day that could work?' }
    if (o.pick == null) return null
    const x = o.options[o.pick]
    if (!holds(s, x)) return { type: 'decision.made', order, ...decide(s, o) }
    if (needsOk(s, x) && !o.approved) return null
    return { type: 'quote.sent', order, option: o.pick, text: quoteText(s, o, x) }
  }
  if (o.status === 'quoted' && q) {
    // Supplies are ordered once the deposit is paid, and they need time to get here.
    if (s.day > addDays(q.bakeDay, q.buy ? -suppliers[q.buy.supplier].days : 0)) return { type: 'quote.closed', order, text: 'I’ve had to release that slot. Send me a new day any time.' }
    if (o.pushback) {
      const i = counter(s, o)
      if (i == null) return { type: 'quote.closed', order, text: `I can’t make ${when(o.request.due, s.day)} work, so I won’t promise it. Sorry about that.` }
      if (needsOk(s, o.options[i]) && !o.approved) return null
      return { type: 'quote.sent', order, option: i, text: quoteText(s, o, o.options[i]) }
    }
    return null
  }
  if (!q) return null
  if (o.status === 'paid') return { type: 'order.booked', order }

  if (o.status === 'booked') {
    if (stranded(s, o)) {
      if (o.fix?.kind !== 'kitchen') {
        const extra = Math.ceil(q.oven / kitchen.minutes) * kitchen.fee
        const ask = extra > s.limit
        return {
          type: 'fix.found', order,
          fix: { kind: 'kitchen', extra, needsOk: ask, text: `The oven is down on ${weekday(q.bakeDay)}. The shared kitchen has room for ${money(extra)}, which leaves you ${money(q.profit - o.extras - extra)}.` },
        }
      }
      if (o.fix.needsOk && o.fix.state === 'open') return null
      return { type: 'kitchen.rented', order, cost: o.fix.extra }
    }
    if (q.buy && !o.purchase) return { type: 'purchase.placed', order, purchase: { ...q.buy, arrives: addDays(s.day, suppliers[q.buy.supplier].days) } }
    if (o.purchase?.state === 'cancelled') {
      // A rented kitchen fixes the oven, not the delivery, so both can need fixing.
      if (o.fix?.kind !== 'supplier') {
        const swap = purchaseFor(q.needs, freeStockWithout(s, o, q), 'grocer', s.day, `${o.purchase.id}-again`)
        if (!swap) return { type: 'purchase.placed', order, purchase: { ...o.purchase, id: `${o.purchase.id}-none`, items: {}, cost: 0, arrives: s.day } }
        const extra = swap.cost - o.purchase.cost
        const ask = swap.cost > s.limit
        return {
          type: 'fix.found', order,
          fix: { kind: 'supplier', purchase: swap, extra, needsOk: ask, text: `${suppliers[o.purchase.supplier].name} cancelled. ${suppliers.grocer.name} can deliver today for ${money(swap.cost)}, ${money(extra)} more.` },
        }
      }
      if (o.fix.kind === 'supplier' && (!o.fix.needsOk || o.fix.state === 'approved')) return { type: 'purchase.placed', order, purchase: o.fix.purchase }
      return null
    }
    if (o.fix?.state === 'done' && !o.told)
      return { type: 'update.sent', order, text: `A small hiccup on our side, already sorted. ${weekday(q.due)} is still on.` }
    if (o.purchase?.state === 'ordered' && s.day >= o.purchase.arrives) return { type: 'supplies.arrived', order, purchase: o.purchase.id }
    if (s.day >= q.bakeDay && (!o.purchase || o.purchase.state === 'arrived')) return { type: 'order.baked', order }
  }
  if (o.status === 'baked' && s.day >= q.due)
    return { type: 'order.delivered', order, text: `Your ${count(o.request.product, q.qty)} ${q.qty === 1 ? 'is' : 'are'} ready. ${money(balance(q))} left to pay.` }
  if (o.status === 'delivered' && s.day > q.due && o.reminded !== s.day)
    return { type: 'reminder.sent', order, text: `Hope they were lovely! A quick reminder that ${money(balance(q))} is still open.` }
  return null
}

/** The shelf as this order sees it: its own reservation is not competition. */
function freeStockWithout(s: State, o: Order, q: Option) {
  const free = freeStock(s, q.bakeDay)
  for (const i of Object.keys(free) as (keyof typeof free)[]) free[i] += q.needs[i]
  return free
}

function watchCash(s: State): EventBody | null {
  const low = lowest(forecast(s))
  if (low.balance >= rules.cashFloor || s.warning?.state === 'open') return null
  const bill = s.bills.find((b) => !b.paid && b.movable && b.due <= low.day)
  if (!bill) return null
  const moved = { ...s, bills: s.bills.map((b) => (b.id === bill.id ? { ...b, due: b.movable! } : b)) }
  const lowAfter = lowest(forecast(moved)).balance
  return {
    type: 'cash.warned',
    warning: {
      low: low.balance, day: low.day, bill: bill.id, to: bill.movable!, lowAfter,
      text: `You’d be ${low.balance < 0 ? `${money(-low.balance)} short` : `down to ${money(low.balance)}`} on ${weekday(low.day)}. Moving the ${bill.name.toLowerCase()} bill to ${when(bill.movable!, s.day)} keeps you at ${money(lowAfter)}.`,
    },
  }
}

export type Ask = { kind: 'order' | 'fix' | 'cash'; order?: string; title: string; text: string; yes: string }

/** Everything the agent has stopped on because only the owner may decide it. */
export function asks(s: State): Ask[] {
  const out: Ask[] = []
  for (const o of s.orders) {
    if (o.status === 'decided' && o.options.length) {
      if (o.pick == null) out.push({ kind: 'order', order: o.id, title: 'Your rules say no to every version', text: 'Pick one below to go ahead anyway, or turn the order down.', yes: '' })
      else if (needsOk(s, o.options[o.pick]) && !o.approved) out.push(over(s, o, o.options[o.pick]))
    }
    if (o.status === 'quoted' && o.pushback && !o.approved) {
      const i = counter(s, o)
      if (i != null && needsOk(s, o.options[i])) out.push(over(s, o, o.options[i]))
    }
    if (o.fix?.needsOk && o.fix.state === 'open' && working(o))
      out.push({ kind: 'fix', order: o.id, title: `Spend ${money(o.fix.kind === 'kitchen' ? o.fix.extra : o.fix.purchase.cost)} to save this order?`, text: o.fix.text, yes: 'Approve and fix it' })
  }
  if (s.warning?.state === 'open') out.push({ kind: 'cash', title: 'Cash is about to run low', text: s.warning.text, yes: 'Move the bill' })
  return out
}
const over = (s: State, o: Order, x: Option): Ask => ({
  kind: 'order', order: o.id, title: `Spend ${money(x.spend)} on this order?`,
  text: `That’s over your ${money(s.limit)} limit, so I’ve stopped here. You’d keep ${money(x.profit)}.`, yes: 'Approve and send quote',
})
