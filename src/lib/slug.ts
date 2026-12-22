/** URL slugs for products and blog posts — shared by the admin form and the API (no DB imports here). */

/** "Saç uzadan serum & Blokator" → "sac-uzadan-serum-blokator" (Azerbaijani letters transliterated). */
export function slugifyAz(text: string): string {
  return text
    .toLowerCase()
    .replace(/ə/g, 'e')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}
