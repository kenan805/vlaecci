import type { MetadataRoute } from 'next'
import { SITE_URL, isIndexable } from '@/lib/site'

export const dynamic = 'force-dynamic'

export default function robots(): MetadataRoute.Robots {
  // Preview / dev deployments serve the dev database: keep crawlers out entirely.
  if (!isIndexable()) {
    return { rules: { userAgent: '*', disallow: '/' } }
  }
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/api/media/'],
      // JSON endpoints have no value in search. Product and review images under /api/media/
      // stay crawlable for Google Images and Merchant Center. /admin and /sebet are not
      // blocked here on purpose: they carry a noindex tag, which Google can only see if it
      // is allowed to crawl them.
      disallow: ['/api/'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
