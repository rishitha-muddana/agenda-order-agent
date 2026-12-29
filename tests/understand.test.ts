import assert from 'node:assert/strict'
import { test } from 'node:test'
import { understand } from '../lib/understand'
import { Shop } from './helpers'

const today = '2026-06-11' // a Thursday
const cases: [string, object][] = [
  ['60 cupcakes for Saturday please', { product: 'cupcake', qty: 60, due: '2026-06-13' }],
  ['Could you do 60 cupcakes for Saturday? It’s my daughter’s 5th birthday', { product: 'cupcake', qty: 60, due: '2026-06-13' }],
  ['two dozen cookies tomorrow', { product: 'cookie', qty: 24, due: '2026-06-12' }],
  ['half a dozen cupcakes on the 20th', { product: 'cupcake', qty: 6, due: '2026-06-20' }],
  ['a dozen cup cakes by June 14th', { product: 'cupcake', qty: 12, due: '2026-06-14' }],
  ['a birthday cake for 20 people on Tuesday', { product: 'cake', qty: 1, due: '2026-06-16' }],
  ['cupcakes for 30 people on 6/19', { product: 'cupcake', qty: 30, due: '2026-06-19' }],
  ['cookies on the 3rd', { product: 'cookie', due: '2026-07-03' }],
  ['100 cookies for Jan 5', { product: 'cookie', qty: 100, due: '2027-01-05' }],
  ['cupcakes for Thursday', { product: 'cupcake', due: '2026-06-18' }],
  ['couple dozen cookies wed', { product: 'cookie', qty: 24, due: '2026-06-17' }],
  ['twenty four cookies', { product: 'cookie', qty: 24 }],
  ['a hundred cupcakes for Sunday', { product: 'cupcake', qty: 100, due: '2026-06-14' }],
  ['two hundred cookies for Saturday', { product: 'cookie', qty: 200, due: '2026-06-13' }],
  ['a hundred and twenty cupcakes for Sunday', { product: 'cupcake', qty: 120, due: '2026-06-14' }],
  ['maybe 24 cookies for Saturday?', { product: 'cookie', qty: 24, due: '2026-06-13' }],
  ['decorate 24 cupcakes for Sept. 5', { product: 'cupcake', qty: 24, due: '2026-09-05' }],
  ['1,000 cookies for Saturday', { product: 'cookie', qty: 1000, due: '2026-06-13' }],
  ['sixteen cupcakes tomorrow', { product: 'cupcake', qty: 16, due: '2026-06-12' }],
  ['two and a half dozen cookies for Saturday', { product: 'cookie', qty: 30, due: '2026-06-13' }],
  ['3 dozens of cookies for Saturday', { product: 'cookie', qty: 36, due: '2026-06-13' }],
  ['a couple of cakes for Saturday', { product: 'cake', qty: 2, due: '2026-06-13' }],
  ['2 boxes of cookies for Saturday', { product: 'cookie', qty: 48, due: '2026-06-13' }],
  // Numbers that aren't the quantity
  ['a birthday cake for my 7 year old on Saturday', { product: 'cake', qty: 1, due: '2026-06-13' }],
  ['my daughter turns 7 on Saturday, I need a cake', { product: 'cake', qty: 1, due: '2026-06-13' }],
  ['a cake for 30 on Saturday', { product: 'cake', qty: 1, due: '2026-06-13' }],
  ['a three tier wedding cake for June 20', { product: 'cake', qty: 1, due: '2026-06-20' }],
  ['an 8 inch cake for Tuesday', { product: 'cake', qty: 1, due: '2026-06-16' }],
  ['at 3 pm tomorrow, 40 cookies', { product: 'cookie', qty: 40, due: '2026-06-12' }],
  ['cookies for Friday at 5', { product: 'cookie', due: '2026-06-12' }],
  ['I have $100 for cupcakes on Saturday', { product: 'cupcake', due: '2026-06-13' }],
  ['For June 20, 2026: 60 cupcakes', { product: 'cupcake', qty: 60, due: '2026-06-20' }],
  ['6/20/2026, 60 cupcakes', { product: 'cupcake', qty: 60, due: '2026-06-20' }],
  // More ways to say a day
  ['60 cupcakes for the day after tomorrow', { product: 'cupcake', qty: 60, due: '2026-06-13' }],
  ['24 cupcakes a week from Saturday', { product: 'cupcake', qty: 24, due: '2026-06-20' }],
  ['24 cupcakes a week from today', { product: 'cupcake', qty: 24, due: '2026-06-18' }],
  ['48 cookies in 3 days', { product: 'cookie', qty: 48, due: '2026-06-14' }],
  ['60 cupcakes on 20 June', { product: 'cupcake', qty: 60, due: '2026-06-20' }],
  ['24 cookies thur', { product: 'cookie', qty: 24, due: '2026-06-18' }],
  // Two things at once
  ['30 cookies and 24 cupcakes for Saturday', { product: 'cookie', qty: 30, due: '2026-06-13', also: 'cupcake' }],
  ['a cake and 24 cupcakes for Saturday', { product: 'cake', qty: 1, due: '2026-06-13', also: 'cupcake' }],
  ['do you have parking?', {}],
  ['the sun is out', {}],
  ['', {}],
]
for (const [text, want] of cases) test(text || 'empty message', () => assert.deepEqual(understand(text, today), want))

const answer = (shop: Shop) => shop.log.at(-1) as { type: string; text?: string }
test('no means no', () => {
  const shop = new Shop().say('10 cookies for Saturday').say('no thanks')
  assert.equal(shop.s.orders.length, 0)
  assert.match(answer(shop).text!, /What would you like instead/)
})
test('two things in one message are taken one at a time', () => {
  const shop = new Shop().say('30 cookies and 24 cupcakes for Saturday')
  assert.match(answer(shop).text!, /start with 30 cookies/)
  assert.deepEqual(shop.say('yes').order.request, { product: 'cookie', qty: 30, due: '2026-06-13' })
})
test('an allergy goes to the owner', () => {
  const shop = new Shop().say('24 cupcakes for Saturday, my son has a nut allergy')
  assert.equal(answer(shop).type, 'handed.over')
  assert.equal(shop.s.orders.length, 0)
})
