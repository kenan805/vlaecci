import type { Metadata } from 'next'
import { Playfair_Display, DM_Sans } from 'next/font/google'
import './globals.css'
import { NavigationLoader } from '@/components/NavigationLoader'
import { CartProvider } from '@/lib/cart'
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_OG_IMAGE,
  DEFAULT_TITLE,
  SITE_LOCALE,
  SITE_NAME,
  SITE_URL,
  isIndexable,
} from '@/lib/site'

const playfair = Playfair_Display({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-playfair',
})
const dmSans = DM_Sans({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-dm-sans',
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: DEFAULT_TITLE, template: `%s | ${SITE_NAME}` },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  // Pages without their own canonical (404, admin, cart) don't get one, so none is set here.
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: SITE_LOCALE,
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  robots: isIndexable() ? { index: true, follow: true } : { index: false, follow: false },
  // Search Console "URL prefix" verification (fallback when the DNS TXT record can't be used).
  // Set GOOGLE_SITE_VERIFICATION in Vercel → Production to the token from the HTML-tag method.
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }
    : {}),
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="az" className={`scroll-smooth ${playfair.variable} ${dmSans.variable}`}>
      <body className="antialiased min-h-screen bg-cream-50 text-brown-100 font-sans">
        <NavigationLoader />
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  )
}
