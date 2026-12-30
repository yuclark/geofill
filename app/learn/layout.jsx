import {Map} from 'lucide-react'
import Link from 'next/link'
import s from './learn.module.css'

export default function LearnLayout({children}) {
  return <div className={s.field}>
    <nav className={s.nav} aria-label="Learning navigation">
      <Link href="/" className={s.brand}><img alt="" src="/icon.svg"/>Geo<span>Fill</span></Link>
      <Link href="/learn">Learn</Link>
      <Link href="/"><Map aria-hidden="true"/>Map</Link>
    </nav>
    <main className={s.page}>{children}</main>
    <footer className={s.footer}>
      <Link href="/learn">All lessons</Link>
      <a href="/learn#countries">Country profiles</a>
      <Link href="/compare">Popular comparisons</Link>
    </footer>
  </div>
}
