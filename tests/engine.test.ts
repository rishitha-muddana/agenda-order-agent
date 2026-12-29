import assert from 'node:assert/strict'
import { test } from 'node:test'
import { breakable, Refused } from '../lib/commands'
import { rules } from '../lib/shop'
import { apply, forecast, initial, lowest, ovenLeft, quoted, replay } from '../lib/state'
import { asks, next } from '../lib/loop'
import { threadFor } from '../lib/thread'
import { Shop } from './helpers'

const sixty = '60 cupcakes for Saturday please'

test('the sample order: Saturday is full, Sunday keeps $117.28', () => {
  const o = new Shop().say(sixty).order
  const by = Object.fromEntries(o.options.map((x) => [x.key, x]))
  assert.equal(o.options[o.pick!].key, 'later')
  assert.equal(by.later.profit, 117_28)
  assert.equal(by.kitchen.profit, 22_28)
  assert.equal(by.kitchen.passes, false)
  assert.equal(by.smaller.qty, 24)
  assert.ok(by.priced.margin >= rules.minMargin)
  assert.equal(o.status, 'quoted')
})

test('every option adds up: price less costs is profit', () => {
  for (const text of [sixty, 'a cake for Tuesday', '200 cookies tomorrow', '100 cupcakes for Wednesday', '30 cookies for June 20'])
    for (const x of new Shop().say(text).order.options)
      assert.equal(x.price - x.cost.ingredients - x.cost.labor - x.cost.extras, x.profit, `${text} ${x.key}`)
})

test('an order runs from first message to final payment', () => {
  const shop = new Shop().say(sixty)
  shop.customer({ type: 'pay', order: shop.order.id })
  assert.equal(shop.order.status, 'booked')
  shop.tomorrow()
  shop.tomorrow()
  assert.equal(shop.order.status, 'baked')
  shop.tomorrow()
  assert.equal(shop.order.status, 'delivered')
  shop.customer({ type: 'settle', order: shop.order.id })
  assert.equal(shop.order.status, 'done')
  const x = quoted(shop.order)!
  // 1100 opening + 780 café − 380 packaging, plus the full price, less the supplies we bought.
  assert.equal(shop.s.cash, 1100_00 + 780_00 - 380_00 + x.price - x.buy!.cost)
  assert.equal(shop.s.reserved.butter, 0)
})

test('missing details are asked for and remembered', () => {
  const shop = new Shop().say('Do you make cookies?')
  assert.equal(shop.s.drafts.ana.product, 'cookie')
  shop.say('48')
  shop.say('Wednesday')
  assert.deepEqual(shop.order.request, { product: 'cookie', qty: 48, due: '2026-06-17' })
})

test('a small order is offered the smallest box', () => {
  const shop = new Shop().say('6 cupcakes for Wednesday')
  assert.equal(shop.s.orders.length, 0)
  assert.equal(shop.s.drafts.ana.qty, 12)
  assert.equal(shop.say('yes please').order?.request.qty, 12)
})

test('questions it cannot answer go to the owner', () => {
  assert.equal(new Shop().say('Do you have parking?').types().at(-1), 'handed.over')
})

test('pushing back on the date gets one honest counter-offer, then an answer', () => {
  const shop = new Shop().say(sixty)
  const { id } = shop.order
  shop.customer({ type: 'pushback', order: id })
  assert.equal(quoted(shop.order)!.due, '2026-06-13')
  assert.throws(() => shop.customer({ type: 'pushback', order: id }), Refused)
  assert.equal(ovenLeft(shop.s, '2026-06-13'), 180, 'the Sunday slot is released')
})

test('spending over the limit stops and waits for the owner', () => {
  const shop = new Shop().owner({ type: 'limit', amount: 10_00 }).say(sixty)
  assert.equal(shop.order.status, 'decided')
  assert.equal(asks(shop.s).length, 1)
  assert.equal(next(shop.s), null)
  shop.owner({ type: 'approve', kind: 'order', order: shop.order.id })
  assert.equal(shop.order.status, 'quoted')
})

