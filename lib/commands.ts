import { z } from 'zod'
import { addDays } from './format'
import { asks, next } from './loop'
import { cafeLate } from './shop'
import { balance, deposit, quoted } from './state'
import type { EventBody, State } from './types'

const order = z.string().max(40)
export const customerCommand = z.discriminatedUnion('type', [
  z.object({ type: z.literal('say'), text: z.string().trim().min(1).max(400) }),
  z.object({ type: z.literal('pay'), order }),
  z.object({ type: z.literal('pushback'), order }),
  z.object({ type: z.literal('settle'), order }),
])
export const ownerCommand = z.discriminatedUnion('type', [
  z.object({ type: z.literal('approve'), kind: z.enum(['order', 'fix', 'cash']), order: order.optional() }),
  z.object({ type: z.literal('choose'), order, option: z.number().int().min(0).max(9) }),
  z.object({ type: z.literal('decline'), order }),
  z.object({ type: z.literal('tomorrow') }),
  z.object({ type: z.literal('limit'), amount: z.number().int().min(0).max(1000_00) }),
  z.object({ type: z.literal('break'), what: z.enum(['supplier', 'cafe', 'oven']) }),
])
export type CustomerCommand = z.infer<typeof customerCommand>
export type OwnerCommand = z.infer<typeof ownerCommand>

/** A request that makes sense but cannot happen right now. The message is shown to the person. */
export class Refused extends Error {}
const refuse = (why: string): never => {
  throw new Refused(why)
}

export function fromCustomer(s: State, customer: string, c: CustomerCommand, id: string): EventBody {
  if (c.type === 'say') return { type: 'message.received', customer, message: id, text: c.text }
  const o = s.orders.find((x) => x.id === c.order && x.customer === customer) ?? refuse('That order isn’t yours to change.')
  const q = quoted(o)
  if (c.type === 'pay') return o.status === 'quoted' && q && !o.pushback ? { type: 'deposit.paid', order: o.id, amount: deposit(q) } : refuse('That quote is no longer open.')
  if (c.type === 'settle') return o.status === 'delivered' && q ? { type: 'balance.paid', order: o.id, amount: balance(q) } : refuse('There’s nothing to pay yet.')
  return o.status === 'quoted' && q && !o.pushback && q.due !== o.request.due
    ? { type: 'quote.pushback', order: o.id, text: 'It has to be the day I asked for.' }
    : refuse('That quote is no longer open.')
}

/** Which mishaps can happen at this moment. */
export function breakable(s: State) {
  const booked = s.orders.find((o) => o.status === 'booked')
  const q = booked && quoted(booked)
  return {
    supplier: s.orders.find((o) => o.purchase?.state === 'ordered' && o.purchase.supplier === 'mill') ?? null,
    cafe: s.owed.find((b) => b.id === 'cafe' && !b.paid && b.due < cafeLate) ?? null,
    oven: q && !booked.rented && !s.ovenDown.includes(q.bakeDay) ? q.bakeDay : null,
  }
}

export function fromOwner(s: State, c: OwnerCommand): EventBody {
  const find = (id?: string) => s.orders.find((o) => o.id === id) ?? refuse('That order doesn’t exist.')
  switch (c.type) {
    case 'approve': {
      const open = asks(s).find((a) => a.kind === c.kind && a.order === c.order)
      if (!open?.yes) return refuse('There’s nothing waiting for approval.')
      if (c.kind === 'cash') return { type: 'bill.moved', bill: s.warning!.bill, to: s.warning!.to }
      return { type: c.kind === 'fix' ? 'fix.approved' : 'owner.approved', order: c.order! }
    }
    case 'choose': {
      const o = find(c.order)
      if (o.status !== 'decided' || !o.options[c.option]) return refuse('That order has already moved on.')
      return { type: 'owner.chose', order: o.id, option: c.option }
    }
    case 'decline': {
      const o = find(c.order)
      if (o.status !== 'decided') return refuse('That order has already moved on.')
      return { type: 'owner.declined', order: o.id, text: 'I’m sorry, we can’t take this one on. Thank you for asking us.' }
    }
    case 'tomorrow':
      if (s.unread.length || next(s)) return refuse('Let the agent finish today first.')
      if (asks(s).length) return refuse('Answer the open question first.')
      return { type: 'day.started', day: addDays(s.day, 1) }
    case 'limit':
      return { type: 'limit.set', amount: c.amount }
    case 'break': {
      const b = breakable(s)
      if (c.what === 'supplier') return b.supplier ? { type: 'purchase.cancelled', order: b.supplier.id, purchase: b.supplier.purchase!.id } : refuse('No delivery is on its way.')
      if (c.what === 'cafe') return b.cafe ? { type: 'receivable.delayed', id: 'cafe', to: cafeLate } : refuse('The café has already paid.')
      return b.oven ? { type: 'oven.down', day: b.oven } : refuse('No order is counting on the oven.')
    }
  }
}
