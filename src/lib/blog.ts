import { cache } from 'react'
import { query } from './db'
import { blogContentSummary, isLocalImage } from './blog-content'
import { parseProductIds } from './home-content'
import { toMetaDescription } from './site'
import { getSlugRedirects } from './site-settings'
import { slugifyAz } from './slug'

export type BlogStatus = 'draft' | 'published'

export interface BlogPost {
  id: string
  title: string
  slug: string
  excerpt: string
  content: string
  coverImage: string | null
  productIds: string[]
  status: BlogStatus
  /** ISO timestamps. */
  publishedAt: string | null
  createdAt: string | null
  updatedAt: string | null
}

interface BlogPostRow {
  id: string
  title: string
  slug: string
  excerpt: string
  content: string
  cover_image: string | null
  product_ids: unknown
  status: string
  published_at: Date | null
  created_at: Date | null
  updated_at: Date | null
}

const COLUMNS =
  'id, title, slug, excerpt, content, cover_image, product_ids, status, published_at, created_at, updated_at'

function mapPost(row: BlogPostRow): BlogPost {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt,
    content: row.content,
    coverImage: row.cover_image || null,
    productIds: parseProductIds(row.product_ids) ?? [],
    status: row.status === 'published' ? 'published' : 'draft',
    publishedAt: row.published_at?.toISOString() ?? null,
    createdAt: row.created_at?.toISOString() ?? null,
    updatedAt: row.updated_at?.toISOString() ?? null,
  }
}

/** Every post, drafts included, last edited first (admin). */
export async function listAllPosts(): Promise<BlogPost[]> {
  const result = await query<BlogPostRow>(`SELECT ${COLUMNS} FROM blog_posts ORDER BY updated_at DESC`)
  return result.rows.map(mapPost)
}

/** Published posts, newest first. */
export async function listPublishedPosts(): Promise<BlogPost[]> {
  const result = await query<BlogPostRow>(
    `SELECT ${COLUMNS} FROM blog_posts WHERE status = 'published' ORDER BY published_at DESC, id`
  )
  return result.rows.map(mapPost)
}

export const getPublishedPost = cache(async (slug: string): Promise<BlogPost | null> => {
  const result = await query<BlogPostRow>(
    `SELECT ${COLUMNS} FROM blog_posts WHERE slug = $1 AND status = 'published'`,
    [slug]
  )
  return result.rows[0] ? mapPost(result.rows[0]) : null
})

/** Current slug of the published post that used to live at `oldSlug`, or null. */
export async function findRenamedPostSlug(oldSlug: string): Promise<string | null> {
  const postId = (await getSlugRedirects('blog'))[oldSlug]
  if (!postId) return null
  const result = await query<{ slug: string }>(
    `SELECT slug FROM blog_posts WHERE id = $1 AND status = 'published'`,
    [postId]
  )
  const slug = result.rows[0]?.slug
  return slug && slug !== oldSlug ? slug : null
}

/** The excerpt, or the beginning of the text when none was written. */
export function postDescription(post: Pick<BlogPost, 'excerpt' | 'content'>, max?: number): string {
  return toMetaDescription(post.excerpt || blogContentSummary(post.content), max)
}

const MONTHS = [
  'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
  'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr',
]

/** "22 dekabr 2026" in Baku time (UTC+4, no DST); doesn't depend on the server's locale data. */
export function formatPostDate(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 4 * 60 * 60 * 1000)
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

export interface BlogPostInput {
  title: string
  slug: string
  excerpt: string
  content: string
  coverImage: string | null
  productIds: string[]
  status: BlogStatus
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

export function parseBlogStatus(value: unknown): BlogStatus | null {
  return value === 'draft' || value === 'published' ? value : null
}

/** Validates the admin form body. A draft only needs a title; publishing also needs text. */
export function parsePostInput(body: Record<string, unknown>): BlogPostInput | { error: string } {
  const title = text(body.title)
  const slug = slugifyAz(text(body.slug) || title)
  const content = text(body.content)
  const status = parseBlogStatus(body.status) ?? 'draft'
  const coverImage = text(body.coverImage) || null

  if (!title) return { error: 'Başlıq boş ola bilməz' }
  if (!slug) return { error: 'Link boş ola bilməz' }
  if (coverImage && !isLocalImage(coverImage)) return { error: 'Üz şəkli düzgün deyil' }
  if (status === 'published' && !content) return { error: 'Dərc etmək üçün mətn yazın' }
  return {
    title,
    slug,
    excerpt: text(body.excerpt),
    content,
    coverImage,
    productIds: parseProductIds(body.productIds) ?? [],
    status,
  }
}

export async function isPostSlugTaken(slug: string, exceptId = ''): Promise<boolean> {
  const result = await query('SELECT 1 FROM blog_posts WHERE slug = $1 AND id <> $2', [slug, exceptId])
  return result.rows.length > 0
}
