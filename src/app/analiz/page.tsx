import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { HairAnalysisForm } from '@/components/HairAnalysisForm'
import { pageMetadata } from '@/lib/site'

export const dynamic = 'force-dynamic'

export const metadata = pageMetadata({
  title: 'Pulsuz saç analizi',
  description:
    'Bir neçə suala cavab verin, saç tipinizə və probleminizə uyğun VLAECCI saç baxım tövsiyəsini dərhal alın.',
  path: '/analiz',
})

export default function AnalysisPage() {
  return (
    <>
      <Header />
      <main className="pt-24 md:pt-28 pb-16 min-h-screen">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <HairAnalysisForm />
        </div>
      </main>
      <Footer />
    </>
  )
}
