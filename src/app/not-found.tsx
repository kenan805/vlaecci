import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'

export const metadata = { title: 'Səhifə tapılmadı', robots: { index: false, follow: true } }

/** Served with HTTP 404 (Next.js also adds noindex) for unknown URLs and unavailable products. */
export default function NotFound() {
  return (
    <>
      <Header />
      <main className="pt-24 md:pt-28 pb-16 min-h-screen">
        <div className="max-w-xl mx-auto px-4 sm:px-6 py-16 text-center">
          <p className="text-sm font-medium tracking-[0.25em] text-accent-rose mb-3">404</p>
          <h1 className="font-serif text-3xl md:text-4xl font-medium text-brown-300 mb-3">Səhifə tapılmadı</h1>
          <p className="text-brown-100/80 mb-8">
            Axtardığınız səhifə və ya məhsul mövcud deyil, ya da artıq satışda deyil.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/mehsullar"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-brown-300 text-cream-50 font-medium hover:bg-brown-400 transition-colors"
            >
              Məhsullara bax
              <ArrowRight size={16} />
            </Link>
            <Link
              href="/"
              className="inline-flex items-center justify-center px-6 py-3 rounded-full border border-sand-200 text-brown-100 font-medium hover:bg-sand-200/40 hover:text-brown-300 transition-colors"
            >
              Ana səhifə
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </>
  )
}
