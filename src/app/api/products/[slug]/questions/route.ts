import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { query } from '@/lib/db'
import { getClientIp } from '@/lib/client-ip'
import { hashIp } from '@/lib/reviews'
import { parseQuestion, QUESTION_LIMITS, tooManyQuestions } from '@/lib/product-questions'

export const dynamic = 'force-dynamic'

/** Public: ask a question about a product. It is shown only after the admin answers and publishes it. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params
    const body = await req.json().catch(() => null)

    // Honeypot: real visitors never see or fill this field. Pretend success so bots don't adapt.
    if (typeof body?.website === 'string' && body.website.trim() !== '') {
      return NextResponse.json({ success: true }, { status: 201 })
    }

    const parsed = parseQuestion(body?.question)
    if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })
    const authorName = typeof body?.authorName === 'string' ? body.authorName.trim() : ''
    if (authorName.length > QUESTION_LIMITS.maxName) {
      return NextResponse.json({ error: `Ad ən çox ${QUESTION_LIMITS.maxName} simvol ola bilər` }, { status: 400 })
    }

    const product = await query<{ id: string }>(
      `SELECT id FROM products WHERE slug = $1 AND COALESCE(status, 'active') = 'active'`,
      [slug]
    )
    const productId = product.rows[0]?.id
    if (!productId) return NextResponse.json({ error: 'Məhsul tapılmadı' }, { status: 404 })

    const ipHash = hashIp(getClientIp(req))
    if (await tooManyQuestions(ipHash)) {
      return NextResponse.json(
        { error: 'Çox sayda sual göndərilib. Zəhmət olmasa bir az sonra yenidən cəhd edin.' },
        { status: 429 }
      )
    }

    await query(
      `INSERT INTO product_questions (id, product_id, author_name, question, ip_hash) VALUES ($1, $2, $3, $4, $5)`,
      [randomUUID(), productId, authorName || null, parsed.question, ipHash]
    )
    return NextResponse.json({ success: true }, { status: 201 })
  } catch (err) {
    console.error('Question submit error:', err)
    return NextResponse.json({ error: 'Sual göndərilə bilmədi. Zəhmət olmasa yenidən cəhd edin.' }, { status: 500 })
  }
}
