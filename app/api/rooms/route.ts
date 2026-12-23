import { networkInterfaces } from 'node:os'
import { fail, ok, tooMany } from '@/lib/server/http'
import { open } from '@/lib/server/rooms'
import { store } from '@/lib/server/store'
export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  if (tooMany(req, 'open', 20)) return fail(429, 'Too many new shops. Try again in a minute.')
  const db = store()
  if (!db) return fail(501, 'Two-device mode needs a database on this host.')
  return ok({ ...(await open(db)), lan: lan() })
}

/** On a laptop, "localhost" means nothing to a phone, so share the address on the local network. */
function lan() {
  if (process.env.VERCEL) return undefined
  const all = Object.values(networkInterfaces()).flatMap((x) => x ?? [])
  return all.find((x) => x.family === 'IPv4' && !x.internal)?.address
}
