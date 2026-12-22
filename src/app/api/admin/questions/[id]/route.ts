import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { requireAdmin } from '@/lib/admin-guard'
import { parseAdminQuestion } from '@/lib/product-questions'

type Params = { params: Promise<{ id: string }> }

/** Answer, edit, publish or hide a question. */
export async function PUT(req: NextRequest, { params }: Params) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { id } = await params
    const parsed = parseAdminQuestion(await req.json().catch(() => null))
    if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })

    const result = await query(
      `UPDATE product_questions
       SET question = $2, answer = $3, is_published = $4,
           answered_at = CASE WHEN $3::text IS NULL THEN NULL ELSE COALESCE(answered_at, NOW()) END
       WHERE id = $1 RETURNING id`,
      [id, parsed.question, parsed.answer, parsed.published]
    )
    if (result.rows.length === 0) return NextResponse.json({ error: 'Sual tapılmadı' }, { status: 404 })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Admin question PUT error:', err)
    return NextResponse.json({ error: 'Saxlanılmadı' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { id } = await params
    await query('DELETE FROM product_questions WHERE id = $1', [id])
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Admin question DELETE error:', err)
    return NextResponse.json({ error: 'Silinmə uğursuz' }, { status: 500 })
  }
}
