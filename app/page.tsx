import { Agenda } from '@/components/agenda'
import { Footer, Header } from '@/components/header'
import { film } from '@/lib/film'
// Two devices share a shop through the server: a static copy has none, and a serverless host needs a database.
const phone = !process.env.NEXT_PUBLIC_BASE_PATH && (!process.env.VERCEL || !!process.env.DATABASE_URL)
export default function Page() {
  return (
    <>
      <Header film={!!film} />
      <main><Agenda film={film} phone={phone} /></main>
      <Footer />
    </>
  )
}
