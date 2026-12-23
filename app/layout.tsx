import '@fontsource-variable/rethink-sans'
import './agenda.css'
import type { Metadata, Viewport } from 'next'
const url = process.env.PUBLIC_SITE_URL
export const metadata: Metadata = {
  authors: [{ name: 'Rishitha Muddana' }],
  title: { default: 'Agenda · Should you take this order?', template: '%s · Agenda' },
  description: 'An agent that decides whether a small business should take an order, explains why, and follows the job until it’s paid.',
  ...(url && /^https:\/\/[a-z0-9.-]+$/i.test(url) && {
    metadataBase: new URL(url),
    openGraph: { images: [{ url: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/agenda.png`, width: 1440, height: 900, alt: 'Agenda weighing a cupcake order' }] },
  }),
}
export const viewport: Viewport = { themeColor: '#ffc9d6' }
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
