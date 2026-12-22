/**
 * schema.org JSON-LD builders (https://developers.google.com/search/docs/appearance/structured-data).
 * Everything here is derived from real site data: no invented ratings, reviews, stock,
 * shipping or return details. Fields we don't have (GTIN, shipping, returns) are omitted.
 */
import type { BlogPost } from './blog'
import type { ProductDetail, ProductReview } from './products'
import { variantSize, type ProductVariant } from './variants'
import { SITE_NAME, SITE_URL, DEFAULT_DESCRIPTION, absoluteUrl } from './site'
import { isValidAzPhone, toE164AzPhone } from './phone'

type JsonLdObject = Record<string, unknown>

export const ORGANIZATION_ID = `${SITE_URL}/#organization`
export const WEBSITE_ID = `${SITE_URL}/#website`
const CURRENCY = 'AZN'
/** Reviews embedded in the markup; the aggregate still counts every approved review. */
const MAX_REVIEWS = 10

const price = (n: number) => n.toFixed(2)
const brand = { '@type': 'Brand', name: SITE_NAME }

/**
 * Active products are sold to order; the shop has no stock tracking (agreed: active = in stock).
 * Merchant listings need a price above zero, so a zero price gets no offer at all.
 */
function offer(url: string, amount: number, sku?: string): JsonLdObject {
  if (!(amount > 0)) return {}
  return {
    '@type': 'Offer',
    url,
    ...(sku ? { sku } : {}),
    price: price(amount),
    priceCurrency: CURRENCY,
    availability: 'https://schema.org/InStock',
    itemCondition: 'https://schema.org/NewCondition',
  }
}

/** pg returns timestamps as Date objects at runtime even though the row type says string. */
function isoDate(value: unknown): { datePublished?: string } {
  const d = new Date(value as string)
  return Number.isNaN(d.getTime()) ? {} : { datePublished: d.toISOString().slice(0, 10) }
}

function offerNode(url: string, amount: number, sku?: string): JsonLdObject {
  const o = offer(url, amount, sku)
  return Object.keys(o).length > 0 ? { offers: o } : {}
}

function reviewNodes(reviews: ProductReview[]): JsonLdObject[] {
  // Google requires a real author name; anonymous reviews only count towards the aggregate.
  return reviews
    .filter((r) => r.authorName.trim() !== '' && r.rating >= 1 && r.rating <= 5)
    .slice(0, MAX_REVIEWS)
    .map((r) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: r.authorName.trim() },
      ...isoDate(r.createdAt),
      reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5, worstRating: 1 },
      ...(r.comment.trim() ? { reviewBody: r.comment.trim() } : {}),
    }))
}

function ratingNodes(product: ProductDetail): JsonLdObject {
  if (product.rating.count < 1) return {}
  const reviews = reviewNodes(product.reviews)
  return {
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: Number(product.rating.average.toFixed(2)),
      reviewCount: product.rating.count,
      bestRating: 5,
      worstRating: 1,
    },
    ...(reviews.length > 0 ? { review: reviews } : {}),
  }
}

function plainText(text: string, max = 5000): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean
}

/**
 * Product page markup. One sellable option → Product + Offer. Several active size variants →
 * ProductGroup with one Product per variant (Google's variant markup), all on this one URL.
 */
export function productJsonLd(product: ProductDetail): JsonLdObject {
  const url = absoluteUrl(`/mehsullar/${product.slug}`)
  const images = product.images.map(absoluteUrl)
  const description = plainText(product.description || product.howToUse || product.ingredients || product.name)
  const category = product.category.name || undefined
  const variants = product.variants.filter((v) => v.isActive)

  const common = {
    name: product.name,
    description,
    ...(images.length > 0 ? { image: images } : {}),
    brand,
    ...(category ? { category } : {}),
  }

  if (variants.length <= 1) {
    const only = variants[0]
    return {
      '@context': 'https://schema.org',
      '@type': 'Product',
      '@id': `${url}#product`,
      url,
      sku: only?.id ?? product.id,
      ...common,
      ...(only ? { size: variantSize(only) } : {}),
      ...offerNode(url, only ? only.price : product.price),
      ...ratingNodes(product),
    }
  }

  const variantNode = (v: ProductVariant): JsonLdObject => {
    const own = product.variantImages && v.images.length > 0 ? v.images.map(absoluteUrl) : images
    const size = variantSize(v)
    return {
      '@type': 'Product',
      sku: v.id,
      name: `${product.name} — ${size}${v.label ? ` (${v.label})` : ''}`,
      description,
      ...(own.length > 0 ? { image: own } : {}),
      brand,
      size,
      // Google's single-page variant pattern: each variant offer links to the page with that
      // variant preselected; the canonical URL stays the plain product page.
      ...offerNode(`${url}?variant=${encodeURIComponent(v.id)}`, v.price, v.id),
    }
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'ProductGroup',
    '@id': `${url}#product`,
    url,
    productGroupID: product.id,
    variesBy: 'https://schema.org/size',
    ...common,
    hasVariant: variants.map(variantNode),
    ...ratingNodes(product),
  }
}

/** Breadcrumb trail; pass the same items the visible <Breadcrumbs> shows. */
export function breadcrumbJsonLd(items: { name: string; href?: string }[]): JsonLdObject {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      // The last item is the current page; Google uses the page URL for it.
      ...(c.href ? { item: absoluteUrl(c.href) } : {}),
    })),
  }
}

/** Blog article. The shop itself is the author: posts have no named writer. */
export function blogPostJsonLd(post: BlogPost, description: string): JsonLdObject {
  const url = absoluteUrl(`/bloq/${post.slug}`)
  const shop = { '@type': 'Organization', '@id': ORGANIZATION_ID, name: SITE_NAME, url: SITE_URL }
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    mainEntityOfPage: url,
    headline: post.title,
    description,
    ...(post.coverImage ? { image: [absoluteUrl(post.coverImage)] } : {}),
    ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
    ...(post.updatedAt ? { dateModified: post.updatedAt } : {}),
    inLanguage: 'az',
    author: shop,
    publisher: { ...shop, logo: { '@type': 'ImageObject', url: absoluteUrl('/logo-mark.png'), width: 512, height: 512 } },
  }
}

/** Home page: the business (an online store) and the website itself. */
export function siteJsonLd({ phone, instagramHandle }: { phone: string; instagramHandle: string }): JsonLdObject {
  const telephone = isValidAzPhone(phone) ? toE164AzPhone(phone) : ''
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'OnlineStore',
        '@id': ORGANIZATION_ID,
        name: SITE_NAME,
        url: SITE_URL,
        logo: { '@type': 'ImageObject', url: absoluteUrl('/logo-mark.png'), width: 512, height: 512 },
        image: absoluteUrl('/logo-full.png'),
        description: DEFAULT_DESCRIPTION,
        ...(instagramHandle ? { sameAs: [`https://www.instagram.com/${instagramHandle}`] } : {}),
        ...(telephone
          ? {
              telephone,
              contactPoint: {
                '@type': 'ContactPoint',
                contactType: 'customer service',
                telephone,
                areaServed: 'AZ',
                availableLanguage: ['az'],
              },
            }
          : {}),
      },
      {
        '@type': 'WebSite',
        '@id': WEBSITE_ID,
        name: SITE_NAME,
        url: SITE_URL,
        inLanguage: 'az',
        publisher: { '@id': ORGANIZATION_ID },
      },
    ],
  }
}
