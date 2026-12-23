import Link from 'next/link'
import { Mark } from './mark'
export const Header = ({ film }: { film: boolean }) => (
  <header className="site">
    <Link href="/" className="brand"><Mark />Agenda</Link>
    <nav aria-label="Main">
      {film && <Link href="/#film">Film</Link>}
      <Link href="/method">How it decides</Link>
      {process.env.NEXT_PUBLIC_REPO_URL && <a href={process.env.NEXT_PUBLIC_REPO_URL}>GitHub</a>}
    </nav>
  </header>
)
export const Footer = () => (
  <footer className="site">
    <p>Marigold Bakery is fictional, and no payment here is real.</p>
    <p>Built by Rishitha Muddana</p>
  </footer>
)
