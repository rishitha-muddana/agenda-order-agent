import '@fontsource-variable/rethink-sans'
import '../app/agenda.css'
import './film.css'
import type { CSSProperties, ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { Tick } from '../components/mark'
import { Phone } from '../components/phone'
import { count, money } from '../lib/format'
import { opening, ovenMinutes, rules, suppliers } from '../lib/shop'
import { threadFor } from '../lib/thread'
import { best, first, kept, limit, log, order, paidAt, quotedAt, second } from './story'
import T from './timeline.json'

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n))
const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** Every move in the film uses this one gentle curve, so nothing snaps or bounces. */
const soft = (k: number) => k * k * k * (k * (6 * k - 15) + 10)
const go = (t: number, at: number, d = 0.6) => soft(clamp((t - at) / d))
const show = (t: number, from: number, to: number, d = 0.4) => go(t, from, d) * (1 - go(t, to - 0.3, 0.3))

/** The sentence being explained. It stays put, alone, for as long as its picture is on screen. */
const Line = ({ t, from, to, y = 112, children, sub, subAt }: { t: number; from: number; to: number; y?: number; children: string; sub?: string; subAt?: number }) => {
  if (t < from || t > to) return null
  const k = show(t, from, to)
  return (
    <>
      <div className="line" style={{ top: y + (1 - go(t, from)) * 18, opacity: k }}>{children}</div>
      {sub && <div className="sub" style={{ top: y + 92 + (1 - go(t, subAt ?? from + 0.3)) * 14, opacity: Math.min(show(t, subAt ?? from + 0.3, to), k) }}>{sub}</div>}
    </>
  )
}
const At = ({ x, y, k = 1, rise = 40, children, scale = 1, style }: { x: number; y: number; k?: number; rise?: number; children: ReactNode; scale?: number; style?: CSSProperties }) => (
  <div className="abs" style={{ left: x, top: y + (1 - k) * rise, opacity: clamp(k * 1.4), transform: `scale(${scale})`, transformOrigin: '0 0', ...style }}>{children}</div>
)
const Logo = ({ size, draw = 1 }: { size: number; draw?: number }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" style={{ display: 'block' }}>
    <path d="M8.5 23h23l-3.1 12.2A2.4 2.4 0 0 1 26 37H14a2.4 2.4 0 0 1-2.4-1.8Z" fill="var(--ink)" />
    <path d="M9 21.5a5.6 5.6 0 0 1 1.8-10.9 9.4 9.4 0 0 1 18.3-.2 5.6 5.6 0 0 1 2 11.1Z" fill="var(--berry)" />
    <path d="M26.3 17.7a6.4 6.4 0 1 1-.7-5.1" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" pathLength="1" strokeDasharray={`${Math.max(draw, 0.001)} 2`} />
    <path d="m27.9 9.9-.7 4.6-4.2-1.8Z" fill="#fff" opacity={draw > 0.96 ? 1 : 0} />
  </svg>
)
const Cupcake = ({ x, y, c }: { x: number; y: number; c: string }) => (
  <g transform={`translate(${x} ${y})`}><path d="M8 34h44l-6 30H14Z" fill="#a97f6a" /><path d="M6 34a13 13 0 0 1 6-24 19 19 0 0 1 36 0 13 13 0 0 1 6 24Z" fill={c} /><circle cx="30" cy="0" r="5" fill="#c8174f" /></g>
)
/** Nora's shop. The window is where the camera goes next. */
const Storefront = () => (
  <svg width="900" height="640" viewBox="0 0 900 640" style={{ display: 'block' }}>
    <rect x="40" y="70" width="820" height="570" rx="14" fill="#fff" />
    <rect x="40" y="70" width="820" height="104" rx="14" fill="#33141f" />
    <text x="450" y="139" textAnchor="middle" fontSize="50" fontWeight="800" fill="#fff" fontFamily="Rethink Sans Variable" letterSpacing="-1">Marigold Bakery</text>
    <rect x="96" y="290" width="470" height="250" rx="10" fill="#ffeef2" stroke="#33141f" strokeWidth="9" />
    <rect x="96" y="466" width="470" height="12" fill="#33141f" />
    {[0, 1, 2, 3, 4].map((i) => <Cupcake key={i} x={122 + i * 86} y={402} c={['#ffc9d6', '#ffe28a', '#f7a8bc', '#fff', '#ffc9d6'][i]} />)}
    <rect x="628" y="290" width="176" height="350" rx="10" fill="#c8174f" />
    <rect x="654" y="318" width="124" height="150" rx="8" fill="#ffeef2" />
    <circle cx="776" cy="514" r="10" fill="#ffe28a" />
    {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${20 + i * 86} 174h86v62a43 43 0 0 1-86 0Z`} fill={i % 2 ? '#fff' : '#c8174f'} stroke="#33141f" strokeWidth="5" />)}
    <rect x="0" y="632" width="900" height="8" rx="4" fill="#33141f" />
  </svg>
)
const icons = {
  oven: <><rect x="14" y="14" width="92" height="92" rx="12" fill="#33141f" /><rect x="26" y="46" width="68" height="46" rx="6" fill="#ffe28a" /><path d="M40 82c0-12 9-12 9-24 9 6 7 13 11 16 2-4 2-8 1-12 10 6 13 20 6 26" fill="#c8174f" /><circle cx="34" cy="30" r="6" fill="#fff" /><circle cx="54" cy="30" r="6" fill="#fff" /><circle cx="74" cy="30" r="6" fill="#fff" /></>,
  butter: <><path d="M12 72h96v10a14 14 0 0 1-14 14H26a14 14 0 0 1-14-14Z" fill="#33141f" /><path d="M26 40h62l10 10v22H26Z" fill="#ffe28a" /><path d="M26 40h62l10 10H36Z" fill="#fff0b8" /><path d="M58 50v22" stroke="#33141f" strokeWidth="4" /></>,
  money: <><circle cx="60" cy="60" r="46" fill="#ffe28a" stroke="#33141f" strokeWidth="8" /><path d="M75 46c-3-6-9-8-15-8-9 0-15 4-15 11 0 15 31 6 31 22 0 7-7 11-16 11-7 0-14-3-16-10M60 30v60" fill="none" stroke="#33141f" strokeWidth="7" strokeLinecap="round" /></>,
}
const Icon = ({ name, size = 170 }: { name: keyof typeof icons; size?: number }) => <svg width={size} height={size} viewBox="0 0 120 120" style={{ flex: 'none', display: 'block' }}>{icons[name]}</svg>

/* Who this is for, and what goes wrong. */
const texts: [string, number, number, boolean][] = [
  ['4 cakes by Friday, please?', 60, 330, false],
  ['200 cookies tomorrow?', 1420, 330, true],
  ['Is Sunday too late?', 130, 540, true],
  ['Two dozen for my office!', 1390, 540, false],
  ['60 cupcakes for Saturday', 60, 750, false],
]
function Shop({ t }: { t: number }) {
  if (t > T.problem + 0.6) return null
  const k = go(t, T.shop, 0.7)
  const zoom = go(t, T.zoom, 0.8)
  return (
    <div className="fill">
      <div className="abs" style={{ left: 510, top: 330 + (1 - k) * 90, opacity: clamp(k * 1.5), transform: `scale(${mix(0.86, 7.5, zoom)})`, transformOrigin: '331px 370px' }}><Storefront /></div>
      {texts.map(([text, x, y, alt], i) => {
        const p = go(t, T.bubbles[i], 0.5)
        return p > 0 && <At key={text} x={x} y={y} k={p * (1 - go(t, T.zoom - 0.1, 0.35))}><div className={alt ? 'msg alt' : 'msg'}>{text}</div></At>
      })}
      <div className="fill" style={{ background: '#fff', opacity: go(t, T.zoom + 0.35, 0.4) }} />
      <Line t={t} from={T.shop + 0.1} to={T.texts}>Nora runs a small bakery.</Line>
      <Line t={t} from={T.texts} to={T.zoom + 0.2}>Customers text her requests all day.</Line>
    </div>
  )
}
const questions: [keyof typeof icons, string][] = [['oven', 'Is the oven free?'], ['butter', 'Are there enough ingredients?'], ['money', 'Will it make any money?']]
function Problem({ t }: { t: number }) {
  if (t < T.problem || t > T.name + 1) return null
  const merge = go(t, T.merge, 0.7)
  return (
    <div className="fill">
      <div className="fill" style={{ background: '#fff', opacity: 1 - go(t, T.merge + 0.15, 0.5) }} />
      <Line t={t} from={T.problem + 0.1} to={T.merge + 0.3}>Before saying yes, she has to check three things.</Line>
      {questions.map(([icon, text], i) => {
        const x = 180 + i * 540
        const k = go(t, T.questions[i], 0.55)
        return k > 0 && <div key={icon} className="abs" style={{ left: mix(x, 720, merge), top: 340 + (1 - k) * 50, opacity: k * (1 - go(t, T.merge + 0.3, 0.35)), transform: `scale(${mix(1, 0.4, merge)})` }}><div className="card question"><Icon name={icon} /><b>{text}</b></div></div>
      })}
    </div>
  )
}
/* What Agenda is, said once, in full. The mark then moves to its corner and stays there. */
function Name({ t }: { t: number }) {
  if (t < T.name - 0.4 || t > T.close + 0.4) return null
  const k = go(t, T.name - 0.1, 0.6)
  const dock = go(t, T.example - 0.3, 0.8)
  const out = go(t, T.close - 0.2, 0.4)
  return (
    <div className="fill">
      <div className="abs" style={{ left: mix(589, 72, dock), top: mix(330, 52, dock), display: 'flex', alignItems: 'center', gap: 34, opacity: k * (1 - out), transform: `scale(${mix(mix(0.9, 1, k), 0.34, dock)})`, transformOrigin: '0 0' }}>
        <Logo size={180} draw={go(t, T.name + 0.1, 0.8)} /><div className="word">Agenda</div>
      </div>
      <Line t={t} from={T.promise} to={T.example - 0.1} y={590} sub="It checks all three, replies, and follows the order until it’s paid." subAt={T.promise2}>An order assistant for small businesses.</Line>
    </div>
  )
}

/* One order, start to finish. The rail says where we are. */
const steps: [string, number][] = [['Read', T.read], ['Check', T.oven], ['Choose', T.choose], ['Reply', T.reply], ['Fix problems', T.cancel], ['Get paid', T.paid]]
function Rail({ t }: { t: number }) {
  if (t < T.example || t > T.close + 0.4) return null
  const now = steps.filter(([, at]) => t >= at).length - 1
  return (
    <div className="rail" style={{ opacity: go(t, T.example + 0.3) * (1 - go(t, T.close - 0.2, 0.4)) }}>
      {steps.map(([name], i) => (
        <div key={name} className={i < now ? 'past' : i === now ? 'now' : ''} style={{ '--done': `${i < steps.length - 1 ? go(t, steps[i + 1][1], 0.8) * 100 : 0}%` } as CSSProperties}><u /><i />{name}</div>
      ))}
    </div>
  )
}
/** Steps always travel the same way: the finished one leaves left, the next arrives from the right. */
const Step = ({ t, from, to, children }: { t: number; from: number; to: number; children: ReactNode }) => {
  if (t < from - 0.1 || t > to + 0.7) return null
  const a = go(t, from, 0.7)
  const b = go(t, to, 0.7)
  return <div className="fill" style={{ transform: `translateX(${(1 - a) * 1920 - b * 1920}px)` }}>{children}</div>
}
function Read({ t }: { t: number }) {
  if (t < T.example || t > T.oven + 0.7) return null
  const k = go(t, T.example + 0.2)
  const up = go(t, T.read + 0.4, 0.6)
  const facts = [['What', 'Cupcakes'], ['How many', String(order.request.qty)], ['When', 'Saturday']]
  return (
    <div className="fill" style={{ transform: `translateX(${-go(t, T.oven, 0.7) * 1920}px)` }}>
      <Line t={t} from={T.read} to={T.oven + 0.7}>First, it reads the request.</Line>
      <div className="msg abs" style={{ left: '50%', top: mix(480, 330, up) + (1 - k) * 60, opacity: k, transform: `translateX(-50%) scale(${mix(1.5, 1.25, up)})` }}>60 cupcakes for Saturday</div>
      {facts.map(([name, value], i) => {
        const f = go(t, T.facts[i], 0.5)
        return f > 0 && <At key={name} x={290 + i * 460} y={530} k={f} rise={-70}><div className="card fact"><span>{name}</span><b>{value}</b></div></At>
      })}
    </div>
  )
}
const days = [['2026-06-12', 'Friday'], ['2026-06-13', 'Saturday'], ['2026-06-14', 'Sunday']]
const H = 420
const TOP = 425
const px = (minutes: number) => (minutes / ovenMinutes) * H
const colX = (i: number) => 440 + i * 370
function Oven({ t }: { t: number }) {
  const need = px(best.oven)
  const rest = (i: number) => TOP + H - px(opening.oven[days[i][0]]) - need
  const arrive = go(t, T.oven + 0.9, 0.6)
  const lower = go(t, T.friday + 0.1, 0.7)
  const move = go(t, T.saturday + 0.15, 0.9)
  const y = mix(mix(262, rest(0), lower), rest(1), move) - Math.sin(move * Math.PI) * 60
  return (
    <Step t={t} from={T.oven} to={T.rest}>
      <Line t={t} from={T.oven} to={T.friday}>Saturday’s cupcakes get baked on Friday.</Line>
      <Line t={t} from={T.friday} to={T.saturday}>But Friday’s oven is almost full.</Line>
      <Line t={t} from={T.saturday} to={T.rest + 0.7}>Saturday has room, so they’d be ready Sunday.</Line>
      {days.map(([d, name], i) => (
        <div key={d} className="col abs" style={{ left: colX(i), top: TOP }}><div className="shell"><div className="fillup" style={{ height: px(opening.oven[d]) * go(t, T.oven + 0.3 + i * 0.1, 0.7) }} /></div><h3>{name}</h3></div>
      ))}
      <At x={colX(0) - 330} y={TOP + H - 104} k={go(t, T.oven + 0.7)}><div className="sub" style={{ position: 'static', fontSize: 32, textAlign: 'right', width: 300 }}>Already booked</div></At>
      <div className="block abs" style={{ left: mix(colX(0), colX(1), move), top: y, height: need, opacity: arrive }}>60 cupcakes</div>
      <At x={colX(0) - 232} y={rest(0) + 26} k={show(t, T.friday + 0.75, T.saturday + 0.2)}><div className="tag">Doesn’t fit</div></At>
      <At x={colX(2) + 16} y={TOP + 26} k={go(t, T.saturday + 1.1)}><div className="tag">Ready for pickup</div></At>
    </Step>
  )
}
function Rest({ t }: { t: number }) {
  const cards: [keyof typeof icons, string, string][] = [
    ['butter', 'Short on butter', `A delivery fixes that for ${money(first.cost)}.`],
    ['money', 'The bank stays safe', `Above Nora’s ${money(rules.cashFloor)} minimum.`],
  ]
  return (
    <Step t={t} from={T.rest} to={T.choose}>
      <Line t={t} from={T.rest} to={T.choose + 0.7}>Next, the ingredients and the money.</Line>
      {cards.map(([icon, title, text], i) => <At key={icon} x={290 + i * 700} y={400} k={go(t, T.restCards[i])}><div className="card finding"><Icon name={icon} size={120} /><div><b>{title}</b><p>{text}</p></div></div></At>)}
    </Step>
  )
}
function Choose({ t }: { t: number }) {
  const names: Record<string, string> = { kitchen: 'Saturday, renting an oven', priced: `Saturday, charging ${money(order.options.find((o) => o.key === 'priced')!.price)}`, later: 'Sunday, at the usual price', smaller: 'Saturday, but only 24' }
  const pick = go(t, T.pick, 0.5)
  return (
    <Step t={t} from={T.choose} to={T.reply}>
      <Line t={t} from={T.choose} to={T.pick} sub="Here’s what Nora would keep.">It compares every way to say yes.</Line>
      <Line t={t} from={T.pick} to={T.reply + 0.7}>Sunday leaves Nora the most.</Line>
      {order.options.map((x, i) => {
        const k = go(t, T.rows[i], 0.5)
        const win = i === order.quoted
        return (
          <At key={x.key} x={230} y={308 + i * 136} k={k} style={{ opacity: k * (win ? 1 : 1 - pick * 0.6) }}>
            <div className="way" style={win ? { boxShadow: `0 0 0 ${pick * 7}px var(--berry)` } : {}}>
              <b>{names[x.key]}</b><div className="track"><i style={{ width: `${(x.profit / best.profit) * 100 * go(t, T.rows[i] + 0.2, 0.7)}%` }} /></div><strong>{money(x.profit)}</strong>
            </div>
          </At>
        )
      })}
    </Step>
  )
}
function Reply({ t }: { t: number }) {
  const n = t < T.typing ? 1 : t < T.offer ? 2 : t < T.click + 0.2 ? quotedAt : paidAt
  const since = [T.reply, T.typing, T.offer, T.click + 0.2].filter((x) => t >= x).pop() ?? T.reply
  const hand = go(t, T.click - 0.8, 0.7)
  const press = t > T.click && t < T.click + 0.18 ? 0.86 : 1
  const text: CSSProperties = { left: 1010, right: 'auto', textAlign: 'left' }
  const say = (from: number, to: number, a: string, b: string, then = from) => (
    <div className="abs" style={{ left: 930, top: 420, width: 900, opacity: show(t, from, to), transform: `translateY(${(1 - go(t, from)) * 18}px)` }}>
      <div style={{ ...text, fontSize: 70, fontWeight: 700, letterSpacing: '-0.022em', lineHeight: 1.12 }}>{a}</div>
      <div style={{ fontSize: 38, color: 'var(--soft)', marginTop: 24, lineHeight: 1.35, opacity: go(t, then, 0.4) }}>{b}</div>
    </div>
  )
  return (
    <Step t={t} from={T.reply} to={T.cancel}>
      <At x={390} y={92} scale={1.32}><div className="fresh" style={{ width: 350, '--in': go(t, since, 0.35) } as CSSProperties}><Phone thread={threadFor(log.slice(0, n), 'you')} send={() => {}} note="The customer’s phone" readOnly={false} /></div></At>
      {say(T.reply + 0.2, T.deposit, 'It replies with that offer.', 'Nora didn’t have to type a word.')}
      {say(T.deposit, T.cancel + 0.7, 'The customer pays a deposit.', 'Now it’s a confirmed order.', T.click + 0.35)}
      {hand > 0 && <svg className="abs" width="56" height="64" viewBox="0 0 26 30" style={{ left: mix(960, 640, hand), top: mix(900, 500, hand), transform: `scale(${press})`, transformOrigin: '0 0', opacity: clamp(hand * 3) * (1 - go(t, T.click + 0.5, 0.4)) }}><path d="M2 2v22l6-5.4 4 9 4.4-2-4-8.7H21Z" fill="var(--ink)" stroke="#fff" strokeWidth="2" strokeLinejoin="round" /></svg>}
    </Step>
  )
}
function Fix({ t }: { t: number }) {
  const stamp = go(t, T.stamp, 0.35)
  const swap = go(t, T.swap + 0.1, 0.7)
  const toLimit = go(t, T.limit, 0.5)
  const fill = go(t, T.limit + 0.4, 0.8)
  const over = go(t, T.ask, 0.8)
  const scale = 1280 / 80_00
  const amount = mix(second.cost * fill, 66_00, over)
  const passed = amount > limit
  return (
    <Step t={t} from={T.cancel} to={T.paid}>
      <Line t={t} from={T.cancel} to={T.swap}>Then the delivery is cancelled.</Line>
      <Line t={t} from={T.swap} to={T.limit}>Agenda finds another supplier.</Line>
      <Line t={t} from={T.limit} to={T.paid + 0.7}>Under her limit, it goes ahead. Over it, it asks.</Line>
      {toLimit < 1 && <div className="fill" style={{ opacity: 1 - toLimit, transform: `translateY(${-toLimit * 60}px)` }}>
        <div className="abs" style={{ left: mix(650, 290, swap), top: 400, opacity: 1 - swap * 0.45 }}>
          <div className="card supply"><span>Butter, flour and eggs</span><b>{suppliers[first.supplier].name}</b><em>{money(first.cost)}</em></div>
          <div className="stamp abs" style={{ left: 250, top: 150, opacity: stamp, transform: `rotate(-7deg) scale(${mix(1.35, 1, stamp)})` }}>Cancelled</div>
        </div>
        {swap > 0 && <At x={1010} y={400} k={swap}><div className="card supply"><span>Same ingredients, delivered today</span><b>{suppliers[second.supplier].name}</b><em>{money(second.cost)}</em></div></At>}
      </div>}
      {toLimit > 0 && <div className="fill" style={{ opacity: toLimit }}>
        <div className="gauge abs" style={{ left: 320, top: 520 }}><div style={{ height: '100%', width: amount * scale, background: passed ? 'var(--berry)' : 'var(--mint)' }} /></div>
        <div className="abs" style={{ left: 320 + limit * scale - 4, top: 478, width: 8, height: 168, borderRadius: 4, background: 'var(--ink)' }} />
        <div className="abs" style={{ left: 320 + limit * scale, top: 662, transform: 'translateX(-50%)', fontSize: 36, fontWeight: 700, whiteSpace: 'nowrap' }}>Nora’s limit: {money(limit)} an order</div>
        <div className="abs" style={{ left: 320, top: 440, fontSize: 40, fontWeight: 700, opacity: fill * (1 - go(t, T.ask, 0.3)) }}>{money(second.cost)} to replace the delivery</div>
        <At x={1160} y={350} k={go(t, T.ask + 0.6)}><div className="tag" style={{ fontSize: 38, padding: '18px 34px' }}>Nora, is this okay?</div></At>
      </div>}
    </Step>
  )
}
function Paid({ t }: { t: number }) {
  const rows = [[count('cupcake', best.qty), 'Picked up Sunday'], ['Customer paid', money(best.price)], ['Nora keeps', money(kept)]]
  return (
    <Step t={t} from={T.paid} to={T.close + 20}>
      <div style={{ opacity: 1 - go(t, T.close - 0.2, 0.4) }}>
        <Line t={t} from={T.paid} to={T.close}>The order is picked up and paid for.</Line>
        <div className="card total abs" style={{ left: 580, top: 340 }}>
          {rows.map(([a, b], i) => <div key={a} style={{ opacity: go(t, T.paid + 0.45 + i * 0.25, 0.4) }}><span>{a}</span><b>{b}</b></div>)}
        </div>
        <div className="abs" style={{ left: 1298, top: 302, transform: `scale(${go(t, T.paid + 1.3, 0.35) * 4.2})` }}><Tick ok /></div>
      </div>
    </Step>
  )
}
function Close({ t }: { t: number }) {
  if (t < T.close) return null
  const k = go(t, T.close + 0.05)
  return (
    <div className="fill">
      <div className="abs" style={{ left: 0, right: 0, top: 290, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 34, opacity: k, transform: `scale(${mix(0.94, 1, k)})` }}><Logo size={180} draw={go(t, T.close + 0.2, 0.8)} /><div className="word">Agenda</div></div>
      <div className="line" style={{ top: 540, opacity: go(t, T.close + 0.4) }}>Knows when to say yes.</div>
      <div className="line" style={{ top: 730, fontSize: 46, opacity: go(t, T.close + 0.8) }}>Rishitha Muddana</div>
    </div>
  )
}

const Film = ({ t }: { t: number }) => (
  <div className="frame">
    <Read t={t} /><Oven t={t} /><Rest t={t} /><Choose t={t} /><Reply t={t} /><Fix t={t} /><Paid t={t} />
    <Shop t={t} /><Problem t={t} /><Name t={t} /><Rail t={t} /><Close t={t} />
  </div>
)
const root = createRoot(document.getElementById('film')!)
const seek = (t: number) => flushSync(() => root.render(<Film t={t} />))
Object.assign(window, { seek })
seek(0)
