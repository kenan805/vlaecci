import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { query } from '@/lib/db'
import { requireAdmin } from '@/lib/admin-guard'
import { slugifyAz } from '@/lib/slug'
import { sanitizeImageUrls } from '@/lib/parse-image-urls'
import { loadVariants, parseVariantsInput, saveVariants } from '@/lib/products'

export type ProductStatus = 'draft' | 'active' | 'deactive'

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const result = await query<{
      id: string
      name: string
      slug: string
      description: string
      ingredients: string | null
      how_to_use: string | null
      price: string
      images: string[]
      variant_images: boolean | null
      category_id: string
      category_name: string
      status: string
      created_at: string
      updated_at: string | null
      total_views: number | null
      unique_views: number | null
      review_count: string
      result_count: string
    }>(
      `SELECT p.id, p.name, p.slug, p.description, p.ingredients, p.how_to_use,
              p.price, p.images, p.variant_images, p.category_id, c.name AS category_name,
              COALESCE(p.status, 'active') AS status,
              p.created_at, p.updated_at,
              COALESCE(p.total_views, 0) AS total_views,
              COALESCE(p.unique_views, 0) AS unique_views,
              (SELECT COUNT(*)::text FROM product_reviews r WHERE r.product_id = p.id) AS review_count,
              (SELECT COUNT(*)::text FROM before_after_products bp WHERE bp.product_id = p.id) AS result_count
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       ORDER BY p.created_at DESC`
    )

    const variantsByProduct = await loadVariants(
      result.rows.map((p) => p.id),
      false
    )

    const products = result.rows.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      description: p.description,
      ingredients: p.ingredients || '',
      howToUse: p.how_to_use || '',
      price: Number(p.price),
      images: sanitizeImageUrls(
        Array.isArray(p.images) ? p.images : JSON.parse((p.images as unknown as string) || '[]')
      ),
      variantImages: p.variant_images ?? false,
      variants: variantsByProduct.get(p.id) ?? [],
      categoryId: p.category_id,
      category: { name: p.category_name },
      status: (p.status || 'active') as ProductStatus,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
      totalViews: p.total_views ?? 0,
      uniqueViews: p.unique_views ?? 0,
      reviewCount: Number(p.review_count) || 0,
      resultCount: Number(p.result_count) || 0,
    }))

    return NextResponse.json({ products })
  } catch (err) {
    console.error('Admin products GET error:', err)
    return NextResponse.json({ error: 'Server xətası' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await req.json()
    const { description, ingredients, howToUse, price, images, categoryId, status, variantImages } = body
    const name = typeof body.name === 'string' ? body.name.trim() : ''

    const parsed = parseVariantsInput(body.variants)
    if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })
    const { variants } = parsed

    if (!name || !description || (price == null && variants.length === 0) || !categoryId) {
      return NextResponse.json({ error: 'Məcburi sahələr doldurulmalıdır' }, { status: 400 })
    }

    const rounded = variants.length > 0 ? Math.min(...variants.map((v) => v.price)) : Math.round(Number(price) * 100) / 100
    if (Number.isNaN(rounded)) {
      return NextResponse.json({ error: 'Qiymət düzgün deyil' }, { status: 400 })
    }

    const id = randomUUID()
    // Same transliteration as the admin form (the old fallback dropped ə, ş, ç … entirely).
    const productSlug = slugifyAz(typeof body.slug === 'string' && body.slug ? body.slug : name)
    if (!productSlug) return NextResponse.json({ error: 'Link boş ola bilməz' }, { status: 400 })
    const taken = await query('SELECT 1 FROM products WHERE slug = $1', [productSlug])
    if (taken.rows.length > 0) {
      return NextResponse.json({ error: 'Bu link artıq başqa məhsulda istifadə olunur' }, { status: 409 })
    }
    const productStatus: ProductStatus =
      status === 'draft' || status === 'deactive' || status === 'active' ? status : 'active'

    await query(
      `INSERT INTO products (id, name, slug, description, ingredients, how_to_use, price, images, category_id, status, variant_images, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())`,
      [
        id,
        name,
        productSlug,
        description,
        ingredients || '',
        howToUse || '',
        rounded,
        JSON.stringify(sanitizeImageUrls(images)),
        categoryId,
        productStatus,
        variantImages === true,
      ]
    )
    await saveVariants(id, variants)

    return NextResponse.json({ id, slug: productSlug }, { status: 201 })
  } catch (err) {
    console.error('Admin products POST error:', err)
    return NextResponse.json({ error: 'Məhsul əlavə edilə bilmədi' }, { status: 500 })
  }
}
