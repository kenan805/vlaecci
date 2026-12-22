import { query } from './db'
import { DEFAULT_CONTACT_PHONE } from './contact-phone'
import { DEFAULT_SOCIAL_LINKS, parseSocialLinks, type SocialLinks } from './social-links'

export const SETTING_CONTACT_PHONE = 'contact_phone'
const SETTING_SOCIAL_LINKS = 'social_links'

async function getSetting(key: string): Promise<string | null> {
  const result = await query<{ value: string }>('SELECT value FROM site_settings WHERE key = $1', [key])
  return result.rows[0]?.value ?? null
}

async function setSetting(key: string, value: string): Promise<void> {
  await query(
    `INSERT INTO site_settings (key, value, updated_at) VALUES ($1, $2, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [key, value]
  )
}

/** The contact number shown in the footer and used for WhatsApp orders. */
export async function getContactPhone(): Promise<string> {
  return (await getSetting(SETTING_CONTACT_PHONE)) || DEFAULT_CONTACT_PHONE
}

/** Expects the canonical "+994…" form (see toE164AzPhone). */
export async function setContactPhone(phone: string): Promise<void> {
  await setSetting(SETTING_CONTACT_PHONE, phone)
}

/** Social media profiles shown in the footer and given to Google as the shop's own pages. */
export async function getSocialLinks(): Promise<SocialLinks> {
  const raw = await getSetting(SETTING_SOCIAL_LINKS)
  if (raw === null) return DEFAULT_SOCIAL_LINKS
  try {
    const parsed = parseSocialLinks(JSON.parse(raw))
    return 'links' in parsed ? parsed.links : DEFAULT_SOCIAL_LINKS
  } catch {
    return DEFAULT_SOCIAL_LINKS
  }
}

export async function setSocialLinks(links: SocialLinks): Promise<void> {
  await setSetting(SETTING_SOCIAL_LINKS, JSON.stringify(links))
}

/* ------------------------------------------------------------------ */
/* Old product and blog URLs                                          */
/* ------------------------------------------------------------------ */

/**
 * Former slugs → product / post id, kept in site_settings (no schema change). When the admin
 * renames a URL the old slug is recorded here, and the public page 308-redirects it to the
 * current URL, so Google results and shared links keep working.
 */
const SLUG_REDIRECT_SETTINGS = { product: 'product_slug_redirects', blog: 'blog_slug_redirects' } as const
type SlugOwner = keyof typeof SLUG_REDIRECT_SETTINGS

export async function getSlugRedirects(owner: SlugOwner): Promise<Record<string, string>> {
  const raw = await getSetting(SLUG_REDIRECT_SETTINGS[owner])
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

/** Records oldSlug → id; the new slug is dropped from the map so it can't redirect to itself. */
export async function recordSlugChange(owner: SlugOwner, oldSlug: string, newSlug: string, id: string): Promise<void> {
  if (!oldSlug || oldSlug === newSlug) return
  const map = await getSlugRedirects(owner)
  map[oldSlug] = id
  delete map[newSlug]
  await setSetting(SLUG_REDIRECT_SETTINGS[owner], JSON.stringify(map))
}
