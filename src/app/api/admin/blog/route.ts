import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { query } from '@/lib/db'
import { requireAdmin } from '@/lib/admin-guard'
import { isPostSlugTaken, listAllPosts, parsePostInput } from '@/lib/blog'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    return NextResponse.json({ posts: await listAllPosts() })
  } catch (err) {
    console.error('Admin blog error:', err)
    return NextResponse.json({ error: 'Məqalələr yüklənmədi' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const post = parsePostInput(await req.json())
    if ('error' in post) return NextResponse.json({ error: post.error }, { status: 400 })
    if (await isPostSlugTaken(post.slug)) {
      return NextResponse.json({ error: 'Bu link artıq başqa məqalədə istifadə olunur' }, { status: 409 })
    }

    const id = randomUUID()
    await query(
      `INSERT INTO blog_posts (id, title, slug, excerpt, content, cover_image, product_ids, status, published_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CASE WHEN $8::text = 'published' THEN NOW() END)`,
      [
        id,
        post.title,
        post.slug,
        post.excerpt,
        post.content,
        post.coverImage,
        JSON.stringify(post.productIds),
        post.status,
      ]
    )
    return NextResponse.json({ id }, { status: 201 })
  } catch (err) {
    console.error('Admin blog POST error:', err)
    return NextResponse.json({ error: 'Məqalə əlavə edilə bilmədi' }, { status: 500 })
  }
}
