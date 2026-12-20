import type { Metadata } from 'next'

/** The cart is per-visitor state with no searchable content. */
export const metadata: Metadata = {
  title: 'Səbət',
  robots: { index: false, follow: true },
}

export default function CartLayout({ children }: { children: React.ReactNode }) {
  return children
}
