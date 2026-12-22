/**
 * The small Markdown subset blog posts are written in (no DB or React imports, so the admin
 * preview and the public page share it):
 *   ## heading   ### subheading   - list   1. list   > note   ![alt](/api/media/…)
 *   **bold**     [text](link)
 * It is parsed into plain data and rendered as React elements, never as raw HTML.
 */

export type BlogInline =
  | { type: 'text'; text: string }
  | { type: 'bold'; children: BlogInline[] }
  | { type: 'link'; href: string; text: string }

export type BlogBlock =
  | { type: 'h2' | 'h3'; content: BlogInline[] }
  /** Each entry is one source line. */
  | { type: 'p' | 'quote'; lines: BlogInline[][] }
  | { type: 'ul' | 'ol'; items: BlogInline[][] }
  | { type: 'image'; src: string; alt: string }

/** Images uploaded in the admin (or shipped with the site); other hosts are not rendered. */
export function isLocalImage(url: unknown): url is string {
  return typeof url === 'string' && /^\/(api\/media|uploads|products)\/[^\s)]+$/.test(url)
}

/** http(s), tel:, mailto: and site-relative links; "javascript:" and the like stay plain text. */
function isSafeHref(href: string): boolean {
  return /^(https?:\/\/|tel:|mailto:|\/(?!\/)|#)/i.test(href)
}

const INLINE = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^\s)]+)\)/g

export function parseInline(text: string): BlogInline[] {
  const out: BlogInline[] = []
  let last = 0
  for (const m of Array.from(text.matchAll(INLINE))) {
    const index = m.index ?? 0
    if (index > last) out.push({ type: 'text', text: text.slice(last, index) })
    if (m[1] !== undefined) out.push({ type: 'bold', children: parseInline(m[1]) })
    else if (isSafeHref(m[3])) out.push({ type: 'link', text: m[2], href: m[3] })
    else out.push({ type: 'text', text: m[2] })
    last = index + m[0].length
  }
  if (last < text.length) out.push({ type: 'text', text: text.slice(last) })
  return out
}

export function parseBlogContent(source: string): BlogBlock[] {
  const blocks: BlogBlock[] = []
  // Whether the next plain line continues the previous block (false after an empty line).
  let open = false

  for (const raw of source.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim()
    const prev = open ? blocks[blocks.length - 1] : undefined
    if (!line) {
      open = false
      continue
    }

    const image = line.match(/^!\[([^\]]*)\]\(([^\s)]+)\)$/)
    // "#" is accepted as a heading too, but the page's only h1 is the post title.
    const heading = line.match(/^(#{1,3})\s+(.+)$/)
    const item = line.match(/^(?:([-*•])|\d+[.)])\s+(.+)$/)
    const quote = line.match(/^>\s*(.+)$/)

    if (image) {
      if (isLocalImage(image[2])) blocks.push({ type: 'image', alt: image[1].trim(), src: image[2] })
      open = false
      continue
    }
    if (heading) {
      blocks.push({ type: heading[1].length === 3 ? 'h3' : 'h2', content: parseInline(heading[2]) })
      open = false
      continue
    }
    if (item) {
      const type = item[1] ? 'ul' : 'ol'
      // Blank lines between items don't split a list.
      const list = blocks[blocks.length - 1]
      if (list && list.type === type) (list as { items: BlogInline[][] }).items.push(parseInline(item[2]))
      else blocks.push({ type, items: [parseInline(item[2])] })
    } else {
      const type = quote ? 'quote' : 'p'
      const content = parseInline(quote ? quote[1] : line)
      if (prev && prev.type === type) (prev as { lines: BlogInline[][] }).lines.push(content)
      else blocks.push({ type, lines: [content] })
    }
    open = true
  }
  return blocks
}

function inlineText(nodes: BlogInline[]): string {
  return nodes.map((n) => (n.type === 'bold' ? inlineText(n.children) : n.text)).join('')
}

/** Text of the paragraphs only — the description when the post has no excerpt. */
export function blogContentSummary(source: string): string {
  return parseBlogContent(source)
    .flatMap((b) => (b.type === 'p' ? b.lines.map(inlineText) : []))
    .join(' ')
}
