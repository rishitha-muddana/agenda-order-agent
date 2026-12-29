import { count, money, when } from './format'
import { balance, deposit, quoted, replay } from './state'
import type { AgendaEvent, Order } from './types'

export type Bubble = { n: number; from: 'customer' | 'shop'; text: string; receipt?: boolean }
export type Offer = { order: string; what: string; deposit: string; canPushBack: boolean }
export type Bill = { order: string; what: string; amount: string }
/** A customer can have several orders at once, so there can be several offers to answer and bills to pay. */
export type Thread = { bubbles: Bubble[]; offers: Offer[]; bills: Bill[]; typing: boolean; day: string }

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
  const what = (o: Order) => `${count(o.request.product, quoted(o)!.qty)} for ${when(quoted(o)!.due, s.day)}`
  return {
    bubbles,
    day: s.day,
    offers: open
      .filter((o) => o.status === 'quoted' && !o.pushback)
      .map((o) => ({ order: o.id, what: what(o), deposit: money(deposit(quoted(o)!)), canPushBack: quoted(o)!.due !== o.request.due })),
    bills: open.filter((o) => o.status === 'delivered').map((o) => ({ order: o.id, what: what(o), amount: money(balance(quoted(o)!)) })),
    typing: s.unread.some((m) => m.customer === customer) || open.some((o) => o.status === 'new' || o.status === 'decided' || (o.status === 'quoted' && o.pushback)),
  }
}
