import { query } from './db'

/** Questions and answers on a product page. A question is public only once answered and published. */

export const QUESTION_LIMITS = {
  minQuestion: 5,
  maxQuestion: 500,
  maxAnswer: 2000,
  maxName: 60,
  /** Questions one visitor (IP) may send per hour, across all products. */
  perIpPerHour: 5,
}

export interface ProductQuestion {
  id: string
  /** '' for anonymous questions and for the ones the shop added itself. */
  authorName: string
  question: string
  answer: string
}

export interface AdminQuestion extends ProductQuestion {
  published: boolean
  createdAt: string
  product: { id: string; name: string; slug: string }
}

export async function listProductQuestions(productId: string): Promise<ProductQuestion[]> {
  const result = await query<{ id: string; author_name: string | null; question: string; answer: string }>(
    `SELECT id, author_name, question, answer
     FROM product_questions
     WHERE product_id = $1 AND is_published = true AND answer IS NOT NULL
     ORDER BY created_at DESC, id`,
    [productId]
  )
  return result.rows.map((r) => ({
    id: r.id,
    authorName: r.author_name || '',
    question: r.question,
    answer: r.answer,
  }))
}

/** All questions for the admin panel: unanswered first, then newest. */
export async function listAdminQuestions(): Promise<AdminQuestion[]> {
  const result = await query<{
    id: string
    author_name: string | null
    question: string
    answer: string | null
    is_published: boolean
    created_at: string
    product_id: string
    product_name: string
    product_slug: string
  }>(
    `SELECT q.id, q.author_name, q.question, q.answer, q.is_published, q.created_at,
            p.id AS product_id, p.name AS product_name, p.slug AS product_slug
     FROM product_questions q
     JOIN products p ON p.id = q.product_id
     ORDER BY (q.answer IS NULL) DESC, q.created_at DESC, q.id`
  )
  return result.rows.map((r) => ({
    id: r.id,
    authorName: r.author_name || '',
    question: r.question,
    answer: r.answer || '',
    published: r.is_published,
    createdAt: r.created_at,
    product: { id: r.product_id, name: r.product_name, slug: r.product_slug },
  }))
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

export function parseQuestion(value: unknown): { question: string } | { error: string } {
  const question = text(value)
  if (question.length < QUESTION_LIMITS.minQuestion) return { error: 'Zəhmət olmasa sualınızı yazın' }
  if (question.length > QUESTION_LIMITS.maxQuestion) {
    return { error: `Sual ən çox ${QUESTION_LIMITS.maxQuestion} simvol ola bilər` }
  }
  return { question }
}

/** What the admin form sends. An answer is required to publish, not to save. */
export function parseAdminQuestion(
  body: Record<string, unknown> | null
): { question: string; answer: string | null; published: boolean } | { error: string } {
  const parsed = parseQuestion(body?.question)
  if ('error' in parsed) return parsed
  const answer = text(body?.answer)
  if (answer.length > QUESTION_LIMITS.maxAnswer) {
    return { error: `Cavab ən çox ${QUESTION_LIMITS.maxAnswer} simvol ola bilər` }
  }
  const published = body?.published === true
  if (published && !answer) return { error: 'Saytda göstərmək üçün cavab yazın' }
  return { question: parsed.question, answer: answer || null, published }
}

export async function tooManyQuestions(ipHash: string): Promise<boolean> {
  const result = await query<{ count: number }>(
    `SELECT COUNT(*)::int AS count FROM product_questions
     WHERE ip_hash = $1 AND created_at > NOW() - INTERVAL '1 hour'`,
    [ipHash]
  )
  return (result.rows[0]?.count ?? 0) >= QUESTION_LIMITS.perIpPerHour
}
