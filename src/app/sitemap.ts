import type { MetadataRoute } from 'next'
import { listPublishedPosts } from '@/lib/blog'
import { listIndexableProducts } from '@/lib/products'
import { SITE_URL } from '@/lib/site'

// Built per request from the database, so new, renamed or deactivated products show up
// (or drop out) immediately.
export const dynamic = 'force-dynamic'

const STATIC_PAGES: { path: string; priority: number; changeFrequency: 'daily' | 'weekly' | 'monthly' }[] = [
  { path: '/', priority: 1, changeFrequency: 'weekly' },
  { path: '/mehsullar', priority: 0.9, changeFrequency: 'daily' },
  { path: '/analiz', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/elaqe', priority: 0.4, changeFrequency: 'monthly' },
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // A database error propagates (500) so Google retries later instead of reading a sitemap
  // that is missing every product.
  const [products, posts] = await Promise.all([listIndexableProducts(), listPublishedPosts()])
  const newestProduct = products.reduce<Date | undefined>(
    (max, p) => (p.updatedAt && (!max || p.updatedAt > max) ? p.updatedAt : max),
    undefined
  )

  return [
    ...STATIC_PAGES.map(({ path, priority, changeFrequency }) => ({
      url: `${SITE_URL}${path === '/' ? '' : path}`,
      ...(path === '/mehsullar' && newestProduct ? { lastModified: newestProduct } : {}),
      changeFrequency,
      priority,
    })),
    ...products.map((p) => ({
      url: `${SITE_URL}/mehsullar/${encodeURIComponent(p.slug)}`,
      ...(p.updatedAt ? { lastModified: p.updatedAt } : {}),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    // The blog index joins only once there is something to read (it is noindex while empty).
    ...(posts.length > 0
      ? [{ url: `${SITE_URL}/bloq`, changeFrequency: 'weekly' as const, priority: 0.6 }]
      : []),
    ...posts.map((p) => ({
      url: `${SITE_URL}/bloq/${encodeURIComponent(p.slug)}`,
      ...(p.updatedAt ? { lastModified: p.updatedAt } : {}),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ]
}
