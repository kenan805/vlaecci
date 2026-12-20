import { NextResponse } from 'next/server'
import { listActiveProducts } from '@/lib/products'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    return NextResponse.json({ products: await listActiveProducts() })
  } catch (err) {
    console.error('Products error:', err)
    return NextResponse.json({ products: [] })
  }
}
