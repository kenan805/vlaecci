import type { Metadata } from 'next'
import { getRuntimeEnv } from './app-env'

/** Canonical production origin. www.vlaecci.com redirects here at the Vercel level. */
export const SITE_URL = 'https://vlaecci.com'
export const SITE_NAME = 'VLAECCI'
export const SITE_LOCALE = 'az_AZ'
export const DEFAULT_TITLE = 'VLAECCI | Dermatoloq Təsdiqli Saç Baxımı'
export const DEFAULT_DESCRIPTION =
  'Saç tökülməsi, zəif saç və yavaş böyümə problemi yaşayan qadınlar üçün təbii, dermatoloq təsdiqli saç baxım məhsulları.'
/** Fallback share image (the full brand logo). */
export const DEFAULT_OG_IMAGE = { url: '/logo-full.png', width: 640, height: 760, alt: 'VLAECCI' }

/**
 * Only the production deployment may be indexed. Preview (dev branch), Vercel CLI and local
 * builds serve other data and must never compete with vlaecci.com in search results.
 */
export function isIndexable(): boolean {
  return getRuntimeEnv() === 'production'
}

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path
  // Same form as the canonical and sitemap entry for the home page.
  if (path === '/' || path === '') return SITE_URL
  return `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`
}

/** Plain-text meta description: collapses whitespace and cuts on a word boundary. */
export function toMetaDescription(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max - 1)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–-]+$/, '')}…`
}

interface PageMetadataInput {
  /** Page title without the brand suffix (the root layout's template adds " | VLAECCI"). */
  title?: string
  description?: string
  /** Site-relative path, e.g. "/mehsullar". Used for the canonical URL and og:url. */
  path: string
  images?: { url: string; width?: number; height?: number; alt?: string }[]
  type?: 'website' | 'article'
}

/**
 * Per-page metadata with a canonical URL and complete Open Graph / Twitter tags.
 * Next.js replaces (not merges) openGraph objects between segments, so every page builds the
 * full set here instead of relying on the root layout.
 */
export function pageMetadata({ title, description, path, images, type = 'website' }: PageMetadataInput): Metadata {
  const fullTitle = title ? `${title} | ${SITE_NAME}` : DEFAULT_TITLE
  const desc = description || DEFAULT_DESCRIPTION
  const ogImages = images && images.length > 0 ? images : [DEFAULT_OG_IMAGE]
  return {
    ...(title ? { title } : { title: { absolute: DEFAULT_TITLE } }),
    description: desc,
    alternates: { canonical: path },
    openGraph: {
      type,
      siteName: SITE_NAME,
      locale: SITE_LOCALE,
      url: path,
      title: fullTitle,
      description: desc,
      images: ogImages,
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description: desc,
      images: ogImages.map((i) => i.url),
    },
  }
}
