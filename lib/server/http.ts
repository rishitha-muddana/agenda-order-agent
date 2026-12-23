const seen = new Map<string, { until: number; n: number }>()
export function tooMany(req: Request, bucket: string, max: number) {
  const ip = process.env.VERCEL ? (req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'unknown') : 'local'
  const key = `${bucket}:${ip}`
  const now = Date.now()
  if (seen.size > 5000) seen.clear()
  const hit = seen.get(key)
  if (!hit || hit.until <= now) {
    seen.set(key, { until: now + 60_000, n: 1 })
    return false
  }
  return ++hit.n > max
}
const headers = { 'Cache-Control': 'no-store' }
export const ok = (data: unknown) => Response.json(data, { headers })
export const fail = (status: number, message: string) => Response.json({ message }, { status, headers })
