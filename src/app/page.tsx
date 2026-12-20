import { Header } from '@/components/Header'
import { Hero } from '@/components/Hero'
import { BeforeAfter } from '@/components/BeforeAfter'
import { Benefits } from '@/components/Benefits'
import { Testimonials } from '@/components/Testimonials'
import { CTASection } from '@/components/CTASection'
import { Footer } from '@/components/Footer'
import { listResults, listTestimonials } from '@/lib/home-content'
import { pageMetadata } from '@/lib/site'
import { siteJsonLd } from '@/lib/structured-data'
import { getContactPhone } from '@/lib/site-settings'
import { DEFAULT_CONTACT_PHONE } from '@/lib/contact-phone'
import { JsonLd } from '@/components/JsonLd'

export const dynamic = 'force-dynamic'

export const metadata = pageMetadata({ path: '/' })

export default async function HomePage() {
  const [results, testimonials, phone] = await Promise.all([
    listResults({ home: true }).catch((err) => {
      console.error('Home results error:', err)
      return []
    }),
    listTestimonials(true).catch((err) => {
      console.error('Home testimonials error:', err)
      return []
    }),
    getContactPhone().catch(() => DEFAULT_CONTACT_PHONE),
  ])

  return (
    <>
      <Header />
      <main>
        <JsonLd
          data={siteJsonLd({
            phone,
            instagramHandle: process.env.NEXT_PUBLIC_INSTAGRAM_USERNAME || 'vlaecci',
          })}
        />
        <Hero />
        <BeforeAfter items={results} />
        <Benefits />
        <Testimonials items={testimonials} />
        <CTASection />
      </main>
      <Footer />
    </>
  )
}
