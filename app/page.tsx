import { Agenda } from '@/components/agenda'
import { Footer, Header } from '@/components/header'
import { film } from '@/lib/film'
// A serverless host needs a database before two devices can share a shop.
const phone = !process.env.VERCEL || !!process.env.DATABASE_URL
export default function Page() {
  return (
    <>
      <Header film={!!film} />
      <main><Agenda film={film} phone={phone} /></main>
      <Footer />
    </>
  )
}
