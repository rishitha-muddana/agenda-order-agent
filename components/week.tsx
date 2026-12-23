import { addDays, count, dateLabel, money, shortDay } from '@/lib/format'
import { opening, ovenMinutes, rules } from '@/lib/shop'
import { forecast, quoted } from '@/lib/state'
import type { Day, State } from '@/lib/types'

export function Week({ s, from }: { s: State; from: Day }) {
  const ahead = forecast(s, [], 12)
  const days = Array.from({ length: 8 }, (_, i) => addDays(from, i))
  const cash = days.map((d) => ahead.find((f) => f.day === d)?.balance ?? null)
  const top = Math.max(2000_00, ...cash.map((c) => c ?? 0))
  const bottom = Math.min(0, ...cash.map((c) => c ?? 0))
  const y = (c: number) => 24 + (1 - (c - bottom) / (top - bottom)) * 70
  const points = cash.flatMap((c, i) => (c == null ? [] : [`${((i + 0.5) / 8) * 100},${y(c)}`]))
  const orders = s.orders.flatMap((o) => {
    const q = quoted(o)
    return q && !['closed', 'new', 'decided'].includes(o.status) ? [{ o, q }] : []
  })
  return (
    <section className="week" aria-label="The week ahead">
      <h2>What it does to the week</h2>
      <div className="scroll" tabIndex={0} role="group" aria-label="Eight days, scroll sideways on small screens">
        <div className="days">
          {days.map((d) => {
            const used = s.ovenBooked[d] ?? opening.usualOven
            const ours = orders.filter(({ o, q }) => q.bakeDay === d && !o.rented && !q.kitchen).reduce((n, { q }) => n + q.oven, 0)
            const down = s.ovenDown.includes(d)
            const notes = [
              ...orders.filter(({ q }) => q.bakeDay === d).map(({ o, q }) => ({ k: 'bake', t: `${o.rented || q.kitchen ? 'Shared kitchen' : 'Bake'}: ${count(o.request.product, q.qty)}` })),
              ...orders.filter(({ q }) => q.due === d).map(({ o }) => ({ k: 'due', t: o.status === 'done' || o.status === 'delivered' ? 'Handed over' : 'Handover' })),
              ...s.owed.filter((b) => b.due === d).map((b) => ({ k: 'in', t: `${b.name} pays ${money(b.amount)}` })),
              ...s.bills.filter((b) => b.due === d).map((b) => ({ k: 'out', t: `${b.name} ${money(b.amount)}` })),
            ]
            return (
              <div key={d} className={d === s.day ? 'day today' : d < s.day ? 'day gone' : 'day'}>
                <h3>{shortDay(d)}<span>{dateLabel(d).split(' ')[1]}</span></h3>
                <div className={down ? 'oven down' : 'oven'} role="img" aria-label={down ? 'Oven out of order' : `Oven ${used} of ${ovenMinutes} minutes booked`}>
                  <i style={{ height: `${(Math.max(0, used - ours) / ovenMinutes) * 100}%` }} />
                  <i className="ours" style={{ height: `${(ours / ovenMinutes) * 100}%` }} />
                  <span>{down ? 'Broken' : used >= ovenMinutes ? 'Full' : `${ovenMinutes - used} min free`}</span>
                </div>
                <ul>{notes.map((x) => <li key={x.t} className={x.k}>{x.t}</li>)}</ul>
              </div>
            )
          })}
        </div>
        <div className="cash">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <line x1="0" x2="100" y1={y(rules.cashFloor)} y2={y(rules.cashFloor)} className="floor" />
            <polyline points={points.join(' ')} />
          </svg>
          {cash.map((c, i) => c != null && (
            <span key={days[i]} className={c < rules.cashFloor ? 'low' : ''} style={{ left: `${((i + 0.5) / 8) * 100}%`, top: `${y(c)}%` }}>{money(Math.round(c / 100) * 100)}</span>
          ))}
        </div>
      </div>
      <p className="key"><span><i className="keep" />Agenda’s orders in the oven</span><span><i className="busy" />Already booked</span><span><i className="line" />Bank balance</span><span><i className="dash" />Your {money(rules.cashFloor)} floor</span></p>
    </section>
  )
}
