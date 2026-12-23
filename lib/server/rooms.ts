import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { fromCustomer, fromOwner, Refused, type CustomerCommand, type OwnerCommand } from '../commands'
import { next, receive } from '../loop'
import { replay } from '../state'
import type { AgendaEvent, EventBody } from '../types'
import { read } from './reader'
import type { Room, Store } from './store'

export const PACE = 900
const MAX_EVENTS = 800
const hash = (v: string) => createHash('sha256').update(v).digest('hex')
const token = (bytes: number) => randomBytes(bytes).toString('base64url')

export async function open(db: Store) {
  const id = token(9)
  const key = token(24)
  await db.create(id, hash(key))
  return { room: id, key }
}
export const isOwner = (r: Room, key: string | null) =>
  !!key && timingSafeEqual(Buffer.from(hash(key)), Buffer.from(r.ownerHash))

const stamp = (events: AgendaEvent[], body: EventBody, now: number) => ({ n: events.length + 1, at: now, ...body }) as AgendaEvent

/**
 * There is no background process. Whoever is watching the room moves it forward, at most one
 * step per beat, and the store decides who wins if two devices ask at the same moment.
 */
export async function advance(db: Store, room: Room, now = Date.now(), reader = read) {
  const events = await db.events(room.id, room.branch)
  const last = events[events.length - 1]
  if (!last || now - last.at < PACE || events.length >= MAX_EVENTS) return events
  const s = replay(events)
  const m = s.unread[0]
  let body: EventBody | null
  if (m) {
    const { draft, by } = await reader(m.text, s.day)
    body = receive(s, m, draft, by, `order-${events.length + 1}`)
  } else body = next(s)
  if (!body) return events
  const e = stamp(events, body, now)
  return (await db.append(room.id, room.branch, e)) ? [...events, e] : db.events(room.id, room.branch)
}

export async function command(db: Store, room: Room, who: { customer: string } | 'owner', c: CustomerCommand | OwnerCommand, now = Date.now()) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const events = await db.events(room.id, room.branch)
    if (events.length >= MAX_EVENTS) throw new Refused('This demo shop is full. Start a new one.')
    const s = replay(events)
    const body =
      who === 'owner'
        ? fromOwner(s, c as OwnerCommand)
        : fromCustomer(s, who.customer, c as CustomerCommand, `message-${events.length + 1}`)
    if (await db.append(room.id, room.branch, stamp(events, body, now))) return
  }
  throw new Refused('The shop is busy. Try that again.')
}

/** Goes back to event `n`, optionally answering that decision differently. */
export async function rewind(db: Store, room: Room, n: number, choose?: { order: string; option: number }, now = Date.now()) {
  const events = (await db.events(room.id, room.branch)).slice(0, n)
  const extra = choose ? fromOwner(replay(events), { type: 'choose', ...choose }) : null
  const branch = await db.fork(room.id, room.branch, n)
  if (branch == null) throw new Refused('The shop is busy. Try that again.')
  if (extra) await db.append(room.id, branch, stamp(events, extra, now))
}
