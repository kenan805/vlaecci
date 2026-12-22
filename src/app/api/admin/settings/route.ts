import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-guard'
import { getContactPhone, getSocialLinks, setContactPhone, setSocialLinks } from '@/lib/site-settings'
import { isValidAzPhone, toE164AzPhone } from '@/lib/phone'
import { parseSocialLinks } from '@/lib/social-links'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const [contactPhone, socialLinks] = await Promise.all([getContactPhone(), getSocialLinks()])
    return NextResponse.json({ contactPhone, socialLinks })
  } catch (err) {
    console.error('Admin settings GET error:', err)
    return NextResponse.json({ error: 'Ayarlar yüklənmədi' }, { status: 500 })
  }
}

/** Saves one group of settings: { contactPhone } or { socialLinks }. */
export async function PUT(req: NextRequest) {
  const admin = await requireAdmin(req)
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { contactPhone, socialLinks } = await req.json()
    if (socialLinks !== undefined) {
      const parsed = parseSocialLinks(socialLinks)
      if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 })
      await setSocialLinks(parsed.links)
      return NextResponse.json({ socialLinks: parsed.links })
    }
    if (typeof contactPhone !== 'string' || !isValidAzPhone(contactPhone)) {
      return NextResponse.json(
        { error: 'Telefon nömrəsi düzgün deyil. Nümunə: +994 (055) 708-79-99' },
        { status: 400 }
      )
    }
    const phone = toE164AzPhone(contactPhone)
    await setContactPhone(phone)
    return NextResponse.json({ contactPhone: phone })
  } catch (err) {
    console.error('Admin settings PUT error:', err)
    return NextResponse.json({ error: 'Saxlanılmadı' }, { status: 500 })
  }
}
