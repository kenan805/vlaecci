import type { Metadata } from 'next'
import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { ProductGrid } from '@/components/ProductGrid'
import { listActiveProducts } from '@/lib/products'
import { pageMetadata } from '@/lib/site'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = pageMetadata({
  title: 'Məhsullar',
  description:
    'Saç tökülməsinə və zəif saç uzanmasına qarşı təbii, dermatoloq təsdiqli VLAECCI saç baxım məhsulları. Qiymətlərə baxın və onlayn sifariş edin.',
  path: '/mehsullar',
})

export default async function ProductsPage() {
  // Rendered on the server so every product link is in the HTML. If the query fails the grid
  // falls back to loading the list in the browser, as before.
  const products = await listActiveProducts().catch((err) => {
    console.error('Products page error:', err)
    return undefined
  })

  return (
    <>
      <Header />
      <main className="pt-24 pb-16 min-h-screen">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <h1 className="font-serif text-3xl md:text-4xl font-medium text-brown-300 mb-2">
            Məhsullar
          </h1>
          <p className="text-brown-100/80 mb-12">
            Dermatoloq təsdiqli saç baxım məhsullarımız.
          </p>
          <ProductGrid initialProducts={products} />
        </div>
      </main>
      <Footer />
    </>
  )
}
