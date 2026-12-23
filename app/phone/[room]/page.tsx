import { Customer } from '@/components/customer'
import type { Metadata } from 'next'
export const metadata: Metadata = { title: 'Order from Marigold Bakery', robots: { index: false }, referrer: 'no-referrer' }
export default async function Page({ params }: { params: Promise<{ room: string }> }) {
  return <Customer room={(await params).room} />
}
