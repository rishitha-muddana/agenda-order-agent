import { money } from './format'
import { balance, deposit, quoted, replay } from './state'
import type { AgendaEvent } from './types'

export type Bubble = { n: number; from: 'customer' | 'shop'; text: string; receipt?: boolean }
export type Offer = { order: string; price: string; deposit: string; canPushBack: boolean }
export type Thread = { bubbles: Bubble[]; offer: Offer | null; bill: { order: string; amount: string } | null; typing: boolean; day: string }

/** The customer's side of the counter. Costs, margins and other orders never leave the owner's view. */
export function threadFor(events: AgendaEvent[], customer: string): Thread {
  const s = replay(events)
  const mine = new Set(s.orders.filter((o) => o.customer === customer).map((o) => o.id))
  const bubbles: Bubble[] = []
  for (const e of events) {
    if ('customer' in e ? e.customer !== customer : !('order' in e) || !mine.has(e.order)) continue
    const say = (from: Bubble['from'], text: string, receipt?: boolean) => bubbles.push({ n: e.n, from, text, ...(receipt && { receipt }) })
    if (e.type === 'message.received' || e.type === 'quote.pushback') say('customer', e.text)
    else if (e.type === 'deposit.paid') say('shop', `Deposit of ${money(e.amount)} received. Your slot is held.`, true)
    else if (e.type === 'balance.paid') say('shop', `${money(e.amount)} received. All paid, thank you!`, true)
    else if ('text' in e && typeof e.text === 'string') say('shop', e.text)
  }
  const open = s.orders.filter((o) => mine.has(o.id))
  const q = open.find((o) => o.status === 'quoted' && !o.pushback)
  const x = q && quoted(q)
  const due = open.find((o) => o.status === 'delivered')
  return {
    bubbles,
    day: s.day,
    offer: q && x ? { order: q.id, price: money(x.price), deposit: money(deposit(x)), canPushBack: x.due !== q.request.due } : null,
    bill: due ? { order: due.id, amount: money(balance(quoted(due)!)) } : null,
    typing: s.unread.some((m) => m.customer === customer) || open.some((o) => o.status === 'new' || o.status === 'decided' || (o.status === 'quoted' && o.pushback)),
  }
}
