import postgres from 'postgres'
import type { AgendaEvent } from '../types'

export type Room = { id: string; ownerHash: string; branch: number }

/** Events are only ever added. Rewinding starts a new branch, so the original history survives. */
export interface Store {
  create(id: string, ownerHash: string): Promise<void>
  room(id: string): Promise<Room | null>
  events(id: string, branch: number): Promise<AgendaEvent[]>
  /** False when another request already wrote event number `e.n`. */
  append(id: string, branch: number, e: AgendaEvent): Promise<boolean>
  fork(id: string, from: number, upTo: number): Promise<number | null>
}

const MAX_ROOMS = 500
export class MemoryStore implements Store {
  private rooms = new Map<string, Room & { branches: Map<number, AgendaEvent[]> }>()
  async create(id: string, ownerHash: string) {
    if (this.rooms.size >= MAX_ROOMS) this.rooms.delete(this.rooms.keys().next().value!)
    this.rooms.set(id, { id, ownerHash, branch: 0, branches: new Map([[0, []]]) })
  }
  async room(id: string) {
    const r = this.rooms.get(id)
    return r ? { id: r.id, ownerHash: r.ownerHash, branch: r.branch } : null
  }
  async events(id: string, branch: number) {
    return [...(this.rooms.get(id)?.branches.get(branch) ?? [])]
  }
  async append(id: string, branch: number, e: AgendaEvent) {
    const log = this.rooms.get(id)?.branches.get(branch)
    if (!log || log.length !== e.n - 1) return false
    log.push(e)
    return true
  }
  async fork(id: string, from: number, upTo: number) {
    const r = this.rooms.get(id)
    if (!r || r.branch !== from) return null
    r.branches.set(from + 1, r.branches.get(from)!.slice(0, upTo))
    return (r.branch = from + 1)
  }
}

export const connect = (url: string) =>
  postgres(url, { max: 2, idle_timeout: 10, connect_timeout: 4, prepare: false, onnotice: () => {}, connection: { statement_timeout: 8000 } })

export class PostgresStore implements Store {
  constructor(private sql: postgres.Sql) {}
  async create(id: string, ownerHash: string) {
    await this.sql`delete from rooms where created < now() - interval '7 days'`
    await this.sql`insert into rooms (id, owner_hash) values (${id}, ${ownerHash})`
  }
  async room(id: string) {
    const [r] = await this.sql`select id, owner_hash, branch from rooms where id = ${id}`
    return r ? { id: r.id as string, ownerHash: r.owner_hash as string, branch: r.branch as number } : null
  }
  async events(id: string, branch: number) {
    const rows = await this.sql`select body from events where room = ${id} and branch = ${branch} order by n`
    return rows.map((r) => r.body as AgendaEvent)
  }
  async append(id: string, branch: number, e: AgendaEvent) {
    // Two devices can poll at once. The primary key lets exactly one of them write each step.
    const done = await this.sql`
      insert into events (room, branch, n, body)
      select ${id}, ${branch}, ${e.n}, ${this.sql.json(e as unknown as postgres.JSONValue)}
      where exists (select 1 from rooms where id = ${id} and branch = ${branch})
      on conflict do nothing returning n`
    return done.length === 1
  }
  async fork(id: string, from: number, upTo: number) {
    return this.sql.begin(async (sql) => {
      const [r] = await sql`update rooms set branch = branch + 1 where id = ${id} and branch = ${from} returning branch`
      if (!r) return null
      await sql`insert into events (room, branch, n, body)
        select room, ${r.branch}, n, body from events where room = ${id} and branch = ${from} and n <= ${upTo}`
      return r.branch as number
    })
  }
}

const shared = globalThis as unknown as { agendaStore?: Store }
/** Null on a serverless host without a database, where memory is not shared between requests. */
export function store(): Store | null {
  if (shared.agendaStore) return shared.agendaStore
  if (process.env.DATABASE_URL) return (shared.agendaStore = new PostgresStore(connect(process.env.DATABASE_URL)))
  if (process.env.VERCEL) return null
  return (shared.agendaStore = new MemoryStore())
}
