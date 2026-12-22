import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { query } from '@/lib/db'
import { formatAzPhone, isValidAzPhone } from '@/lib/phone'
import { loadVariants } from '@/lib/products'
import { variantDisplayName } from '@/lib/variants'
import { validateReviewImages } from '@/lib/reviews'
import { deleteOrderImages, MAX_ORDER_IMAGES, storeOrderImages } from '@/lib/order-images'

interface IncomingItem {
  productId: string
  variantId?: string | null
  qty: number
}

function round(n: number) {
  return Math.round(n * 100) / 100
}

/** The order as JSON, or — when photos are attached — a form with an "order" JSON field and "images". */
async function readRequest(req: NextRequest) {
  if (!req.headers.get('content-type')?.includes('multipart/form-data')) {
    return { body: await req.json(), files: [] as File[] }
  }
  const form = await req.formData()
  return {
    body: JSON.parse(String(form.get('order'))),
    files: form.getAll('images').filter((f): f is File => typeof f !== 'string'),
  }
}

export async function POST(req: NextRequest) {
  try {
    const { body, files } = await readRequest(req)
    const name = typeof body?.customer?.name === 'string' ? body.customer.name.trim() : ''
    const rawPhone = typeof body?.customer?.phone === 'string' ? body.customer.phone.trim() : ''
    const phone = rawPhone ? formatAzPhone(rawPhone) : ''
    const address = typeof body?.customer?.address === 'string' ? body.customer.address.trim() : ''
    const note = typeof body?.customer?.note === 'string' ? body.customer.note.trim() : ''
    const code = typeof body?.code === 'string' ? body.code.trim() : ''
    const rawItems: IncomingItem[] = Array.isArray(body?.items) ? body.items : []

    if (!name || !phone) {
      return NextResponse.json({ error: 'Ad və telefon mütləqdir' }, { status: 400 })
    }
    if (!isValidAzPhone(phone)) {
      return NextResponse.json({ error: 'Telefon nömrəsi düzgün deyil' }, { status: 400 })
    }

    // Aggregate requested quantities per cart line (product + selected variant)
    const lines = new Map<string, { productId: string; variantId: string | null; qty: number }>()
    for (const it of rawItems) {
      if (!it || typeof it.productId !== 'string') continue
      const variantId = typeof it.variantId === 'string' && it.variantId ? it.variantId : null
      const qty = Math.max(1, Math.floor(Number(it.qty) || 1))
      const key = `${it.productId}::${variantId ?? ''}`
      const line = lines.get(key)
      if (line) line.qty += qty
      else lines.set(key, { productId: it.productId, variantId, qty })
    }
    if (lines.size === 0) {
      return NextResponse.json({ error: 'Səbət boşdur' }, { status: 400 })
    }

    // Authoritative prices from the DB (only active products in active categories)
    const ids = Array.from(new Set(Array.from(lines.values()).map((l) => l.productId)))
    const productsResult = await query<{ id: string; name: string; price: string }>(
      `SELECT p.id, p.name, p.price
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id = ANY($1::text[])
         AND COALESCE(p.status, 'active') = 'active'
         AND COALESCE(c.is_active, true) = true`,
      [ids]
    )
    const productsById = new Map(productsResult.rows.map((p) => [p.id, p]))
    const variantsByProduct = await loadVariants(ids, true)

    const lineItems: {
      productId: string
      variantId: string | null
      variantLabel: string | null
      name: string
      price: number
      qty: number
      lineTotal: number
    }[] = []
    for (const line of Array.from(lines.values())) {
      const product = productsById.get(line.productId)
      if (!product) continue
      const variants = variantsByProduct.get(product.id) ?? []
      let price = Number(product.price)
      let variantLabel: string | null = null
      if (variants.length > 0 || line.variantId) {
        // Products with sizes must be ordered in one of their current, active sizes.
        const variant = variants.find((v) => v.id === line.variantId)
        if (!variant) {
          return NextResponse.json(
            { error: `"${product.name}" üçün seçilmiş həcm artıq mövcud deyil. Səbətdən silib yenidən əlavə edin.` },
            { status: 400 }
          )
        }
        price = variant.price
        variantLabel = variantDisplayName(variant)
      }
      lineItems.push({
        productId: product.id,
        variantId: variantLabel ? line.variantId : null,
        variantLabel,
        name: product.name,
        price,
        qty: line.qty,
        lineTotal: round(price * line.qty),
      })
    }

    if (lineItems.length === 0) {
      return NextResponse.json({ error: 'Məhsullar mövcud deyil' }, { status: 400 })
    }

    const subtotal = round(lineItems.reduce((s, i) => s + i.lineTotal, 0))

    // Discount (validate here; increment usage only after order is created)
    let discountPercentage = 0
    let discountAmount = 0
    let appliedCode: string | null = null
    let discountId: string | null = null
    if (code) {
      const dRes = await query<{
        id: string
        percentage: number
        expires_at: string | null
        is_active: boolean
        max_uses: number | null
        usage_count: number
        limit_type: string
      }>(
        `SELECT id, percentage, expires_at, is_active, max_uses, usage_count, limit_type
         FROM discount_codes WHERE UPPER(code) = UPPER($1)`,
        [code]
      )
      const d = dRes.rows[0]
      const lt = d?.limit_type || 'none'
      const expired = (lt === 'date' || lt === 'both') && d?.expires_at ? new Date(d.expires_at) < new Date() : false
      const limitReached =
        (lt === 'count' || lt === 'both') && d?.max_uses != null ? d.usage_count >= d.max_uses : false
      if (d && d.is_active && !expired && !limitReached) {
        discountPercentage = d.percentage
        discountAmount = round((subtotal * d.percentage) / 100)
        appliedCode = code.toUpperCase()
        discountId = d.id
      }
    }

    const total = round(subtotal - discountAmount)

    const photos = await validateReviewImages(files, MAX_ORDER_IMAGES)
    if ('error' in photos) return NextResponse.json({ error: photos.error }, { status: 400 })
    // A storage problem must not cost the order: it goes through without the photos and the
    // customer is told to send them on WhatsApp.
    const images = await storeOrderImages(photos.images).catch((err) => {
      console.error('Order images error:', err)
      return [] as string[]
    })

    const orderId = randomUUID()
    try {
      await query(
        `INSERT INTO orders (id, customer_name, phone, address, note, subtotal, discount_code, discount_amount, total, images, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'pending')`,
        [
          orderId,
          name,
          phone,
          address || null,
          note || null,
          subtotal,
          appliedCode,
          discountAmount,
          total,
          JSON.stringify(images),
        ]
      )
    } catch (err) {
      await deleteOrderImages(images)
      throw err
    }

    for (const li of lineItems) {
      await query(
        `INSERT INTO order_items (id, order_id, product_id, product_name, price, qty, variant_id, variant_label)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [randomUUID(), orderId, li.productId, li.name, li.price, li.qty, li.variantId, li.variantLabel]
      )
    }

    if (discountId) {
      await query('UPDATE discount_codes SET usage_count = usage_count + 1 WHERE id = $1', [discountId])
    }

    return NextResponse.json({
      orderId,
      subtotal,
      discountPercentage,
      discountAmount,
      total,
      imageCount: images.length,
      items: lineItems.map((i) => ({ name: i.name, variantLabel: i.variantLabel, price: i.price, qty: i.qty })),
    })
  } catch (err) {
    console.error('Order create error:', err)
    return NextResponse.json({ error: 'Sifariş yaradıla bilmədi' }, { status: 500 })
  }
}
