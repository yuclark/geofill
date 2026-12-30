import localFont from 'next/font/local'
import {SITE_NAME, SITE_URL} from '../lib/seo'
import './globals.css'
import './explorer.css'

const geist = localFont({
  src: '../node_modules/next/dist/next-devtools/server/font/geist-latin.woff2',
  weight: '100 900',
  display: 'swap',
  variable: '--geist'
})

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ffffff'
}

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'GeoFill — True Size of Countries: Interactive Country Size Comparison Map',
    template: '%s | GeoFill'
  },
  description: 'Compare the true size of countries on an equal-area world map by pouring one country into another. Explore real land areas in km², exact overflow copies, and distortion-free country comparisons.',
  icons: {
    icon: [
      {url: '/icon.svg', type: 'image/svg+xml'},
      {url: '/favicon.ico', sizes: 'any'},
      {url: '/app-192.png', sizes: '192x192', type: 'image/png'}
    ],
    shortcut: '/favicon.ico',
    apple: '/app-192.png'
  },
  applicationName: SITE_NAME,
  keywords: [
    'true size of countries',
    'true size map',
    'compare country sizes',
    'country size comparison',
    'country area comparison',
    'equal area world map',
    'Mercator distortion map',
    'interactive world map',
    'how big is country',
    'GeoFill'
  ],
  authors: [{name: SITE_NAME}],
  creator: SITE_NAME,
  alternates: {
    canonical: '/'
  },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    url: SITE_URL,
    title: 'GeoFill — True Size of Countries: Interactive Country Size Comparison Map',
    description: 'Pour one country into another on an equal-area map to see real country sizes, exact percentages, and true overflow copies without Mercator distortion.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'GeoFill equal-area map showing the Philippines poured into Mongolia at 19.18%'
      }
    ]
  },
  twitter: {
    card: 'summary_large_image',
    title: 'GeoFill — True Size of Countries Map',
    description: 'Pour any country into another to compare real country sizes and exact overflow copies without Mercator distortion.',
    images: ['/og-image.png']
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1
    }
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || 'z1EK7LlthObTWntj9-3h-blAgMQREJ7y8ORih83edkI'
  }
}

export default function Layout({children}) {
  return <html lang="en" className={geist.variable}><body>{children}</body></html>
}
