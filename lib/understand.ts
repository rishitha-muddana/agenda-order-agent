import { addDays } from './format'
import { products } from './shop'
import type { Day, ProductId, Reading } from './types'

const words: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50,
  sixty: 60, seventy: 70, eighty: 80, ninety: 90,
}
const spelled = Object.keys(words).join('|')
const num = `(\\d{1,7}|${spelled})`
const value = (s: string) => words[s] ?? Number(s)
const about = '(?:about |around |up to |roughly |maybe )?'
const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const weekday = '(sun|mon|tue|wed|thu|fri|sat)(?:day|sday|nesday|rsday|urday|s|rs|r|ur)?\\b'
const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const month = `(${months.join('|')}|sept|${months.map((x) => x.slice(0, 3)).join('|')})\\b\\.?`
const date = '(3[01]|[12]\\d|0?[1-9])'

/** Every way to write a number becomes digits: "1,000", "two hundred and fifty", "2 and a half dozen". */
function digits(text: string) {
  return text
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/\b(\d+)k\b/g, '$1000')
    .replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -](one|two|three|four|five|six|seven|eight|nine)\b/g, (_, a, b) => String(words[a] + words[b]))
    .replace(new RegExp(`\\b(?:(a|\\d{1,2}|${spelled}) )?hundred(?:(?: and)? (\\d{1,2}|${spelled})\\b)?`, 'g'), (_, a, b) => String((a && a !== 'a' ? value(a) : 1) * 100 + (b ? value(b) : 0)))
    .replace(new RegExp(`\\b(?:(a|\\d{1,3}|${spelled}) )?thousand(?:(?: and)? (\\d{1,3}|${spelled})\\b)?`, 'g'), (_, a, b) => String((a && a !== 'a' ? value(a) : 1) * 1000 + (b ? value(b) : 0)))
    .replace(/\b(?:1\/2|half) (?:a )?dozen\b/g, (all, at: number, whole: string) => (/ and (a )?$/.test(whole.slice(0, at)) ? all : '6'))
    .replace(new RegExp(`\\b(?:(a|${num}) )(?:and (?:a )?half|1\\/2) dozens?\\b`, 'g'), (_, a) => String((a === 'a' ? 1 : value(a)) * 12 + 6))
    .replace(/\b(\d+)\.5 dozens?\b/g, (_, a) => String(Number(a) * 12 + 6))
    .replace(/\b(?:a )?(?:few|several) dozens?\b/g, ' ') // too vague to be a number, so it gets asked
    .replace(new RegExp(`\\b(?:(a couple(?: of)?|couple(?: of)?|a|${num}) )?dozens?\\b( and a half\\b)?`, 'g'), (_, a: string | undefined, _n, half) => String((!a || a === 'a' ? 1 : a.includes('couple') ? 2 : value(a)) * 12 + (half ? 6 : 0)))
    .replace(/\ba couple(?: of)?(?=(?: [a-z]+){0,2} (?:cup ?cakes|cakes|cookies)\b)/g, '2')
}

/** Numbers that describe something else: money, ages, layers and sizes. */
const aside = (text: string) =>
  text
    .replace(/\$ ?\d+(\.\d+)?|\b\d+(\.\d+)? ?(dollars?|bucks|usd)\b/g, ' ')
    .replace(new RegExp(`\\b${num}[ -]?(?:years?|yrs?|months?)[ -]olds?\\b|\\b${num} ?(?:yo|y\\/o)\\b|\\b${num}[ -]years?\\b(?! from)`, 'g'), ' ')
    .replace(new RegExp(`\\b(?:turn(?:s|ed|ing)?|age|aged|number|sweet) ${num}\\b`, 'g'), ' ')
    .replace(new RegExp(`\\b(?:he|she|who)(?:['’]s| is| will be) ${num}\\b`, 'g'), ' ')
    .replace(new RegExp(`\\b${num}[ -]?(?:tiers?|tiered|layers?|layered|inch(?:es)?|cm|kg|lbs?|pounds?|foot|ft)\\b|\\b${num} ?"`, 'g'), ' ')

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
const comingWeekday = (name: string, today: Day) => {
  const now = new Date(today + 'T00:00:00Z').getUTCDay()
  return addDays(today, (dayNames.findIndex((x) => x.startsWith(name)) - now + 7) % 7 || 7)
}

