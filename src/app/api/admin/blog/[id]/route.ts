import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'
import { requireAdmin } from '@/lib/admin-guard'
import { isPostSlugTaken, parseBlogStatus, parsePostInput } from '@/lib/blog'
import { recordSlugChange } from '@/lib/site-settings'

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { id } = await params
    const body = await req.json()

    const current = await query<{ slug: string; content: string }>(
      'SELECT slug, content FROM blog_posts WHERE id = $1',
      [id]
    )
    if (!current.rows[0]) return NextResponse.json({ error: 'Məqalə tapılmadı' }, { status: 404 })

    // Publish / unpublish from the list, without the rest of the form.
    if (body.title === undefined) {
      const status = parseBlogStatus(body.status)
      if (!status) return NextResponse.json({ error: 'Status düzgün deyil' }, { status: 400 })
      if (status === 'published' && !current.rows[0].content.trim()) {
        return NextResponse.json({ error: 'Dərc etmək üçün mətn yazın' }, { status: 400 })
      }
      await query(
        `UPDATE blog_posts SET status = $1, updated_at = NOW(),
           published_at = CASE WHEN $1::text = 'published' THEN COALESCE(published_at, NOW()) ELSE published_at END
         WHERE id = $2`,
        [status, id]
      )
      return NextResponse.json({ success: true })
    }

    const post = parsePostInput(body)
    if ('error' in post) return NextResponse.json({ error: post.error }, { status: 400 })
    if (await isPostSlugTaken(post.slug, id)) {
      return NextResponse.json({ error: 'Bu link artıq başqa məqalədə istifadə olunur' }, { status: 409 })
    }

    // published_at keeps the first publication date; later edits only move updated_at.
    await query(
      `UPDATE blog_posts SET title = $1, slug = $2, excerpt = $3, content = $4, cover_image = $5,
         product_ids = $6, status = $7, updated_at = NOW(),
         published_at = CASE WHEN $7::text = 'published' THEN COALESCE(published_at, NOW()) ELSE published_at END
       WHERE id = $8`,
      [
        post.title,
        post.slug,
        post.excerpt,
        post.content,
        post.coverImage,
        JSON.stringify(post.productIds),
        post.status,
        id,
      ]
    )
    // Keep the old URL working (308 to the new one). A failure here must not report the
    // (already saved) update as failed.
    await recordSlugChange('blog', current.rows[0].slug, post.slug, id).catch((err) =>
      console.error('Slug redirect record error:', err)
    )
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Admin blog PUT error:', err)
    return NextResponse.json({ error: 'Yeniləmə uğursuz' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { id } = await params
    await query('DELETE FROM blog_posts WHERE id = $1', [id])
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Admin blog DELETE error:', err)
    return NextResponse.json({ error: 'Silinmə uğursuz' }, { status: 500 })
  }
}
