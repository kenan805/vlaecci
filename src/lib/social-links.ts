/** The shop's social media profiles — shared by server and client (no DB imports here). */

export type SocialNetwork = 'instagram' | 'youtube' | 'tiktok'

/** Full profile URL per network; '' hides that network. */
export type SocialLinks = Record<SocialNetwork, string>

interface NetworkInfo {
  id: SocialNetwork
  label: string
  example: string
  host: string
  /** What a profile path looks like; anything else (a post, a video) is refused. */
  path: RegExp
  /** Prefix of the path when only a username was typed. */
  handlePrefix: string
}

export const SOCIAL_NETWORKS: NetworkInfo[] = [
  {
    id: 'instagram',
    label: 'Instagram',
    example: 'https://www.instagram.com/vlaecci',
    host: 'instagram.com',
    path: /^\/[\w.]+$/,
    handlePrefix: '/',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    example: 'https://www.youtube.com/@vlaecci',
    host: 'youtube.com',
    path: /^\/(@|channel\/|c\/|user\/)[\w.%-]+$/,
    handlePrefix: '/@',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    example: 'https://www.tiktok.com/@vlaecci',
    host: 'tiktok.com',
    path: /^\/@[\w.]+$/,
    handlePrefix: '/@',
  },
]

/** Used until the admin saves links in "Sayt ayarları". */
export const DEFAULT_SOCIAL_LINKS: SocialLinks = {
  instagram: `https://www.instagram.com/${process.env.NEXT_PUBLIC_INSTAGRAM_USERNAME || 'vlaecci'}`,
  youtube: 'https://www.youtube.com/@vlaecci',
  tiktok: 'https://www.tiktok.com/@vlaecci',
}

/**
 * Turns what the admin typed (a link, with or without https://, or just a username) into a clean
 * profile URL. '' stays '' (hidden); null means it isn't a profile on that network.
 */
export function normalizeSocialLink(network: SocialNetwork, input: string): string | null {
  const value = input.trim()
  if (!value) return ''
  const info = SOCIAL_NETWORKS.find((n) => n.id === network)
  if (!info) return null

  let path: string
  if (/^@?[\w.-]+$/.test(value) && !value.toLowerCase().includes(info.host)) {
    path = info.handlePrefix + value.replace(/^@/, '')
  } else {
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`)
      if (url.hostname.replace(/^(www|m)\./, '') !== info.host) return null
      // Share links carry tracking parameters (?igsh=…): only the path is kept.
      path = url.pathname.replace(/\/+$/, '')
    } catch {
      return null
    }
  }
  return info.path.test(path) ? `https://www.${info.host}${path}` : null
}

/** Validates all three links at once; missing ones count as empty. */
export function parseSocialLinks(raw: unknown): { links: SocialLinks } | { error: string } {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const links: SocialLinks = { instagram: '', youtube: '', tiktok: '' }
  for (const { id, label, example } of SOCIAL_NETWORKS) {
    const value = source[id]
    const link = normalizeSocialLink(id, typeof value === 'string' ? value : '')
    if (link === null) return { error: `${label} linki düzgün deyil. Nümunə: ${example}` }
    links[id] = link
  }
  return { links }
}
