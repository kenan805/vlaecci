/**
 * Google Merchant Center product feed (RSS 2.0 with the g: namespace).
 * Built from the same queries and rules as the product pages and their structured data, so the
 * feed, the page and the JSON-LD always agree on ids, prices, images and availability.
 */
import type { ProductListItem } from './products'
import { variantImages, variantSize, type ProductVariant } from './variants'
import { SITE_NAME, SITE_URL, DEFAULT_DESCRIPTION, absoluteUrl } from './site'

const CURRENCY = 'AZN'
const MAX_TITLE = 150
const MAX_DESCRIPTION = 5000
const MAX_ADDITIONAL_IMAGES = 10

export interface FeedItem {
  id: string
  title: string
  description: string
  link: string
  imageLink: string
  additionalImageLinks: string[]
  price: string
  productType?: string
  itemGroupId?: string
  size?: string
}

export interface SkippedItem {
  id: string
  name: string
  reason: string
}

function plain(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean
}

/**
 * One item per sellable option. Ids match the structured data `sku`: the variant id when the
 * product has variants, otherwise the product id. Several variants share an item_group_id and
 * link to the page with that variant preselected (?variant=<id>).
 */
export function buildFeedItems(products: ProductListItem[]): { items: FeedItem[]; skipped: SkippedItem[] } {
  const items: FeedItem[] = []
  const skipped: SkippedItem[] = []

  for (const p of products) {
    const pageUrl = absoluteUrl(`/mehsullar/${p.slug}`)
    const description = plain(p.description || p.name || DEFAULT_DESCRIPTION, MAX_DESCRIPTION)
    const productType = p.category?.name || undefined
    const variants = (p.variants ?? []).filter((v) => v.isActive)
    const grouped = variants.length > 1

    const options: { id: string; name: string; price: number; images: string[]; variant?: ProductVariant }[] =
      variants.length === 0
        ? [{ id: p.id, name: p.name, price: p.price, images: p.images }]
        : variants.map((v) => ({
            id: v.id,
            name: grouped
              ? `${p.name} — ${variantSize(v)}${v.label ? ` (${v.label})` : ''}`
              : p.name,
            price: v.price,
            images: variantImages(p.images, v, p.variantImages),
            variant: v,
          }))

    for (const o of options) {
      // Both are required by Merchant Center; such items would only be disapproved.
      if (!(o.price > 0)) {
        skipped.push({ id: o.id, name: o.name, reason: 'Qiymət 0-dır' })
        continue
      }
      if (o.images.length === 0) {
        skipped.push({ id: o.id, name: o.name, reason: 'Şəkil yoxdur' })
        continue
      }
      const images = o.images.map(absoluteUrl)
      items.push({
        id: o.id,
        title: plain(o.name, MAX_TITLE),
        description,
        link: grouped ? `${pageUrl}?variant=${encodeURIComponent(o.id)}` : pageUrl,
        imageLink: images[0],
        additionalImageLinks: images.slice(1, 1 + MAX_ADDITIONAL_IMAGES),
        price: `${o.price.toFixed(2)} ${CURRENCY}`,
        productType,
        ...(grouped ? { itemGroupId: p.id } : {}),
        ...(o.variant ? { size: variantSize(o.variant) } : {}),
      })
    }
  }

  return { items, skipped }
}

function xml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // Control characters are not allowed in XML 1.0.
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
}

const tag = (name: string, value: string | undefined) => (value ? `<${name}>${xml(value)}</${name}>` : '')

export function renderFeed(items: FeedItem[]): string {
  const body = items
    .map((i) =>
      [
        '<item>',
        tag('g:id', i.id),
        tag('g:title', i.title),
        tag('g:description', i.description),
        tag('g:link', i.link),
        tag('g:image_link', i.imageLink),
        ...i.additionalImageLinks.map((url) => tag('g:additional_image_link', url)),
        // No stock tracking: an active product is available to order (same as the page markup).
        tag('g:availability', 'in_stock'),
        tag('g:price', i.price),
        tag('g:condition', 'new'),
        tag('g:brand', SITE_NAME),
        // Own-brand products without barcodes (GTIN) or manufacturer part numbers.
        tag('g:identifier_exists', 'no'),
        tag('g:product_type', i.productType),
        tag('g:item_group_id', i.itemGroupId),
        tag('g:size', i.size),
        '</item>',
      ]
        .filter(Boolean)
        .join('')
    )
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>${xml(SITE_NAME)}</title>
<link>${xml(SITE_URL)}</link>
<description>${xml(DEFAULT_DESCRIPTION)}</description>
${body}
</channel>
</rss>
`
}
