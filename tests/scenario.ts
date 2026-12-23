import assert from 'node:assert/strict'
import { advance, command, isOwner, open, PACE, rewind } from '../lib/server/rooms'
import type { Store } from '../lib/server/store'
import { quoted, replay } from '../lib/state'

const sixty = { type: 'say', text: '60 cupcakes for Saturday' } as const
export async function scenario(db: Store) {
  const { room, key } = await open(db)
  const get = async () => (await db.room(room))!
  let now = 1_000_000
  const run = async () => {
    for (let i = 0; i < 12; i++) await advance(db, await get(), (now += PACE))
    return db.events(room, (await get()).branch)
  }
  assert.equal(isOwner(await get(), key), true)
  assert.equal(isOwner(await get(), 'wrong'), false)
  assert.equal(isOwner(await get(), null), false)

  await command(db, await get(), { customer: 'phone-1' }, sixty, now)
  assert.equal((await advance(db, await get(), now + 10)).length, 1, 'waits a beat before acting')
  // Both devices poll in the same instant. Only one step may be written.
  await Promise.all(Array.from({ length: 6 }, async () => advance(db, await get(), now + PACE)))
  assert.equal((await db.events(room, 0)).length, 2)

  let events = await run()
  const o = replay(events).orders[0]
  assert.equal(quoted(o)!.key, 'later')

  const at = events.findIndex((e) => e.type === 'decision.made') + 1
  const other = o.options.findIndex((x) => x.key === 'smaller')
  await rewind(db, await get(), at, { order: o.id, option: other }, now)
  events = await run()
  assert.equal((await get()).branch, 1)
  assert.equal(quoted(replay(events).orders[0])!.key, 'smaller')
  assert.equal(quoted(replay(await db.events(room, 0)).orders[0])!.key, 'later', 'the first history is kept')

  const pays = await Promise.allSettled(
    Array.from({ length: 4 }, async () => command(db, await get(), { customer: 'phone-1' }, { type: 'pay', order: o.id }, now)),
  )
  assert.equal(pays.filter((p) => p.status === 'fulfilled').length, 1, 'four taps, one payment')
}
