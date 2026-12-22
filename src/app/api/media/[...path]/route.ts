import { readBlob } from '@/lib/blob-upload'

export const dynamic = 'force-dynamic'

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params
  const pathname = path.join('/')

  if (!pathname.startsWith('products/') && !pathname.startsWith('reviews/')) {
    return new Response('Not found', { status: 404 })
  }

  try {
    const result = await readBlob(pathname)
    if (!result?.stream) {
      return new Response('Not found', { status: 404 })
    }

    return new Response(result.stream, {
      headers: {
        'Content-Type': result.blob.contentType || 'image/jpeg',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (err) {
    console.error('Media proxy error:', err)
    return new Response('Not found', { status: 404 })
  }
}
