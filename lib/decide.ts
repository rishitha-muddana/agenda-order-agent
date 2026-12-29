import { addDays, amount, count, daysBetween, list, money, percent, weekday, when } from './format'
import { itemIds, items, kitchen, products, rules, suppliers } from './shop'
import { balance, deposit, forecast, freeStock, lowest, ovenLeft, without } from './state'
import type { Check, Day, Option, OptionKey, Order, Purchase, Request, State, Stock, SupplierId } from './types'

const batches = (r: Request) => Math.ceil(r.qty / products[r.product].batch)
export function needsFor(r: Request): Stock {
  const n = batches(r)
  const { recipe } = products[r.product]
  return { flour: recipe.flour * n, butter: recipe.butter * n, sugar: recipe.sugar * n, eggs: recipe.eggs * n }
}

/** Whole packs that cover whatever the shelf cannot. */
export function purchaseFor(needs: Stock, free: Stock, supplier: SupplierId, today: Day, id: string): Purchase | null {
  const { markup, delivery, days } = suppliers[supplier]
  const buy: Partial<Stock> = {}
  let cost = 0
  for (const i of itemIds) {
    const short = needs[i] - free[i]
    if (short <= 0) continue
    const packs = Math.ceil(short / items[i].pack)
    buy[i] = packs * items[i].pack
    cost += Math.round(packs * items[i].price * markup)
  }
  return cost ? { id, supplier, items: buy, cost: cost + delivery, arrives: addDays(today, days) } : null
}

/** What a new order can use. Something missing for another order is not this one's to buy. */
function onShelf(s: State, by: Day): Stock {
  const free = freeStock(s, by)
  for (const i of itemIds) free[i] = Math.max(0, free[i])
  return free
}

/** Whether an option can still be done. Another order can take the oven or the flour while this one waits for an answer. */
export function holds(s: State, o: Option): boolean {
  const free = onShelf(s, o.bakeDay)
  return (
    o.bakeDay >= s.day &&
    (o.kitchen > 0 || ovenLeft(s, o.bakeDay) >= o.oven) &&
    itemIds.every((i) => o.needs[i] <= free[i] + (o.buy?.items[i] ?? 0)) &&
    (!o.buy || addDays(s.day, suppliers[o.buy.supplier].days) <= o.bakeDay)
  )
}

/** Latest day we could bake this and still have it fresh, using our own oven. */
function bakeDay(s: State, r: Request, oven: number): Day | null {
  for (let back = 1; back <= products[r.product].keeps; back++) {
    const day = addDays(r.due, -back)
    if (day >= s.day && ovenLeft(s, day) >= oven) return day
  }
  return null
}

function build(s: State, asked: Request, r: Request, key: OptionKey, bake: Day, id: string, useKitchen = false, price?: number): Option {
  const p = products[r.product]
  const n = batches(r)
  const oven = n * p.oven
  const needs = needsFor(r)
  const buy = purchaseFor(needs, onShelf(s, bake), bake > s.day ? 'mill' : 'grocer', s.day, `${id}-supplies`)
  const fee = useKitchen ? Math.ceil(oven / kitchen.minutes) * kitchen.fee : 0
  const extras = fee + (buy ? suppliers[buy.supplier].delivery : 0)
  const markup = buy ? suppliers[buy.supplier].markup : 1
  const ingredients = Math.round(itemIds.reduce((sum, i) => sum + (needs[i] / items[i].pack) * items[i].price * markup, 0))
  const labor = Math.round((n * p.hands * rules.laborPerHour) / 60)
  const total = ingredients + labor + extras
  const list = r.qty * p.price
  // A raised price is rounded up to a whole dollar so the quote reads like a person wrote it.
  const charge = price ?? list
  const profit = charge - total
  const margin = profit / charge
  const spend = (buy?.cost ?? 0) + fee
  const terms = { price: charge } as Option
  const low = lowest(
    forecast(s, [
      { day: s.day, amount: deposit(terms) - spend, text: 'Deposit, less costs' },
      { day: addDays(r.due, 1), amount: balance(terms), text: 'Balance' },
    ]),
  ).balance
  const problem =
    margin < rules.minMargin
      ? `Keeps ${percent(margin)}. Your minimum is ${percent(rules.minMargin)}.`
      : low < rules.cashFloor
        ? `Leaves ${money(low)} in the bank. Your floor is ${money(rules.cashFloor)}.`
        : null
  const late = daysBetween(asked.due, r.due) * rules.perDayLate
  const less = (1 - r.qty / asked.qty) * 100 * rules.perPercentSmaller
  const dearer = (charge - list) * rules.priceRiseWeight
  return {
    key, qty: r.qty, due: r.due, bakeDay: bake, price: charge, oven, needs, kitchen: fee, buy,
    cost: { ingredients, labor, extras }, profit, margin, low, spend, passes: !problem, problem,
    score: Math.round(profit - late - less - dearer),
  }
}

export const needsOk = (s: State, o: Option) => o.spend > s.limit

