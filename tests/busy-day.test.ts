import assert from 'node:assert/strict'
import { test } from 'node:test'
import { breakable } from '../lib/commands'
import { asks, next } from '../lib/loop'
import { itemIds, ovenMinutes } from '../lib/shop'
import { quoted } from '../lib/state'
import { threadFor } from '../lib/thread'
import type { State } from '../lib/types'
import { Shop } from './helpers'

const overbooked = (s: State) => Object.entries(s.ovenBooked).filter(([, minutes]) => minutes > ovenMinutes)
const missing = (s: State) => itemIds.filter((i) => s.stock[i] < 0)

test('a second offer never takes oven time that another customer has', () => {
  const shop = new Shop().say('3 cakes for Tuesday', 'ana').say('1 cake for Monday', 'ben')
  const [ana] = shop.s.orders
  shop.customer({ type: 'pushback', order: ana.id }, 'ana')
  assert.deepEqual(overbooked(shop.s), [])
})

test('an order that waited for an OK is planned again when another one took its ingredients', () => {
  const shop = new Shop().say('400 cookies for Sunday', 'ana')
  const ask = asks(shop.s)[0]
  shop.say('3 cakes for tomorrow', 'ben')
  shop.customer({ type: 'pay', order: shop.order.id }, 'ben')
  for (let i = 0; i < 3 && asks(shop.s).length; i++) shop.owner({ type: 'approve', kind: ask.kind, order: ask.order })
  shop.customer({ type: 'pay', order: ask.order! }, 'ana')
  while (shop.s.day < '2026-06-14') shop.tomorrow()
  assert.deepEqual(missing(shop.s), [])
  assert.equal(shop.s.orders[0].status, 'delivered')
})

test('nothing runs out and nobody shares an oven slot, whatever people do', () => {
  for (let seed = 1; seed <= 120; seed++) {
    let x = seed * 7919
    const random = () => (x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
    const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]
    const shop = new Shop()
    for (let i = 0; i < 40; i++) {
      const { s } = shop
      const who = pick(['ana', 'ben', 'cy'])
      const text = `${pick(['1', '3', '24', '60', '120', '400'])} ${pick(['cupcakes', 'cookies', 'cakes'])} for ${pick(['tomorrow', 'Saturday', 'Monday', 'in 5 days'])}`
      const can: (() => unknown)[] = [() => shop.say(text, who), () => shop.say(text, who)]
      for (const o of s.orders) {
        const q = quoted(o)
        if (o.status === 'quoted' && !o.pushback) can.push(() => shop.customer({ type: 'pay', order: o.id }, o.customer), () => shop.customer({ type: 'pay', order: o.id }, o.customer))
        if (o.status === 'quoted' && !o.pushback && q!.due !== o.request.due) can.push(() => shop.customer({ type: 'pushback', order: o.id }, o.customer))
        if (o.status === 'decided') can.push(() => shop.owner({ type: 'choose', order: o.id, option: Math.floor(random() * o.options.length) }), () => shop.owner({ type: 'decline', order: o.id }))
      }
      for (const a of asks(s)) if (a.yes) can.push(() => shop.owner({ type: 'approve', kind: a.kind, order: a.order }))
      const b = breakable(s)
      if (random() < 0.3 && b.supplier) can.push(() => shop.owner({ type: 'break', what: 'supplier' }))
      if (random() < 0.3 && b.oven) can.push(() => shop.owner({ type: 'break', what: 'oven' }))
      if (!asks(s).length && !next(s)) can.push(shop.tomorrow, shop.tomorrow, shop.tomorrow)
      pick(can)()
      assert.deepEqual([missing(shop.s), overbooked(shop.s).filter(([d]) => !shop.s.ovenDown.includes(d))], [[], []], `shop ${seed}, step ${i}`)
    }
  }
})

test('every open offer has its own price and its own button', () => {
  const shop = new Shop().say('60 cupcakes for Saturday').say('a birthday cake for Tuesday')
  const { offers } = threadFor(shop.log, 'ana')
  assert.deepEqual(offers.map(({ what, deposit }) => [what, deposit]), [['60 cupcakes for Sunday', '$105'], ['1 cake for Tuesday', '$36']])
  shop.customer({ type: 'pay', order: offers[1].order })
  assert.deepEqual(threadFor(shop.log, 'ana').offers.map((o) => o.what), ['60 cupcakes for Sunday'])
})
