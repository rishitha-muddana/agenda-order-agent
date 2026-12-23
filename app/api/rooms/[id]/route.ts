import { z } from 'zod'
import { customerCommand, ownerCommand, Refused } from '@/lib/commands'
import { fail, ok, tooMany } from '@/lib/server/http'
import { advance, command, isOwner, rewind } from '@/lib/server/rooms'
import { store } from '@/lib/server/store'
import { threadFor } from '@/lib/thread'
export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }
const customerId = z.string().regex(/^[\w-]{6,40}$/)
const rewindCommand = z.object({
  type: z.literal('rewind'),
  n: z.number().int().min(1).max(1000),
  choose: z.object({ order: z.string().max(40), option: z.number().int().min(0).max(9) }).optional(),
})

async function find({ params }: Context) {
  const { id } = await params
  const db = store()
  const room = db && /^[\w-]{12}$/.test(id) ? await db.room(id) : null
  return db && room ? { db, room } : null
}

export async function GET(req: Request, ctx: Context) {
  if (tooMany(req, 'read', 600)) return fail(429, 'Slow down for a minute.')
  const hit = await find(ctx)
  if (!hit) return fail(404, 'This shop has closed. Open the demo again for a new one.')
  const { db, room } = hit
  const url = new URL(req.url)
  if (isOwner(room, req.headers.get('x-owner-key'))) {
    const events = await advance(db, room)
    const after = url.searchParams.get('branch') === String(room.branch) ? Number(url.searchParams.get('after')) || 0 : 0
    return ok({ branch: room.branch, events: events.slice(after) })
  }
  const who = customerId.safeParse(url.searchParams.get('customer'))
  if (!who.success) return fail(403, 'This view belongs to the owner.')
  return ok(threadFor(await advance(db, room), who.data))
}

export async function POST(req: Request, ctx: Context) {
  if (tooMany(req, 'write', 120)) return fail(429, 'Slow down for a minute.')
  const hit = await find(ctx)
  if (!hit) return fail(404, 'This shop has closed. Open the demo again for a new one.')
  const { db, room } = hit
  const body = await req.json().catch(() => null)
  try {
    if (isOwner(room, req.headers.get('x-owner-key'))) {
      const back = rewindCommand.safeParse(body)
      if (back.success) await rewind(db, room, back.data.n, back.data.choose)
      else await command(db, room, 'owner', ownerCommand.parse(body))
      return ok({ done: true })
    }
    const who = customerId.parse(new URL(req.url).searchParams.get('customer'))
    await command(db, room, { customer: who }, customerCommand.parse(body))
    return ok({ done: true })
  } catch (e) {
    if (e instanceof Refused) return fail(409, e.message)
    if (e instanceof z.ZodError) return fail(400, 'That request doesn’t make sense here.')
    throw e
  }
}
