import { listActiveProducts } from '@/lib/products'
import { buildFeedItems, renderFeed } from '@/lib/merchant-feed'

// Merchant Center fetches this URL on its schedule; it is rebuilt from the database each time.
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const { items, skipped } = buildFeedItems(await listActiveProducts())
    if (skipped.length > 0) {
      console.warn('Merchant feed skipped items:', skipped.map((s) => `${s.id} (${s.reason})`).join(', '))
    }
    return new Response(renderFeed(items), {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'no-store',
        // A data file for Merchant Center, not a page for search results.
        'X-Robots-Tag': 'noindex',
      },
    })
  } catch (err) {
    // A 5xx makes Merchant Center keep the last good fetch instead of emptying the catalogue.
    console.error('Merchant feed error:', err)
    return new Response('Feed unavailable', { status: 503, headers: { 'Retry-After': '3600' } })
  }
}
