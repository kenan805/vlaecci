import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { query } from '@/lib/db'
import { requireAdmin } from '@/lib/admin-guard'
import { listAdminQuestions, parseAdminQuestion } from '@/lib/product-questions'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    return NextResponse.json({ questions: await listAdminQuestions() })
  } catch (err) {
    console.error('Admin questions GET error:', err)
    return NextResponse.json({ error: 'Suallar yüklənmədi' }, { status: 500 })
  }
}

/** Add a frequently asked question together with its answer. */
export async function POST(req: NextRequest) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const body = await req.json().catch(() => null)
    const parsed = parseAdminQuestion(body)
    if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })

    const id = randomUUID()
    const result = await query(
      `INSERT INTO product_questions (id, product_id, question, answer, is_published, answered_at)
       SELECT $1, p.id, $3, $4, $5, CASE WHEN $4::text IS NULL THEN NULL ELSE NOW() END
       FROM products p WHERE p.id = $2
       RETURNING id`,
      [id, typeof body?.productId === 'string' ? body.productId : '', parsed.question, parsed.answer, parsed.published]
    )
    if (result.rows.length === 0) return NextResponse.json({ error: 'Məhsul seçin' }, { status: 400 })
    return NextResponse.json({ id }, { status: 201 })
  } catch (err) {
    console.error('Admin questions POST error:', err)
    return NextResponse.json({ error: 'Saxlanılmadı' }, { status: 500 })
  }
}
