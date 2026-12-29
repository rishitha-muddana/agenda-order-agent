import { addDays } from './format'
import type { Day, Draft, ProductId } from './types'

const words: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100,
}
const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const below100 = Object.keys(words).filter((w) => words[w] < 100).join('|')
const num = `(\\d{1,4}|${Object.keys(words).join('|')})`

const calendar = (y: number, m: number, d: number): Day | null => {
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null
}
/** A month and day without a year means the next time that date comes round. */
const upcoming = (m: number, d: number, today: Day) => {
  const y = Number(today.slice(0, 4))
  const day = calendar(y, m, d)
  return day && day < today ? calendar(y + 1, m, d) : day
}

function findDay(text: string, today: Day): { due?: Day; rest: string } {
  const cut = (match: RegExpMatchArray, due: Day | null) => ({ due: due ?? undefined, rest: text.replace(match[0], ' ') })
  let m = text.match(/\b(today|tonight)\b/)
  if (m) return cut(m, today)
  m = text.match(/\b(tomorrow|tmrw)\b/)
  if (m) return cut(m, addDays(today, 1))
  m = text.match(new RegExp(`\\b(${months.join('|')}|sept|${months.map((x) => x.slice(0, 3)).join('|')})\\.? (\\d{1,2})(st|nd|rd|th)?\\b`))
  if (m) return cut(m, upcoming(months.findIndex((x) => x.startsWith(m![1].slice(0, 3))) + 1, Number(m[2]), today))
  m = text.match(/\b(\d{1,2})\/(\d{1,2})\b/)
  if (m) return cut(m, upcoming(Number(m[1]), Number(m[2]), today))
  m = text.match(/\b(?:on |for |by )?the (\d{1,2})(st|nd|rd|th)\b/)
  if (m) {
    const month = Number(today.slice(5, 7))
    const same = calendar(Number(today.slice(0, 4)), month, Number(m[1]))
    return cut(m, same && same >= today ? same : upcoming((month % 12) + 1, Number(m[1]), today))
  }
  m = text.match(new RegExp(`(?<!the )\\b(?:(next) )?(${dayNames.map((x) => x.slice(0, 3)).join('|')})(day|sday|nesday|rsday|urday|s|rs|ur)?\\b`))
  if (m) {
    const now = new Date(today + 'T00:00:00Z').getUTCDay()
    const target = dayNames.findIndex((x) => x.startsWith(m![2]))
    return cut(m, addDays(today, (target - now + 7) % 7 || 7))
  }
  return { rest: text }
}

/**
 * Reads an order without a model. It only ever returns a product, a quantity and a day.
 * Prices, dates we can meet and promises are decided elsewhere.
 */
export function understand(input: string, today: Day): Draft {
  const joined = input
    .toLowerCase()
    .replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -](one|two|three|four|five|six|seven|eight|nine)\b/g, (_, a, b) =>
      String(words[a] + words[b]),
    )
    .replace(new RegExp(`\\b(a|${below100}) hundred(?: and)?(?: (\\d{1,2}|${below100}))?\\b`, 'g'), (_, a, b) =>
      String((words[a] ?? 1) * 100 + (b ? words[b] ?? Number(b) : 0)),
    )
  const { due, rest } = findDay(joined, today)
  // "Her 5th birthday" and "a party of 30" describe the event. Keep them out of the quantity.
  let text = rest.replace(/\b\d{1,3}(st|nd|rd|th)\b/g, ' ')
  const guests = text.match(new RegExp(`\\b(?:for|party of|feeds?|serves?) (?:about |around )?${num} (?:people|guests|kids|adults)\\b|\\bparty of ${num}\\b`))
  if (guests) text = text.replace(guests[0], ' ')

  const product: ProductId | undefined = /cup ?cakes?/.test(text) ? 'cupcake' : /cookies?/.test(text) ? 'cookie' : /\bcakes?\b/.test(text) ? 'cake' : undefined
  const value = (s: string) => words[s] ?? Number(s)
  let qty: number | undefined
  const half = text.match(/\bhalf (?:a )?dozen\b/)
  const dozen = text.match(new RegExp(`\\b(?:${num}|a|couple(?: of)?) dozen\\b`)) ?? text.match(/\bdozen\b/)
  const plain = text.match(new RegExp(`\\b${num}\\b`))
  if (half) qty = 6
  else if (dozen) qty = 12 * (dozen[1] ? value(dozen[1]) : dozen[0].startsWith('couple') ? 2 : 1)
  else if (plain) qty = value(plain[1])
  else if (product === 'cake' && /\b(a|an|the|my|her|his|birthday|wedding)\b/.test(text)) qty = 1
  else if (guests && product && product !== 'cake') qty = value(guests[1] ?? guests[2])
  return { ...(product && { product }), ...(qty && qty > 0 && { qty }), ...(due && { due }) }
}
