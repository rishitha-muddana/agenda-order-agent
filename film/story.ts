import { Shop } from '../tests/helpers'
import { quoted, replay } from '../lib/state'

/** The film plays a real run of the engine, so every number on screen is one the app produces. */
const run = new Shop().say('60 cupcakes for Saturday', 'you')
export const quotedAt = run.log.length
const id = run.order.id
run.customer({ type: 'pay', order: id }, 'you')
export const paidAt = run.log.findIndex((e) => e.type === 'deposit.paid') + 1
export const first = run.order.purchase!
run.owner({ type: 'break', what: 'supplier' })
export const second = run.order.purchase!
for (let day = 0; day < 3; day++) run.tomorrow()
run.customer({ type: 'settle', order: id }, 'you')
if (run.order.status !== 'done') throw new Error('The film’s order should end paid in full')

export const log = run.log
export const order = replay(log.slice(0, quotedAt)).orders[0]
export const best = quoted(order)!
export const extra = run.order.extras
export const kept = best.profit - extra
export const limit = run.s.limit