function findDay(text: string, today: Day): { due?: Day; rest: string } {
  const cut = (match: RegExpMatchArray, due: Day | null) => ({ due: due ?? undefined, rest: text.replace(match[0], ' ') })
  const dated = (m: number, d: number, year?: string) => (year ? calendar(year.length === 2 ? 2000 + Number(year) : Number(year), m, d) : upcoming(m, d, today))
  const monthOf = (name: string) => months.findIndex((x) => x.startsWith(name.slice(0, 3))) + 1
  const many = (n: string) => (n === 'a' ? 1 : value(n))
  let m = text.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/)
  if (m) return cut(m, calendar(Number(m[1]), Number(m[2]), Number(m[3])))
  m = text.match(/\b(?:the )?day after (?:tomorrow|tmrw)\b/)
  if (m) return cut(m, addDays(today, 2))
  m = text.match(new RegExp(`\\b(a|${num}) weeks? from (?:(today|now)|(tomorrow)|(?:this |next )?${weekday})`))
  if (m) return cut(m, addDays(m[3] ? today : m[4] ? addDays(today, 1) : comingWeekday(m[5], today), 7 * many(m[1])))
  m = text.match(new RegExp(`\\b(?:in|within) (a|${num}) (day|week)s?\\b|\\b(a|${num}) (day)s? from (?:now|today)\\b`))
  if (m) return cut(m, addDays(today, many(m[1] ?? m[4]) * ((m[3] ?? m[6]) === 'week' ? 7 : 1)))
  m = text.match(/\b(tomorrow|tmrw)\b/)
  if (m) return cut(m, addDays(today, 1))
  // "20 June", but not the 24 in "24 June 20"
  m = text.match(new RegExp(`\\b(?:the )?${date}(?:st|nd|rd|th)?(?: of)? ${month}(?! ?${date}\\b)(?:,? (\\d{4})\\b)?`))
  if (m) return cut(m, dated(monthOf(m[2]), Number(m[1]), m[4]))
  m = text.match(new RegExp(`\\b${month} (?:the )?${date}(?:st|nd|rd|th)?\\b(?:,? (20\\d\\d)\\b)?`))
  if (m) return cut(m, dated(monthOf(m[1]), Number(m[2]), m[3]))
  m = text.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/)
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])]
    return cut(m, a > 12 ? dated(b, a, m[3]) : dated(a, b, m[3]))
  }
  m = text.match(/\b(?:on |for |by )?the (\d{1,2})(st|nd|rd|th)\b/)
  if (m) {
    const now = Number(today.slice(5, 7))
    const same = calendar(Number(today.slice(0, 4)), now, Number(m[1]))
    return cut(m, same && same >= today ? same : upcoming((now % 12) + 1, Number(m[1]), today))
  }
  m = text.match(new RegExp(`(?<!the )\\b(?:next )?${weekday}`))
  if (m) return cut(m, comingWeekday(m[1], today))
  m = text.match(/\b(today|tonight)\b/)
  if (m) return cut(m, today)
  return { rest: text }
}

const clock = new RegExp(
  `\\b\\d{1,2}:\\d{2}(?: ?[ap]\\.?m\\b\\.?)?|\\b\\d{1,2} ?(?:[ap]\\.?m\\b\\.?|o['’]?clock\\b)|\\b(?:at|by|before|until|till) ${about}(?:\\d{1,2}|${spelled})\\b(?! ?(?:cup ?cakes?|cookies?|cakes?|people|guests))`,
  'g',
)
const kinds: [ProductId, RegExp][] = [['cupcake', /\bcup ?cakes?\b/], ['cookie', /\bcookies?\b/], ['cake', /(?<!cup )\bcakes?\b/]]

/**
 * Reads an order without a model. It only ever returns a product, a quantity and a day.
 * Prices, dates we can meet and promises are decided elsewhere.
 */
export function understand(input: string, today: Day): Reading {
  const { due, rest } = findDay(aside(digits(input.toLowerCase())), today)
  // "Her 5th birthday" and "a party of 30" describe the event. Keep them out of the quantity.
  let text = rest.replace(clock, ' ').replace(/\b\d{1,3}(st|nd|rd|th)\b/g, ' ')

  // Two things in one message: read the first, and say that there was more.
  const found = kinds.map(([id, name]) => ({ id, at: text.search(name) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at)
  const product = found[0]?.id
  const also = found[1]?.id
  if (also) text = text.slice(0, found[1].at).replace(new RegExp(`(?:\\band\\b|\\bplus\\b|[,&+])(?!.*(?:\\band\\b|\\bplus\\b|[,&+])).*$`), ' ')

  const crowd = 'people|guests|kids|adults|children|students|friends|persons|coworkers|colleagues'
  const guests =
    text.match(new RegExp(`\\b(?:(?:for|feeds?|feeding|serves?|serving) )?(?:a )?(?:party|group|class|crowd|team|family|office) of ${about}${num}\\b|\\b(?:(?:for|feeds?|feeding|serves?|serving) )?${about}${num} (?:${crowd})\\b`)) ??
    (product === 'cake' ? text.match(new RegExp(`\\b(?:for|feeds?|feeding|serves?|serving) ${about}${num}\\b(?! (?:[a-z]+ )?cakes?\\b)`)) : null)
  if (guests) text = text.replace(guests[0], ' ')

  let qty: number | undefined
  const boxes = text.match(new RegExp(`\\b(a|${num}) box(?:es)?\\b`))
  // The number next to the product counts first: "2 of us would like 24 cookies"
  const next = [...text.matchAll(new RegExp(`\\b${num}\\b(?=(?: [a-z'’-]+){0,3} (?:cup ?cakes?|cookies?|cakes?)\\b)`, 'g'))].pop()
  const plain = next ?? text.match(new RegExp(`\\b${num}\\b`))
  if (boxes && product) qty = (boxes[1] === 'a' ? 1 : value(boxes[1])) * products[product].batch
  else if (plain) qty = value(plain[1])
  else if (product === 'cake' && /\b(a|an|the|my|her|his|our|birthday|wedding)\b/.test(text)) qty = 1
  else if (guests && product && product !== 'cake') qty = value(guests[1] ?? guests[2])
  return { ...(product && { product }), ...(qty && qty > 0 && { qty }), ...(due && { due }), ...(also && { also }) }
}
