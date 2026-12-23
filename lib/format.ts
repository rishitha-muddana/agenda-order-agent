import { items, products } from './shop'
import type { Day, Item, ProductId } from './types'

const utc = (d: Day) => new Date(d + 'T00:00:00Z')
export const addDays = (d: Day, n: number): Day => {
  const t = utc(d)
  t.setUTCDate(t.getUTCDate() + n)
  return t.toISOString().slice(0, 10)
}
export const daysBetween = (a: Day, b: Day) => Math.round((utc(b).getTime() - utc(a).getTime()) / 86_400_000)
const show = (d: Day, o: Intl.DateTimeFormatOptions) => utc(d).toLocaleDateString('en-US', { timeZone: 'UTC', ...o })
export const weekday = (d: Day) => show(d, { weekday: 'long' })
export const shortDay = (d: Day) => show(d, { weekday: 'short' })
export const dateLabel = (d: Day) => show(d, { month: 'long', day: 'numeric' })
export const when = (d: Day, today: Day) => {
  const n = daysBetween(today, d)
  return n === 0 ? 'today' : n > 0 && n < 7 ? weekday(d) : `${shortDay(d)}, ${dateLabel(d)}`
}
export const money = (cents: number) => {
  const v = Math.abs(cents)
  const whole = Math.floor(v / 100).toLocaleString('en-US')
  return `${cents < 0 ? '−' : ''}$${whole}${v % 100 ? '.' + String(v % 100).padStart(2, '0') : ''}`
}
export const percent = (n: number) => `${Math.round(n * 100)}%`
export const count = (p: ProductId, qty: number) => `${qty} ${qty === 1 ? products[p].one : products[p].many}`
export const amount = (i: Item, n: number) =>
  items[i].unit === 'g' ? (n >= 1000 ? `${+(n / 1000).toFixed(1)} kg ${i}` : `${n} g ${i}`) : `${n} ${i}`
export const list = (parts: string[]) =>
  parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
