import qrcode from 'qrcode-generator'
import type { Room } from './use-shop'

export function Connect({ room, back }: { room: Room; back: () => void }) {
  const qr = qrcode(0, 'M')
  qr.addData(room.link)
  qr.make()
  const n = qr.getModuleCount()
  let d = ''
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`
  return (
    <section className="phone connect" aria-label="Connect your phone">
      <header>
        <b>Scan to become the customer</b>
        <span>This screen stays the bakery</span>
      </header>
      <a href={room.link} target="_blank" rel="noreferrer" aria-label="Open the customer view">
        <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} shapeRendering="crispEdges" role="img" aria-label="QR code for the customer view"><path d={d} fill="var(--ink)" /></svg>
      </a>
      <p>No camera handy? Click the code to open the customer’s side in a new tab.</p>
      <button onClick={back}>Back to one screen</button>
    </section>
  )
}