export function decide(s: State, order: Pick<Order, 'id' | 'request'>) {
  const asked = order.request
  const p = products[asked.product]
  const oven = batches(asked) * p.oven
  const options: Option[] = []
  const direct = bakeDay(s, asked, oven)
  const eve = addDays(asked.due, -1)

  if (direct) options.push(build(s, asked, asked, 'asked', direct, order.id))
  else if (eve >= s.day) {
    const rented = build(s, asked, asked, 'kitchen', eve, order.id, true)
    options.push(rented)
    if (rented.margin < rules.minMargin) {
      const total = rented.price - rented.profit
      const price = Math.ceil(total / (1 - rules.minMargin) / 100) * 100
      options.push(build(s, asked, asked, 'priced', eve, order.id, true, price))
    }
  }
  if (!direct) {
    for (let k = 1; k <= 5; k++) {
      const r = { ...asked, due: addDays(asked.due, k) }
      const day = bakeDay(s, r, oven)
      if (day) {
        options.push(build(s, asked, r, 'later', day, order.id))
        break
      }
    }
    for (let n = batches(asked) - 1; n > 0; n--) {
      const r = { ...asked, qty: n * p.batch }
      const day = bakeDay(s, r, n * p.oven)
      if (day) {
        options.push(build(s, asked, r, 'smaller', day, order.id))
        break
      }
    }
  }
  const ranked = options.map((o, i) => ({ o, i })).filter(({ o }) => o.passes).sort((a, b) => b.o.score - a.o.score)
  const pick = ranked[0]?.i ?? null
  return { options, pick, checks: explain(s, asked, options, pick), summary: summarize(s, asked, options, pick) }
}

function explain(s: State, asked: Request, options: Option[], pick: number | null): Check[] {
  const p = products[asked.product]
  const oven = batches(asked) * p.oven
  const eve = addDays(asked.due, -1)
  const first = options[0]
  const chosen = pick == null ? first : options[pick]
  const free = onShelf(s, chosen?.bakeDay ?? s.day)
  const needs = needsFor(chosen ? { ...asked, qty: chosen.qty } : asked)
  const short = itemIds.filter((i) => free[i] < needs[i])
  const before = lowest(forecast(s))
  const room = first?.key === 'asked'
  const day = room ? first.bakeDay : eve
  return [
    {
      id: 'oven',
      ok: room,
      title: day < s.day ? 'Too late to bake' : room ? 'The oven has room' : `${weekday(day)}’s oven is full`,
      detail:
        day < s.day
          ? `This would need baking on ${weekday(day)}, which has passed.`
          : `Needs ${oven} minutes. ${weekday(day)} has ${Math.max(0, ovenLeft(s, day))} left.`,
    },
    {
      id: 'stock',
      ok: !short.length,
      title: short.length ? 'Ingredients are short' : 'Ingredients are in',
      detail: chosen?.buy
        ? `Short on ${list(short.map((i) => amount(i, needs[i] - free[i])))}. ${suppliers[chosen.buy.supplier].name} can deliver for ${money(chosen.buy.cost)}.`
        : 'Everything needed is on the shelf.',
    },
    {
      id: 'margin',
      ok: !!first && first.margin >= rules.minMargin,
      title: first ? `As asked, you keep ${money(first.profit)}` : 'No way to price it',
      detail: first
        ? `${money(first.price)} less ${money(first.cost.ingredients)} ingredients, ${money(first.cost.labor)} labor${first.cost.extras ? ` and ${money(first.cost.extras)} extra costs` : ''}.`
        : 'Nothing workable to cost out.',
    },
    {
      id: 'cash',
      ok: !chosen || chosen.low >= rules.cashFloor,
      title: chosen && chosen.low < rules.cashFloor ? 'Cash gets too tight' : 'Cash stays safe',
      detail: `Lowest balance ahead goes from ${money(before.balance)} to ${money(chosen?.low ?? before.balance)}.`,
    },
  ]
}

function summarize(s: State, asked: Request, options: Option[], pick: number | null) {
  if (!options.length) return 'We can’t make this in time, in any size.'
  if (pick == null) return 'We could make it, but every version breaks one of your rules.'
  const o = options[pick]
  const day = when(o.due, s.day)
  if (o.key === 'asked') return `Take it. You keep ${money(o.profit)}.`
  if (o.key === 'later') return `Offer ${day} instead. You keep ${money(o.profit)}.`
  if (o.key === 'smaller') return `Offer ${count(asked.product, o.qty)} for ${day}. You keep ${money(o.profit)}.`
  return `Say yes for ${money(o.price)}. You keep ${money(o.profit)}.`
}

export const optionTitle = (o: Option, p: Request['product'], today: Day) =>
  ({
    asked: 'Take it as asked',
    kitchen: 'Rent a second oven',
    priced: 'Rent and charge for it',
    later: `Offer ${when(o.due, today)}`,
    smaller: `Offer ${count(p, o.qty)}`,
  })[o.key]

/** The best option on the customer's own date that we have not offered yet, and can still do. */
export function counter(s: State, o: Order): number | null {
  const free = without(s, o)
  const found = o.options
    .map((x, i) => ({ x, i }))
    .filter(({ x, i }) => x.passes && x.due === o.request.due && !o.offered.includes(i) && holds(free, x))
    .sort((a, b) => b.x.score - a.x.score)[0]
  return found?.i ?? null
}