test('a cancelled delivery is replaced without asking when it is under the limit', () => {
  const shop = new Shop().say(sixty)
  shop.customer({ type: 'pay', order: shop.order.id }).owner({ type: 'break', what: 'supplier' })
  assert.equal(shop.order.purchase!.supplier, 'grocer')
  assert.equal(shop.order.extras, 17_97)
  assert.equal(shop.types().filter((t) => t === 'update.sent').length, 1)
  assert.equal(breakable(shop.s).supplier, null)
})

test('a cancelled delivery over the limit asks first', () => {
  const shop = new Shop().say(sixty)
  shop.customer({ type: 'pay', order: shop.order.id }).owner({ type: 'limit', amount: 25_00 }).owner({ type: 'break', what: 'supplier' })
  assert.equal(shop.order.purchase!.state, 'cancelled')
  assert.throws(() => shop.tomorrow(), Refused)
  shop.owner({ type: 'approve', kind: 'fix', order: shop.order.id })
  assert.equal(shop.order.purchase!.state, 'arrived')
})

test('a broken oven always asks, because the kitchen costs more than the limit', () => {
  const shop = new Shop().say(sixty)
  shop.customer({ type: 'pay', order: shop.order.id }).owner({ type: 'break', what: 'oven' })
  assert.equal(asks(shop.s)[0].kind, 'fix')
  shop.owner({ type: 'approve', kind: 'fix', order: shop.order.id })
  assert.equal(shop.order.rented, true)
})

test('a cancelled delivery and a broken oven at the same time both get fixed', () => {
  for (const first of ['oven', 'supplier'] as const) {
    const shop = new Shop().say(sixty)
    const { id } = shop.order
    shop.customer({ type: 'pay', order: id }).owner({ type: 'limit', amount: 25_00 })
    shop.owner({ type: 'break', what: first }).owner({ type: 'break', what: first === 'oven' ? 'supplier' : 'oven' })
    while (asks(shop.s).length) shop.owner({ type: 'approve', kind: 'fix', order: id })
    while (shop.s.day < quoted(shop.order)!.due) shop.tomorrow()
    assert.equal(shop.order.status, 'delivered', `${first} first`)
  }
})

test('an OK for one offer does not cover a dearer one', () => {
  const shop = new Shop().say('241 cookies for Saturday')
  const { id } = shop.order
  shop.owner({ type: 'approve', kind: 'order', order: id })
  assert.equal(quoted(shop.order)!.spend, 43_38)
  shop.customer({ type: 'pushback', order: id })
  assert.equal(asks(shop.s)[0].title, 'Spend $233.38 on this order?')
  shop.owner({ type: 'approve', kind: 'order', order: id })
  assert.equal(quoted(shop.order)!.spend, 233_38)
})

test('supplies take a day from when they are ordered, however late the customer pays', () => {
  const shop = new Shop().say(sixty)
  shop.tomorrow()
  shop.customer({ type: 'pay', order: shop.order.id })
  assert.equal(shop.order.purchase!.arrives, '2026-06-13')
  assert.equal(shop.order.purchase!.state, 'ordered')
  const late = new Shop().say(sixty)
  late.tomorrow().tomorrow()
  assert.equal(late.order.status, 'closed', 'nothing would arrive in time to bake')
})

test('a late café payment is caught before cash runs out', () => {
  const shop = new Shop().owner({ type: 'break', what: 'cafe' })
  assert.ok(lowest(forecast(shop.s)).balance < 0)
  shop.owner({ type: 'approve', kind: 'cash' })
  assert.ok(lowest(forecast(shop.s)).balance >= rules.cashFloor)
})

test('paying twice is refused and changes nothing', () => {
  const shop = new Shop().say(sixty)
  const pay = { type: 'pay', order: shop.order.id } as const
  shop.customer(pay)
  const { cash } = shop.s
  assert.throws(() => shop.customer(pay), Refused)
  assert.equal(shop.s.cash, cash)
})

test('one customer cannot touch or see another customer’s order', () => {
  const shop = new Shop().say(sixty)
  assert.throws(() => shop.customer({ type: 'pay', order: shop.order.id }, 'ben'), Refused)
  assert.equal(threadFor(shop.log, 'ben').bubbles.length, 0)
  const seen = JSON.stringify(threadFor(shop.log, 'ana'))
  for (const secret of ['117.28', 'margin', 'Corner', 'profit']) assert.ok(!seen.includes(secret), secret)
})

