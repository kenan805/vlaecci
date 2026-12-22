import { NextResponse } from 'next/server'
import { getContactPhone, getSocialLinks } from '@/lib/site-settings'
import { DEFAULT_CONTACT_PHONE } from '@/lib/contact-phone'
import { DEFAULT_SOCIAL_LINKS } from '@/lib/social-links'

export const dynamic = 'force-dynamic'

/** Public: the shop's contact number and social links (footer, WhatsApp orders). Briefly cached at the CDN. */
export async function GET() {
  try {
    const [phone, social] = await Promise.all([getContactPhone(), getSocialLinks()])
    return NextResponse.json(
      { phone, social },
      { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=300' } }
    )
  } catch (err) {
    console.error('Contact settings error:', err)
    return NextResponse.json({ phone: DEFAULT_CONTACT_PHONE, social: DEFAULT_SOCIAL_LINKS })
  }
}
