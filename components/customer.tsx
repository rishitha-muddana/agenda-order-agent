'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CustomerCommand } from '@/lib/commands'
import type { Thread } from '@/lib/thread'
import { Phone } from './phone'

function identity(room: string) {
  const key = `agenda-${room}`
  const fresh = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')
  try {
    const old = localStorage.getItem(key)
    if (old) return old
    localStorage.setItem(key, fresh)
  } catch {
    // Private browsing: the visit still works, it just isn’t remembered.
  }
  return fresh
}

export function Customer({ room }: { room: string }) {
  const [thread, setThread] = useState<Thread | null>(null)
  const [problem, setProblem] = useState('')
  const me = useRef('')
  const url = useCallback(() => `/api/rooms/${room}?customer=${(me.current ||= identity(room))}`, [room])
  const load = useCallback(async () => {
    try {
      const res = await fetch(url())
      const data = await res.json()
      if (res.ok) setThread(data)
      setProblem(res.ok ? '' : data.message)
      return res.status !== 404
    } catch {
      setProblem('No connection. Trying again.')
      return true
    }
  }, [url])
  useEffect(() => {
    let stop = false
    let timer: ReturnType<typeof setTimeout>
    const poll = async () => {
      const again = await load()
      if (!stop && again) timer = setTimeout(poll, 700)
    }
    void poll()
    return () => {
      stop = true
      clearTimeout(timer)
    }
  }, [load])
  const send = async (c: CustomerCommand) => {
    const res = await fetch(url(), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c) }).catch(() => null)
    if (!res) return setProblem('No connection. Try that again.')
    if (!res.ok) return setProblem((await res.json()).message)
    await load()
  }
  return (
    <main className="solo">
      {problem && <p className="error" role="alert">{problem}</p>}
      {thread ? <Phone solo thread={thread} send={send} note="Demo shop, no real payments" /> : !problem && <p className="hush">Opening the shop…</p>}
    </main>
  )
}
