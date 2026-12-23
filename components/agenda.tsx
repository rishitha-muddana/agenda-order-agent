'use client'
import { useMemo, useState } from 'react'
import { breakable, type OwnerCommand } from '@/lib/commands'
import { addDays, dateLabel, money, weekday } from '@/lib/format'
import { asks } from '@/lib/loop'
import { historyOf } from '@/lib/narrate'
import { shop as bakery } from '@/lib/shop'
import { replay } from '@/lib/state'
import { threadFor } from '@/lib/thread'
import { Connect } from './connect'
import { Phone, samples } from './phone'
import { Ticket } from './ticket'
import { useShop, type ShopHandle } from './use-shop'
import { Week } from './week'

function Controls({ shop, disabled }: { shop: ShopHandle; disabled: boolean }) {
  const { state: s, owner } = shop
  const can = breakable(s)
  const [limit, setLimit] = useState<number | null>(null)
  const act = (c: OwnerCommand) => () => void owner(c)
  const save = () => {
    if (limit != null && limit !== s.limit) void owner({ type: 'limit', amount: limit })
    setLimit(null)
  }
  const booked = s.orders.some((o) => o.status === 'booked')
  return (
    <section className="controls" aria-label="Run the shop">
      <div className="break">
        <h2>Now break something</h2>
        <div className="buttons">
          <button disabled={disabled || !can.supplier} onClick={act({ type: 'break', what: 'supplier' })}>Cancel the delivery</button>
          <button disabled={disabled || !can.oven} onClick={act({ type: 'break', what: 'oven' })}>Break the oven</button>
          <button disabled={disabled || !can.cafe} onClick={act({ type: 'break', what: 'cafe' })}>Delay the café’s {money(s.owed[0].amount)}</button>
        </div>
        <p>{booked ? 'Agenda has a job to protect. See how it copes.' : 'Pay the deposit on the phone first, so there’s a delivery and an oven slot to lose.'}</p>
      </div>
      <div className="limit">
        <label htmlFor="limit">Agenda may spend <b>{money(limit ?? s.limit)}</b> without asking</label>
        <input id="limit" type="range" min={0} max={150_00} step={5_00} value={limit ?? s.limit} disabled={disabled}
          onChange={(e) => setLimit(Number(e.target.value))} onPointerUp={save} onKeyUp={save} onBlur={save} aria-valuetext={money(limit ?? s.limit)} />
      </div>
      <button className="main next" disabled={disabled || shop.busy || !!asks(s).length} onClick={act({ type: 'tomorrow' })}>Go to {weekday(addDays(s.day, 1))}</button>
    </section>
  )
}

export function Agenda({ film, phone }: { film: { src: string; poster: string } | null; phone: boolean }) {
  const shop = useShop(samples[0])
  const { events, state, room } = shop
  const history = useMemo(() => historyOf(events), [events])
  const [at, setAt] = useState<number | null>(null)
  const looking = at != null && at < events.length ? at : null
  const s = useMemo(() => (looking == null ? state : replay(events.slice(0, looking))), [looking, events, state])
  const order = s.orders[s.orders.length - 1]
  const latest = looking == null ? null : history[looking - 1]
  const customer = room ? (state.orders[state.orders.length - 1]?.customer ?? state.unread[0]?.customer ?? Object.keys(state.drafts)[0]) : 'you'
  const thread = useMemo(() => threadFor(looking == null ? events : events.slice(0, looking), customer ?? ''), [events, looking, customer])
  const waitingForPhone = !!room && !events.length

  const goBack = async (choose?: { order: string; option: number }) => {
    if (looking != null && (await shop.rewind(looking, choose))) setAt(null)
  }
  const restart = () => {
    setAt(null)
    shop.restart()
  }
  // An option can be swapped while the decision is still open: in the past, or when waiting for the owner.
  const open = order?.status === 'decided'
  const choose = !open ? undefined : (option: number) => (looking != null ? goBack({ order: order.id, option }) : shop.owner({ type: 'choose', order: order.id, option }))

  return (
    <>
      <div className="top">
        <h1>Should you take this order?</h1>
        <p>Agenda checks the oven, the shelf and the bank before a small bakery says yes. Then it follows the job until it’s paid.{film && <> <a href="#film">New here? Watch the film.</a></>}</p>
      </div>
      <div className="stage">
        {waitingForPhone ? <Connect room={room} back={restart} /> : <Phone thread={thread} send={(c) => shop.customer(c)} readOnly={!!room || looking != null} note={room ? 'Live from your phone' : undefined} />}
        <div className="desk">
          <div className="deskbar">
            <b>{bakery.name}</b>
            <span>{weekday(s.day)}, {dateLabel(s.day)}</span>
            <span className="spacer" />
            {room ? <button onClick={restart}>Back to one screen</button> : phone && <button onClick={() => { setAt(null); void shop.connect() }}>Use your phone</button>}
            <button onClick={restart}>Start over</button>
          </div>
          {shop.error && <p className="error" role="alert">{shop.error}</p>}
          <Ticket s={s} order={order} act={shop.owner} choose={choose} past={looking != null} />
        </div>
      </div>
      <Controls shop={shop} disabled={looking != null} />
      <section className="history" aria-label="Rewind">
        <div className="title">
          <h2>Rewind the day</h2>
          <p>{latest ? (open ? 'This is the decision. Send a different option and see what follows.' : `Step ${looking} of ${events.length}. Nothing has changed yet.`) : 'Drag back to any moment. At a decision, you can pick a different answer.'}</p>
        </div>
        <input id="rewind" type="range" min={1} max={Math.max(1, events.length)} value={looking ?? Math.max(1, events.length)} disabled={events.length < 2}
          aria-label="Moment in the day" aria-valuetext={history[(looking ?? events.length) - 1]?.text}
          onChange={(e) => setAt(Number(e.target.value) >= events.length ? null : Number(e.target.value))} />
        <ol>
          {history.map((h) => (
            <li key={h.n} className={`${h.who}${h.n === (looking ?? events.length) ? ' on' : ''}${looking != null && h.n > looking ? ' ahead' : ''}`}>
              <button onClick={() => setAt(h.n >= events.length ? null : h.n)}>{h.text}</button>
            </li>
          )).reverse()}
        </ol>
        {looking != null && (
          <div className="buttons">
            <button className="main" onClick={() => goBack()}>Continue from here</button>
            <button onClick={() => setAt(null)}>Back to now</button>
          </div>
        )}
      </section>
      <Week s={s} from={bakery.opens} />
      {film && (
        <section className="film" id="film">
          <div>
            <h2>New here?</h2>
            <p>Watch one order go from a text message to the final payment, in under a minute.</p>
          </div>
          <video controls preload="none" playsInline poster={film.poster} src={film.src} />
        </section>
      )}
    </>
  )
}
