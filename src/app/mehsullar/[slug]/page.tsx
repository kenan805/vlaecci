import type { Metadata } from 'next'
import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { ProductDetail } from '@/components/ProductDetail'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { JsonLd } from '@/components/JsonLd'
import { notFound, permanentRedirect } from 'next/navigation'
import { findRenamedProductSlug, getProductBySlug, type ProductDetail as ProductDetailData } from '@/lib/products'
import { listHairTypes } from '@/lib/hair-types'
import { listProductQuestions } from '@/lib/product-questions'
import { absoluteUrl, pageMetadata, toMetaDescription } from '@/lib/site'
import { productJsonLd } from '@/lib/structured-data'

export const dynamic = 'force-dynamic'
export const dynamicParams = true

type Params = { params: Promise<{ slug: string }> }
type PageProps = Params & { searchParams: Promise<{ variant?: string | string[] }> }

/**
 * Resolves the product or ends the request. Called from generateMetadata, which Next.js
 * awaits before streaming starts, so a missing product gets a real 404 status (not a 200
 * page streamed behind the root loading UI) and a mixed-case slug a real 308.
 */
async function loadProduct(slug: string): Promise<ProductDetailData> {
  const lower = slug.toLowerCase()
  if (slug !== lower) permanentRedirect(`/mehsullar/${encodeURIComponent(lower)}`)
  const product = await getProductBySlug(slug)
  if (product) return product
  // An old URL of a product whose link was renamed in the admin → 308 to its current URL.
  const renamed = await findRenamedProductSlug(slug)
  if (renamed) permanentRedirect(`/mehsullar/${encodeURIComponent(renamed)}`)
  notFound()
}

function productDescription(product: ProductDetailData): string {
  const source = product.description || product.howToUse || product.ingredients
  return source
    ? toMetaDescription(source)
    : toMetaDescription(`${product.name} — VLAECCI saç baxım məhsulu. Qiymət: ${product.price} ₼.`)
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params
  const product = await loadProduct(slug)
  return pageMetadata({
    title: product.name,
    description: productDescription(product),
    path: `/mehsullar/${product.slug}`,
    images: product.images.slice(0, 4).map((url) => ({ url, alt: product.name })),
  })
}

export default async function ProductPage({ params, searchParams }: PageProps) {
  const { slug } = await params
  const { variant } = await searchParams
  const [product, hairTypes] = await Promise.all([loadProduct(slug), listHairTypes(true)])
  const questions = await listProductQuestions(product.id).catch((err) => {
    console.error('Product questions error:', err)
    return []
  })

  const crumbs = [
    { name: 'Ana səhifə', href: '/' },
    { name: 'Məhsullar', href: '/mehsullar' },
    { name: product.name },
  ]

  return (
    <>
      <Header />
      <main className="pt-24 pb-16 min-h-screen">
        <JsonLd data={productJsonLd(product)} />
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: crumbs.map((c, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: c.name,
              // The last item is the current page; Google uses the page URL for it.
              ...(c.href ? { item: absoluteUrl(c.href) } : {}),
            })),
          }}
        />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 mb-8">
          <Breadcrumbs items={crumbs} />
        </div>
        <ProductDetail
          product={product}
          questions={questions}
          hairTypes={hairTypes.map(({ id, label }) => ({ id, label }))}
          initialVariantId={typeof variant === 'string' ? variant : null}
        />
      </main>
      <Footer />
    </>
  )
}
