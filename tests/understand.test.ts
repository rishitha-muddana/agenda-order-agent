import assert from 'node:assert/strict'
import { test } from 'node:test'
import { understand } from '../lib/understand'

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
  ['do you have parking?', {}],
  ['the sun is out', {}],
  ['', {}],
]
for (const [text, want] of cases) test(text || 'empty message', () => assert.deepEqual(understand(text, today), want))
