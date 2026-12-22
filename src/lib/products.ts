import { randomUUID } from 'crypto'
import { cache } from 'react'
import { query } from './db'
import { sanitizeImageUrls } from './parse-image-urls'
import { mapReviewRow, REVIEW_COLUMNS, REVIEW_FROM, type ReviewRow } from './reviews'
import { sortReviewsForDisplay } from './review-order'
import { isVariantUnit, type ProductVariant, type VariantUnit } from './variants'
import { listResults, type BeforeAfterResult } from './home-content'
import { getSlugRedirects } from './site-settings'

export function parseImages(images: unknown): string[] {
  if (Array.isArray(images)) return sanitizeImageUrls(images)
  if (typeof images === 'string') {
    try {
      const parsed = JSON.parse(images)
      return Array.isArray(parsed) ? sanitizeImageUrls(parsed) : []
    } catch {
      return []
    }
  }
  return []
}

export { parseImageUrls } from './parse-image-urls'

export interface ProductReview {
  id: string
  /** Empty when the customer left no name — shown as "Anonim". */
  authorName: string
  hairType: string
  hairTypeLabel: string
  rating: number
  comment: string
  images: string[]
  createdAt: string
}

/** Approved-review summary; hidden on the site when count is 0. */
export interface ProductRating {
  average: number
  count: number
}

export interface ProductDetail {
  id: string
  name: string
  slug: string
  description: string
  ingredients: string
  howToUse: string
  price: number
  images: string[]
  category: { name: string }
  variants: ProductVariant[]
  variantImages: boolean
  /** Active before/after results linked to this product. */
  beforeAfter: BeforeAfterResult[]
  /** Approved reviews only, in product page order (see sortReviewsForDisplay). */
  reviews: ProductReview[]
  rating: ProductRating
}

/** Memoized per request, so generateMetadata and the page share one set of queries. */
export const getProductBySlug = cache(async (slug: string): Promise<ProductDetail | null> => {
  const result = await query<{
    id: string
    name: string
    slug: string
    description: string
    ingredients: string | null
    how_to_use: string | null
    price: string
    images: unknown
    variant_images: boolean | null
    rating_avg: string | null
    rating_count: number | null
    category_name: string | null
  }>(
    `SELECT p.id, p.name, p.slug, p.description, p.ingredients, p.how_to_use,
            p.price, p.images, p.variant_images, p.rating_avg, p.rating_count, c.name AS category_name
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.slug = $1 AND COALESCE(p.status, 'active') = 'active'
       AND COALESCE(c.is_active, true) = true`,
    [slug]
  )

  const row = result.rows[0]
  if (!row) return null

  const variants = (await loadVariants([row.id], true)).get(row.id) ?? []
  const beforeAfter = await listResults({ productId: row.id })

  const reviewsResult = await query<ReviewRow>(
    `SELECT ${REVIEW_COLUMNS}
     FROM ${REVIEW_FROM}
     WHERE r.product_id = $1 AND r.status = 'approved'`,
    [row.id]
  )

  return {
    id: row.id,
    name: row.name.trim(),
    slug: row.slug,
    description: row.description || '',
    ingredients: row.ingredients || '',
    howToUse: row.how_to_use || '',
    price: Number(row.price),
    images: parseImages(row.images),
    category: { name: row.category_name || '' },
    variants,
    variantImages: row.variant_images ?? false,
    beforeAfter,
    reviews: sortReviewsForDisplay(
      reviewsResult.rows.map((r) => {
        const { id, authorName, hairType, hairTypeLabel, rating, comment, images, createdAt } = mapReviewRow(r)
        return { id, authorName, hairType, hairTypeLabel, rating, comment, images, createdAt }
      })
    ),
    rating: toRating(row.rating_avg, row.rating_count),
  }
})

export function toRating(avg: string | number | null, count: number | null): ProductRating {
  return { average: Number(avg) || 0, count: Number(count) || 0 }
}

/** Product card data for the public catalogue (/mehsullar and GET /api/products). */
export interface ProductListItem {
  id: string
  name: string
  slug: string
  description: string
  price: number
  images: string[]
  variants: ProductVariant[]
  variantImages: boolean
  rating: ProductRating
  category: { name: string }
}

/** Active products in active categories, newest first. */
export async function listActiveProducts(): Promise<ProductListItem[]> {
  const result = await query<{
    id: string
    name: string
    slug: string
    description: string
    price: string
    images: unknown
    variant_images: boolean | null
    rating_avg: string | null
    rating_count: number | null
    category_name: string
  }>(
    `SELECT p.id, p.name, p.slug, p.description, p.price, p.images, p.variant_images,
            p.rating_avg, p.rating_count, c.name AS category_name
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE COALESCE(p.status, 'active') = 'active'
       AND COALESCE(c.is_active, true) = true
     ORDER BY p.created_at DESC`
  )

  const variantsByProduct = await loadVariants(
    result.rows.map((p) => p.id),
    true
  )

  return result.rows.map((p) => ({
    id: p.id,
    name: p.name.trim(),
    slug: p.slug,
    description: p.description,
    price: Number(p.price),
    images: parseImages(p.images),
    variants: variantsByProduct.get(p.id) ?? [],
    variantImages: p.variant_images ?? false,
    rating: toRating(p.rating_avg, p.rating_count),
    category: { name: p.category_name },
  }))
}

/** Slugs and last-modified dates of every publicly visible product (same filter as the product page). */
export async function listIndexableProducts(): Promise<{ slug: string; updatedAt: Date | null }[]> {
  const result = await query<{ slug: string; updated_at: Date | null; created_at: Date | null }>(
    `SELECT p.slug, p.updated_at, p.created_at
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE COALESCE(p.status, 'active') = 'active'
       AND COALESCE(c.is_active, true) = true
     ORDER BY p.created_at DESC`
  )
  return result.rows.map((r) => ({ slug: r.slug, updatedAt: r.updated_at ?? r.created_at ?? null }))
}

