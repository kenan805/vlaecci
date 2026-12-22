import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-guard'
import { readOrderImage } from '@/lib/order-images'

export const dynamic = 'force-dynamic'

/** A customer's order photo — admins only. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ name: string }> }) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { name } = await params
  const image = await readOrderImage(name).catch((err) => {
    console.error('Order image read error:', err)
    return null
  })
  if (!image) return new Response('Not found', { status: 404 })

  return new Response(image.body as BodyInit, {
    headers: {
      'Content-Type': image.contentType,
      // The browser may keep it, shared caches may not.
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
