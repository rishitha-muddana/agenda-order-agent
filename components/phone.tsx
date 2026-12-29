'use client'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { CustomerCommand } from '@/lib/commands'
import { shop } from '@/lib/shop'
import type { Thread } from '@/lib/thread'

export const samples = ['60 cupcakes for Saturday', 'A birthday cake for Tuesday', '100 cookies tomorrow']
type Speech = { lang: string; onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void; onend: () => void; start(): void; stop(): void }
const speech = () => {
  const w = window as unknown as Record<string, (new () => Speech) | undefined>
  return window.isSecureContext && window.self === window.top ? (w.SpeechRecognition ?? w.webkitSpeechRecognition) : undefined
}

const never = () => () => {}

export function Phone({ thread, send, readOnly, note, solo }: { thread: Thread; send: (c: CustomerCommand) => unknown; readOnly?: boolean; note?: string; solo?: boolean }) {
  const [text, setText] = useState('')
  const canTalk = useSyncExternalStore(never, () => !!speech(), () => false)
  const [listening, setListening] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const mic = useRef<Speech | null>(null)
  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }, [thread.bubbles.length, thread.typing, thread.offers.length, thread.bills.length])
  const several = thread.offers.length + thread.bills.length > 1
  const say = (t: string) => {
    if (!t.trim()) return
    send({ type: 'say', text: t.trim() })
    setText('')
  }
  const talk = () => {
    if (listening) return mic.current?.stop()
    const S = speech()
    if (!S) return
    const r = (mic.current = new S())
    r.lang = 'en-US'
    r.onresult = (e) => setText(e.results[0][0].transcript)
    r.onend = () => setListening(false)
    setListening(true)
    r.start()
  }
  return (
    <section className="phone" aria-label="The customer’s phone">
      <header>
        {solo ? <h1>{shop.name}</h1> : <b>{shop.name}</b>}
        <span>{note ?? 'You’re the customer'}</span>
      </header>
      <div className="chat" ref={scroller} role="log" aria-label="Messages" tabIndex={0}>
        {!thread.bubbles.length && <p className="hush">Order something. Agenda answers for the bakery.</p>}
        {thread.bubbles.map((b) => (
          <p key={b.n} className={`bubble ${b.from}${b.receipt ? ' receipt' : ''}`}>
            {b.text}
          </p>
        ))}
        {thread.typing && (
          <p className="bubble shop typing" role="img" aria-label="The bakery is typing">
            <i /><i /><i />
          </p>
        )}
        {!readOnly && thread.offers.map((o) => (
          <div className="choices" key={o.order} role="group" aria-label={o.what}>
            {several && <p>{o.what}</p>}
            <button className="main" onClick={() => send({ type: 'pay', order: o.order })}>Pay {o.deposit} deposit</button>
            {o.canPushBack && <button onClick={() => send({ type: 'pushback', order: o.order })}>It has to be that day</button>}
          </div>
        ))}
        {!readOnly && thread.bills.map((o) => (
          <div className="choices" key={o.order} role="group" aria-label={o.what}>
            {several && <p>{o.what}</p>}
            <button className="main" onClick={() => send({ type: 'settle', order: o.order })}>Pay the last {o.amount}</button>
          </div>
        ))}
      </div>
      {!readOnly && (
        <footer>
          <div className="chips">
            {samples.map((s) => <button key={s} onClick={() => say(s)}>{s}</button>)}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); say(text) }}>
            <input id="message" aria-label="Your message" placeholder={listening ? 'Listening…' : 'Type your own order'} maxLength={400} value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
            {canTalk && (
              <button type="button" className="round" aria-label={listening ? 'Stop listening' : 'Speak your order'} aria-pressed={listening} onClick={talk}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
              </button>
            )}
            <button className="round send" aria-label="Send">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20V5m-6 6 6-6 6 6" /></svg>
            </button>
          </form>
        </footer>
      )}
    </section>
  )
}
