import { optionTitle } from './decide'
import { count, dateLabel, money, weekday, when } from './format'
import { suppliers } from './shop'
import { apply, initial } from './state'
import type { AgendaEvent, State } from './types'

export type Actor = 'customer' | 'agent' | 'owner' | 'world'
/** One plain sentence for the history. `s` is the shop just before the event happened. */
export function narrate(e: AgendaEvent, s: State): { who: Actor; text: string } {
  const o = 'order' in e ? s.orders.find((x) => x.id === e.order) : undefined
  const agent = (text: string) => ({ who: 'agent' as const, text })
  const owner = (text: string) => ({ who: 'owner' as const, text })
  const customer = (text: string) => ({ who: 'customer' as const, text })
  const world = (text: string) => ({ who: 'world' as const, text })
  switch (e.type) {
    case 'message.received': return customer(`“${e.text}”`)
    case 'order.understood': return agent(`Read it as ${count(e.request.product, e.request.qty)} for ${when(e.request.due, s.day)}`)
    case 'question.asked': return agent('Asked for a missing detail')
    case 'handed.over': return agent('Passed the question to Nora')
    case 'decision.made': return agent(`Compared ${e.options.length} ${e.options.length === 1 ? 'way' : 'ways'} to do it`)
    case 'owner.approved': return owner('Approved the spending')
    case 'owner.chose': return owner(`Chose “${optionTitle(o!.options[e.option], o!.request.product, s.day)}”`)
    case 'owner.declined': return agent('Turned the order down')
    case 'quote.sent': return agent(`Quoted ${money(o!.options[e.option].price)} for ${when(o!.options[e.option].due, s.day)}`)
    case 'quote.pushback': return customer('Insisted on the original day')
    case 'quote.closed': return agent('Closed the quote and freed the slot')
    case 'deposit.paid': return customer(`Paid the ${money(e.amount)} deposit`)
    case 'order.booked': return agent('Reserved the oven and ingredients')
    case 'purchase.placed': return agent(e.purchase.cost ? `Ordered supplies from ${suppliers[e.purchase.supplier].name} for ${money(e.purchase.cost)}` : 'Found enough on the shelf after all')
    case 'purchase.cancelled': return world('The supplier cancelled the delivery')
    case 'supplies.arrived': return world('Supplies arrived')
    case 'oven.down': return world(`The oven broke for ${weekday(e.day)}`)
    case 'fix.found': return agent(`Found a fix for ${money(e.fix.extra)} more`)
    case 'fix.approved': return owner('Approved the fix')
    case 'kitchen.rented': return agent(`Rented the shared kitchen for ${money(e.cost)}`)
    case 'update.sent': return agent('Told the customer it’s still on')
    case 'order.baked': return agent('Marked the order baked')
    case 'order.delivered': return agent('Handed it over and sent the bill')
    case 'reminder.sent': return agent('Sent a payment reminder')
    case 'balance.paid': return customer(`Paid the last ${money(e.amount)}`)
    case 'receivable.delayed': return world(`Corner Café will pay on ${dateLabel(e.to)}, not ${dateLabel(s.owed[0].due)}`)
    case 'cash.warned': return agent(`Spotted a cash gap on ${weekday(e.warning.day)}`)
    case 'bill.moved': return owner(`Moved the ${e.bill} bill to ${dateLabel(e.to)}`)
    case 'limit.set': return owner(`Set the spending limit to ${money(e.amount)}`)
    case 'day.started': return world(`${weekday(e.day)}, ${dateLabel(e.day)}`)
  }
}

export function historyOf(events: AgendaEvent[]) {
  let s = initial()
  const lines = []
  for (const e of events) {
    lines.push({ n: e.n, ...narrate(e, s) })
    s = apply(s, e)
  }
  return lines
}
