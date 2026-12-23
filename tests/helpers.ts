import { fromCustomer, fromOwner, type CustomerCommand, type OwnerCommand } from '../lib/commands'
import { next, receive } from '../lib/loop'
import { apply, initial } from '../lib/state'
import type { AgendaEvent, EventBody, State } from '../lib/types'
import { understand } from '../lib/understand'

/** A shop with no clock: every command runs the loop until it has nothing left to do. */
export class Shop {
  s: State = initial()
  log: AgendaEvent[] = []
  put(body: EventBody) {
    const e = { n: this.log.length + 1, at: 0, ...body } as AgendaEvent
    this.log.push(e)
    this.s = apply(this.s, e)
  }
  settle() {
    for (let i = 0; i < 100; i++) {
      const m = this.s.unread[0]
      const body = m ? receive(this.s, m, understand(m.text, this.s.day), 'rules', `order-${this.log.length + 1}`) : next(this.s)
      if (!body) return this
      this.put(body)
    }
    throw new Error('The loop never came to rest')
  }
  customer(c: CustomerCommand, who = 'ana') {
    this.put(fromCustomer(this.s, who, c, `message-${this.log.length + 1}`))
    return this.settle()
  }
  owner(c: OwnerCommand) {
    this.put(fromOwner(this.s, c))
    return this.settle()
  }
  say = (text: string, who = 'ana') => this.customer({ type: 'say', text }, who)
  get order() {
    return this.s.orders[this.s.orders.length - 1]
  }
  types = () => this.log.map((e) => e.type)
  tomorrow = () => this.owner({ type: 'tomorrow' })
}
