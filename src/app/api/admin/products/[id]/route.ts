import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { requireAdmin } from '@/lib/admin-guard'
import { sanitizeImageUrls } from '@/lib/parse-image-urls'
import { parseVariantsInput, saveVariants } from '@/lib/products'
import { slugifyAz } from '@/lib/slug'
import { recordSlugChange } from '@/lib/site-settings'

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { id } = await params
    const body = await req.json()

    if (body.status != null && body.name == null) {
      const status = body.status
      if (!['draft', 'active', 'deactive'].includes(status)) {
        return NextResponse.json({ error: 'Status düzgün deyil' }, { status: 400 })
      }
      await query('UPDATE products SET status = $1, updated_at = NOW() WHERE id = $2', [status, id])
      return NextResponse.json({ success: true })
    }

    const { description, ingredients, howToUse, price, images, categoryId, status, variantImages } = body
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const slug = slugifyAz(typeof body.slug === 'string' && body.slug ? body.slug : name)
    if (!name || !slug) return NextResponse.json({ error: 'Ad və link boş ola bilməz' }, { status: 400 })

    const current = await query<{ slug: string }>('SELECT slug FROM products WHERE id = $1', [id])
    if (!current.rows[0]) return NextResponse.json({ error: 'Məhsul tapılmadı' }, { status: 404 })
    const taken = await query('SELECT 1 FROM products WHERE slug = $1 AND id <> $2', [slug, id])
    if (taken.rows.length > 0) {
      return NextResponse.json({ error: 'Bu link artıq başqa məhsulda istifadə olunur' }, { status: 409 })
    }

    // Variants are only touched when the request carries them, so other callers can't wipe them.
    const updateVariants = Array.isArray(body.variants)
    const parsed = parseVariantsInput(updateVariants ? body.variants : [])
    if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })
    const { variants } = parsed

    const rounded =
      variants.length > 0 ? Math.min(...variants.map((v) => v.price)) : Math.round(Number(price) * 100) / 100
    if (Number.isNaN(rounded)) {
      return NextResponse.json({ error: 'Qiymət düzgün deyil' }, { status: 400 })
    }

    await query(
      `UPDATE products SET name = $1, slug = $2, description = $3, ingredients = $4, how_to_use = $5,
       price = $6, images = $7, category_id = $8, status = COALESCE($9, status),
       variant_images = COALESCE($11, variant_images), updated_at = NOW()
       WHERE id = $10`,
      [
        name,
        slug,
        description,
        ingredients || '',
        howToUse || '',
        rounded,
        JSON.stringify(sanitizeImageUrls(images)),
        categoryId,
        status || null,
        id,
        typeof variantImages === 'boolean' ? variantImages : null,
      ]
    )
    if (updateVariants) await saveVariants(id, variants)
    // Keep the old URL working (308 to the new one) — see getSlugRedirects.
    // A failure here must not report the (already saved) update as failed.
    await recordSlugChange('product', current.rows[0].slug, slug, id).catch((err) =>
      console.error('Slug redirect record error:', err)
    )

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Admin products PUT error:', err)
    return NextResponse.json({ error: 'Yeniləmə uğursuz' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { id } = await params
    await query('DELETE FROM products WHERE id = $1', [id])
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Admin products DELETE error:', err)
    return NextResponse.json({ error: 'Silinmə uğursuz' }, { status: 500 })
  }
}