test('two orders share the oven and the shelf', () => {
  const shop = new Shop().say(sixty).say(sixty, 'ben')
  const [a, b] = shop.s.orders.map((o) => quoted(o)!)
  assert.notEqual(a.bakeDay, b.bakeDay)
  for (const day of Object.keys(shop.s.ovenBooked)) assert.ok(ovenLeft(shop.s, day) >= 0, day)
})

test('an unpaid quote expires and gives its oven time back', () => {
  const shop = new Shop().say(sixty)
  for (let i = 0; i < 3; i++) shop.tomorrow()
  assert.equal(shop.order.status, 'closed')
  assert.equal(ovenLeft(shop.s, '2026-06-13'), 180)
  assert.equal(shop.s.reserved.flour, 0)
})

test('an impossible order is turned down politely', () => {
  const shop = new Shop().say('1500 cupcakes tomorrow')
  assert.ok(['closed', 'decided', 'quoted'].includes(shop.order.status))
  for (const x of shop.order.options) assert.ok(x.oven <= 360 || x.kitchen > 0)
})

test('replaying history gives the same shop, from any point', () => {
  const shop = new Shop().say(sixty)
  shop.customer({ type: 'pay', order: shop.order.id }).owner({ type: 'break', what: 'supplier' })
  shop.tomorrow()
  assert.deepEqual(replay(shop.log), shop.s)
  const half = shop.log.slice(0, 7)
  assert.deepEqual(shop.log.slice(7).reduce(apply, replay(half)), shop.s)
  assert.deepEqual(replay([]), initial())
})

test('random days never overbook the oven, lose track of stock or forget a paid order', () => {
  let seed = 7
  const pick = <T,>(xs: T[]) => xs[(seed = (seed * 48271) % 2147483647) % xs.length]
  const texts = [sixty, 'a cake for Tuesday', '48 cookies for Friday', '100 cookies tomorrow', '24 cupcakes for Monday', 'two cakes for Sunday', 'hello']
  for (let run = 0; run < 40; run++) {
    const shop = new Shop()
    for (let step = 0; step < 40; step++) {
      const o = pick(shop.s.orders.length ? shop.s.orders : [null])
      const ask = asks(shop.s)[0]
      const act = pick<() => unknown>([
        () => shop.say(pick(texts), pick(['ana', 'ben', 'cat'])),
        () => o && shop.customer({ type: 'pay', order: o.id }, o.customer),
        () => o && shop.customer({ type: 'pushback', order: o.id }, o.customer),
        () => o && shop.customer({ type: 'settle', order: o.id }, o.customer),
        () => ask?.yes && shop.owner({ type: 'approve', kind: ask.kind, order: ask.order }),
        () => ask && !ask.yes && shop.owner({ type: 'decline', order: ask.order! }),
        () => shop.owner({ type: 'break', what: pick(['supplier', 'cafe', 'oven'] as const) }),
        () => shop.tomorrow(),
      ])
      try {
        act()
      } catch (e) {
        if (!(e instanceof Refused)) throw e
      }
      for (const [day, used] of Object.entries(shop.s.ovenBooked)) assert.ok(used <= 360 && used >= 0, `${day} ${used}`)
      for (const [i, n] of Object.entries(shop.s.stock)) assert.ok(n >= 0, `${i} is ${n} in run ${run}`)
      for (const [i, n] of Object.entries(shop.s.reserved)) assert.ok(n >= 0, `${i} reserved ${n}`)
    }
    assert.deepEqual(replay(shop.log), shop.s)

    // Answer every question and let two weeks pass. Nobody who paid may be forgotten.
    for (let day = 0; day < 14; day++) {
      for (let ask = asks(shop.s)[0]; ask; ask = asks(shop.s)[0])
        shop.owner(ask.yes ? { type: 'approve', kind: ask.kind, order: ask.order } : { type: 'decline', order: ask.order! })
      shop.tomorrow()
    }
    for (const o of shop.s.orders) if (o.deposit) assert.ok(['delivered', 'done'].includes(o.status), `${o.id} is still ${o.status} in run ${run}`)
  }
})
