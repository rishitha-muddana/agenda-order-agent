import type { OwnerCommand } from '@/lib/commands'
import { optionTitle } from '@/lib/decide'
import { count, money, percent, when } from '@/lib/format'
import { asks, type Ask } from '@/lib/loop'
import { rules } from '@/lib/shop'
import { balance, quoted } from '@/lib/state'
import type { Option, Order, State } from '@/lib/types'
import { Tick } from './mark'

const steps = ['Quote', 'Deposit', 'Supplies', 'Bake', 'Handover', 'Paid']
function progress(o: Order) {
  if (o.status === 'quoted') return 1
  if (o.status === 'paid') return 2
  if (o.status === 'booked') return !quoted(o)?.buy || o.purchase?.state === 'arrived' ? 3 : 2
  return { new: 0, decided: 0, baked: 4, delivered: 5, done: 6, closed: 0 }[o.status]
}
const status = (o: Order, waiting: boolean) =>
  waiting ? 'Needs you' : { new: 'Thinking', decided: 'Thinking', quoted: 'Waiting for the customer', paid: 'Booking', booked: 'On track', baked: 'Baked', delivered: 'Waiting for payment', done: 'Paid in full', closed: 'Closed' }[o.status]

export function Row({ x, o, day, best, action }: { x: Option; o: Order; day: string; best: boolean; action?: () => void }) {
  const part = (n: number) => `${(Math.max(0, n) / x.price) * 100}%`
  return (
    <li className={best ? 'best' : ''}>
      <div className="name">
        <b>{optionTitle(x, o.request.product, day)}</b>
        <span>{count(o.request.product, x.qty)}, {when(x.due, day)}, {money(x.price)}</span>
      </div>
      <div className="bar" role="img" aria-label={`Of ${money(x.price)}: ${money(x.cost.ingredients)} ingredients, ${money(x.cost.labor)} labor, ${money(x.cost.extras)} extra costs, ${money(x.profit)} kept`}>
        <i style={{ width: part(x.cost.ingredients) }} />
        <i className="labor" style={{ width: part(x.cost.labor) }} />
        <i className="extras" style={{ width: part(x.cost.extras) }} />
        <i className="keep" style={{ width: part(x.profit) }} />
      </div>
      <div className="keeps">
        <b>{money(x.profit)}</b>
        <span>{x.passes ? `${percent(x.margin)} kept` : x.margin < rules.minMargin ? `${percent(x.margin)}, too little` : 'Cash runs low'}</span>
      </div>
      {action && <button onClick={action}>Send this instead</button>}
    </li>
  )
}

export function Asks({ list, act }: { list: Ask[]; act: (c: OwnerCommand) => unknown }) {
  return list.map((a) => (
    <div className="ask" role="alert" key={a.kind + a.order}>
      <div>
        <b>{a.title}</b>
        <p>{a.text}</p>
      </div>
      <div className="buttons">
        {a.yes && <button className="main" onClick={() => act({ type: 'approve', kind: a.kind, order: a.order })}>{a.yes}</button>}
        {a.kind === 'order' && !a.yes && <button onClick={() => act({ type: 'decline', order: a.order! })}>Turn it down</button>}
      </div>
    </div>
  ))
}

export function Ticket({ s, order, act, choose, past }: { s: State; order?: Order; act: (c: OwnerCommand) => unknown; choose?: (option: number) => unknown; past?: boolean }) {
  const open = past ? [] : asks(s)
  if (!order)
    return (
      <section className="ticket" aria-label="The agent’s decision">
        <Asks list={open} act={act} />
        <h2>{s.unread.length ? 'Reading the message…' : 'No orders yet.'}</h2>
        <p className="lead">{s.unread.length ? 'Working out what, how many and when.' : 'Send one from the phone and watch what Agenda weighs before it answers.'}</p>
      </section>
    )
  const q = quoted(order)
  const chosen = order.quoted ?? order.pick
  const mine = open.some((a) => !a.order || a.order === order.id)
  const at = progress(order)
  const kept = q && q.profit - order.extras
  const head =
    order.status === 'new' ? 'Checking the oven, the shelf and the bank…'
    : order.status === 'done' ? `Done and paid. You kept ${money(kept!)}.`
    : order.status === 'closed' ? 'This one didn’t go ahead.'
    : order.status === 'delivered' ? `Handed over. ${money(balance(q!))} still to come.`
    : q && order.fix?.state === 'open' && order.fix.needsOk ? 'Something broke. Here’s a way to save it.'
    : q && order.extras ? `Still on for ${when(q.due, s.day)}. You keep ${money(kept!)}.`
    : q && order.status !== 'quoted' ? `Booked for ${when(q.due, s.day)}. You keep ${money(kept!)}.`
    : q && order.offered.length > 1 ? `Countered with ${money(q.price)} for ${when(q.due, s.day)}. You keep ${money(q.profit)}.`
    : order.summary
  return (
    <section className="ticket" aria-label="The agent’s decision">
      <div className="asked">
        <span>Order for {count(order.request.product, order.request.qty)}, {when(order.request.due, s.day)}</span>
        <span className={`pill${mine ? ' you' : ''}`}>{status(order, mine)}</span>
      </div>
      <h2 aria-live="polite">{head}</h2>
      <Asks list={open} act={act} />
      {!!order.options.length && (
        <>
          <ul className="options" aria-label="Ways to do it">
            {order.options.map((x, i) => (
              <Row key={x.key} x={x} o={order} day={s.day} best={i === chosen} action={choose && i !== chosen ? () => choose(i) : undefined} />
            ))}
          </ul>
          <p className="key"><span><i />Ingredients</span><span><i className="labor" />Labor</span><span><i className="extras" />Extra costs</span><span><i className="keep" />You keep</span></p>
          <ul className="checks" aria-label="Why">
            {order.checks.map((c) => (
              <li key={c.id}><Tick ok={c.ok} /><div><b>{c.title}</b><p>{c.detail}</p></div></li>
            ))}
          </ul>
        </>
      )}
      {order.status !== 'closed' && (
        <ol className="steps" aria-label="Progress">
          {steps.map((t, i) => <li key={t} className={i < at ? 'past' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>{t}</li>)}
        </ol>
      )}
    </section>
  )
}
