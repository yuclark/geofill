import localFont from 'next/font/local'
import './globals.css'

const geist = localFont({
  src: '../node_modules/next/dist/next-devtools/server/font/geist-latin.woff2',
  weight: '100 900',
  display: 'swap',
  variable: '--geist'
})

export const metadata = {
  title: 'GeoFill — Map of country sizes',
  description: 'Pour one country into another to explore how their areas compare.'
}

export default function Layout({children}) {
  return <html lang="en" className={geist.variable}><body>{children}</body></html>
}