/**
 * Current slug of the product that used to live at `oldSlug` (its URL was renamed in the admin),
 * or null. Only active products in active categories count, as on the product page itself.
 */
export async function findRenamedProductSlug(oldSlug: string): Promise<string | null> {
  const productId = (await getSlugRedirects('product'))[oldSlug]
  if (!productId) return null
  const result = await query<{ slug: string }>(
    `SELECT p.slug
     FROM products p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.id = $1 AND COALESCE(p.status, 'active') = 'active'
       AND COALESCE(c.is_active, true) = true`,
    [productId]
  )
  const slug = result.rows[0]?.slug
  return slug && slug !== oldSlug ? slug : null
}

/* ------------------------------------------------------------------ */
/* Size / volume variants                                             */
/* ------------------------------------------------------------------ */

interface VariantRow {
  id: string
  product_id: string
  amount: string
  unit: string
  label: string | null
  price: string
  images: unknown
  sort_order: number | null
  is_active: boolean | null
}

/** Variants grouped by product id, ordered by sort order then size. */
export async function loadVariants(
  productIds: string[],
  onlyActive: boolean
): Promise<Map<string, ProductVariant[]>> {
  const map = new Map<string, ProductVariant[]>()
  if (productIds.length === 0) return map
  const result = await query<VariantRow>(
    `SELECT id, product_id, amount, unit, label, price, images, sort_order, is_active
     FROM product_variants
     WHERE product_id = ANY($1::text[])
       ${onlyActive ? 'AND COALESCE(is_active, true) = true' : ''}
     ORDER BY sort_order ASC, amount ASC`,
    [productIds]
  )
  for (const r of result.rows) {
    const list = map.get(r.product_id) ?? []
    list.push({
      id: r.id,
      amount: Number(r.amount),
      unit: (isVariantUnit(r.unit) ? r.unit : 'ml') as VariantUnit,
      label: r.label || '',
      price: Number(r.price),
      images: parseImages(r.images),
      sortOrder: r.sort_order ?? 0,
      isActive: r.is_active ?? true,
    })
    map.set(r.product_id, list)
  }
  return map
}

export interface VariantInput {
  id?: string
  amount: number
  unit: VariantUnit
  label: string
  price: number
  images: string[]
  isActive: boolean
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** Validates the variants array sent by the admin form. Returns an error message on bad input. */
export function parseVariantsInput(raw: unknown): { variants: VariantInput[] } | { error: string } {
  if (raw == null) return { variants: [] }
  if (!Array.isArray(raw)) return { error: 'Variantlar düzgün deyil' }
  const variants: VariantInput[] = []
  for (const item of raw) {
    const v = (item ?? {}) as Record<string, unknown>
    const amount = round2(Number(v.amount))
    const price = round2(Number(v.price))
    if (!Number.isFinite(amount) || amount <= 0) return { error: 'Hər variantın həcmi 0-dan böyük olmalıdır' }
    if (!isVariantUnit(v.unit)) return { error: 'Variant vahidi düzgün deyil' }
    if (!Number.isFinite(price) || price < 0) return { error: 'Hər variantın qiyməti düzgün olmalıdır' }
    variants.push({
      id: typeof v.id === 'string' && v.id ? v.id : undefined,
      amount,
      unit: v.unit,
      label: typeof v.label === 'string' ? v.label.trim().slice(0, 60) : '',
      price,
      images: sanitizeImageUrls(v.images),
      isActive: typeof v.isActive === 'boolean' ? v.isActive : true,
    })
  }
  const keys = new Set(variants.map((v) => `${v.amount}|${v.unit}|${v.label.toLowerCase()}`))
  if (keys.size !== variants.length) return { error: 'Eyni həcmli variant iki dəfə əlavə edilib' }
  return { variants }
}

/**
 * Replaces a product's variants with the given list (keeps ids of existing ones so past orders
 * still reference them) and syncs products.price to the lowest active variant price.
 */
export async function saveVariants(productId: string, variants: VariantInput[]): Promise<void> {
  const existing = await query<{ id: string }>('SELECT id FROM product_variants WHERE product_id = $1', [productId])
  const existingIds = new Set(existing.rows.map((r) => r.id))
  const keepIds: string[] = []

  for (let i = 0; i < variants.length; i++) {
    const v = variants[i]
    const params = [v.amount, v.unit, v.label, v.price, JSON.stringify(v.images), i, v.isActive]
    if (v.id && existingIds.has(v.id)) {
      await query(
        `UPDATE product_variants SET amount = $1, unit = $2, label = $3, price = $4, images = $5,
         sort_order = $6, is_active = $7 WHERE id = $8 AND product_id = $9`,
        [...params, v.id, productId]
      )
      keepIds.push(v.id)
    } else {
      const id = randomUUID()
      await query(
        `INSERT INTO product_variants (id, amount, unit, label, price, images, sort_order, is_active, product_id)
         VALUES ($9, $1, $2, $3, $4, $5, $6, $7, $8)`,
        [...params, productId, id]
      )
      keepIds.push(id)
    }
  }

  await query('DELETE FROM product_variants WHERE product_id = $1 AND NOT (id = ANY($2::text[]))', [
    productId,
    keepIds,
  ])

  const active = variants.filter((v) => v.isActive)
  if (active.length > 0) {
    const min = Math.min(...active.map((v) => v.price))
    await query('UPDATE products SET price = $1 WHERE id = $2', [min, productId])
  }
}
