'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fromCustomer, fromOwner, Refused, type CustomerCommand, type OwnerCommand } from '@/lib/commands'
import { next, receive } from '@/lib/loop'
import { replay } from '@/lib/state'
import type { AgendaEvent, EventBody } from '@/lib/types'
import { understand } from '@/lib/understand'

export const BEAT = 900
export type Room = { room: string; key: string; link: string }
const me = 'you'

/**
 * Runs the shop. By default everything happens in this tab. Once a phone is connected the same
 * engine runs on the server and this hook just follows it.
 */
export function useShop(first?: string) {
  const [events, setEvents] = useState<AgendaEvent[]>([])
  const [room, setRoom] = useState<Room | null>(null)
  const [error, setError] = useState('')
  const log = useRef<AgendaEvent[]>([])
  const branch = useRef(-1)
  const write = useCallback((list: AgendaEvent[]) => {
    log.current = list
    setEvents(list)
  }, [])
  const put = useCallback((b: EventBody) => write([...log.current, { n: log.current.length + 1, at: Date.now(), ...b } as AgendaEvent]), [write])

  useEffect(() => {
    if (room || log.current.length || !first) return
    const t = setTimeout(() => put({ type: 'message.received', customer: me, message: 'message-1', text: first }), 700)
    return () => clearTimeout(t)
  }, [first, put, room])

  const state = useMemo(() => replay(events), [events])
  const busy = !!state.unread.length || next(state) !== null

  useEffect(() => {
    if (room || !busy) return
    const t = setTimeout(() => {
      const s = replay(log.current)
      const m = s.unread[0]
      const step = m ? receive(s, m, understand(m.text, s.day), 'rules', `order-${log.current.length + 1}`) : next(s)
      if (step) put(step)
    }, BEAT)
    return () => clearTimeout(t)
  }, [busy, events, put, room])

  const headers = room ? { 'content-type': 'application/json', 'x-owner-key': room.key } : undefined
  const post = async (body: unknown) => {
    const res = await fetch(`/api/rooms/${room!.room}`, { method: 'POST', headers, body: JSON.stringify(body) })
    if (!res.ok) throw new Refused((await res.json().catch(() => null))?.message ?? 'Couldn’t reach the shop. Try again.')
  }

  useEffect(() => {
    if (!room) return
    let stop = false
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      try {
        const res = await fetch(`/api/rooms/${room.room}?branch=${branch.current}&after=${log.current.length}`, { headers: { 'x-owner-key': room.key } })
        if (stop) return
        if (res.ok) {
          const data = (await res.json()) as { branch: number; events: AgendaEvent[] }
          if (data.branch !== branch.current) write(data.events)
          else if (data.events.length) write([...log.current, ...data.events])
          branch.current = data.branch
          setError('')
        } else setError((await res.json().catch(() => null))?.message ?? 'Lost the connection. Retrying.')
      } catch {
        if (!stop) setError('Lost the connection. Retrying.')
      }
      if (!stop) timer = setTimeout(poll, 600)
    }
    void poll()
    return () => {
      stop = true
      clearTimeout(timer)
    }
  }, [room, write])

  const attempt = async (work: () => void | Promise<void>) => {
    setError('')
    try {
      await work()
      return true
    } catch (e) {
      setError(e instanceof Refused ? e.message : 'Couldn’t reach the shop. Try again.')
      return false
    }
  }
  return {
    events, state, busy, room, error,
    owner: (c: OwnerCommand) => attempt(() => (room ? post(c) : put(fromOwner(replay(log.current), c)))),
    customer: (c: CustomerCommand) => attempt(() => put(fromCustomer(replay(log.current), me, c, `message-${log.current.length + 1}`))),
    rewind: (n: number, choose?: { order: string; option: number }) =>
      attempt(() => {
        if (room) return post({ type: 'rewind', n, choose })
        const past = log.current.slice(0, n)
        const extra = choose && fromOwner(replay(past), { type: 'choose', ...choose })
        write(extra ? [...past, { n: past.length + 1, at: Date.now(), ...extra } as AgendaEvent] : past)
      }),
    restart: () => {
      setError('')
      branch.current = -1
      setRoom(null)
      write([])
    },
    connect: () =>
      attempt(async () => {
        const res = await fetch('/api/rooms', { method: 'POST' })
        const data = await res.json().catch(() => null)
        if (!res.ok) throw new Refused(data?.message ?? 'Phone mode isn’t available here.')
        const host = data.lan && ['localhost', '127.0.0.1'].includes(location.hostname) ? `http://${data.lan}:${location.port}` : location.origin
        branch.current = -1
        write([])
        setRoom({ room: data.room, key: data.key, link: `${host}/phone/${data.room}` })
      }),
  }
}
export type ShopHandle = ReturnType<typeof useShop>
