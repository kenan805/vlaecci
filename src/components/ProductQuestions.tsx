'use client'

import { useState } from 'react'
import { CheckCircle2, ChevronDown, Loader2, MessageCircleQuestion, X } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import type { ProductQuestion } from '@/lib/product-questions'

const INITIAL_VISIBLE = 5
// Same limits as QUESTION_LIMITS on the server (that module needs the database).
const MAX_QUESTION = 500
const MAX_NAME = 60

const inputClass =
  'w-full px-4 py-3 rounded-xl border border-sand-200 bg-cream-50 text-[15px] text-brown-300 placeholder:text-brown-100/50 focus:outline-none focus:border-brown-300/40 focus:ring-4 focus:ring-brown-300/10 transition'

/** Published questions with the shop's answers, and a form to ask a new one. */
export function ProductQuestions({ productSlug, questions }: { productSlug: string; questions: ProductQuestion[] }) {
  const [showAll, setShowAll] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [sent, setSent] = useState(false)

  return (
    <section id="suallar" className="mt-6 border-t border-sand-200/60 pt-10 pb-4 scroll-mt-28">
      <h2 className="font-serif text-2xl md:text-3xl font-medium text-brown-300">Sual-cavab</h2>

      {questions.length > 0 && (
        <div className="mt-6 divide-y divide-sand-200/60 rounded-2xl border border-sand-200/60 bg-cream-50">
          {/* All of them stay in the HTML, so search engines can read every answer. */}
          {questions.map((q, i) => (
            <details key={q.id} open={i === 0} className="group" hidden={!showAll && i >= INITIAL_VISIBLE}>
              <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 [&::-webkit-details-marker]:hidden">
                <h3 className="min-w-0 break-words text-[15px] font-medium leading-snug text-brown-300">{q.question}</h3>
                <ChevronDown size={18} className="shrink-0 text-brown-100 transition-transform group-open:rotate-180" />
              </summary>
              <div className="px-5 pb-5">
                <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-brown-100/90">{q.answer}</p>
                {q.authorName && <p className="mt-3 text-xs text-brown-100/70">Sualı verən: {q.authorName}</p>}
              </div>
            </details>
          ))}
        </div>
      )}

      {!showAll && questions.length > INITIAL_VISIBLE && (
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="inline-flex h-11 items-center gap-1.5 rounded-full border border-sand-300 px-6 text-sm font-medium text-brown-300 transition-colors hover:bg-sand-200/50"
          >
            Daha çox göstər ({questions.length - INITIAL_VISIBLE})
            <ChevronDown size={16} />
          </button>
        </div>
      )}

      <div className="mt-6">
        {sent ? (
          <div role="status" className="flex items-start gap-3 rounded-2xl bg-accent-sage/15 px-5 py-4">
            <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-accent-sage" />
            <div>
              <p className="font-medium text-brown-300">Sualınız göndərildi</p>
              <p className="mt-0.5 text-sm text-brown-100/80">Cavab verdikdən sonra bu səhifədə görünəcək.</p>
            </div>
          </div>
        ) : formOpen ? (
          <QuestionForm productSlug={productSlug} onClose={() => setFormOpen(false)} onSent={() => setSent(true)} />
        ) : (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-brown-100/80">
              {questions.length > 0 ? 'Cavabını tapmadığınız sual var?' : 'Bu məhsul haqqında sualınız var? Bizə yazın.'}
            </p>
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full border border-sand-300 px-6 text-sm font-medium text-brown-300 transition-colors hover:bg-sand-200/50"
            >
              <MessageCircleQuestion size={18} />
              Sual ver
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

function QuestionForm({
  productSlug,
  onClose,
  onSent,
}: {
  productSlug: string
  onClose: () => void
  onSent: () => void
}) {
  const [question, setQuestion] = useState('')
  const [authorName, setAuthorName] = useState('')
  const [website, setWebsite] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await apiFetch(`/products/${productSlug}/questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, authorName, website }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Sual göndərilə bilmədi')
      onSent()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sual göndərilə bilmədi')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="relative space-y-4 rounded-2xl border border-sand-200/70 bg-cream-100/60 p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-4">
        <h3 className="font-serif text-xl text-brown-300">Sualınızı yazın</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Formu bağla"
          className="-mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-brown-100 transition-colors hover:bg-sand-200/60 hover:text-brown-300"
        >
          <X size={20} />
        </button>
      </div>
      <div>
        <label htmlFor="question-text" className="mb-2 block text-sm font-medium text-brown-300">
          Sual
        </label>
        <textarea
          id="question-text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={MAX_QUESTION}
          rows={3}
          autoFocus
          placeholder="Məsələn: Boyalı saça uyğundur?"
          className={`${inputClass} resize-y`}
        />
      </div>
      <div>
        <label htmlFor="question-name" className="mb-2 flex items-baseline justify-between text-sm font-medium text-brown-300">
          Adınız <span className="text-xs font-normal text-brown-100/70">İstəyə bağlı, saytda görünəcək</span>
        </label>
        <input
          id="question-name"
          value={authorName}
          onChange={(e) => setAuthorName(e.target.value)}
          maxLength={MAX_NAME}
          autoComplete="given-name"
          className={inputClass}
        />
      </div>

      {/* Honeypot — hidden from people, bots tend to fill it */}
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
        <label htmlFor="question-website">Website</label>
        <input
          id="question-website"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-brown-100/70">
          Sual və cavabı bu səhifədə dərc olunur. Telefon və ünvan kimi şəxsi məlumat yazmayın.
        </p>
        <button
          type="submit"
          disabled={submitting || question.trim() === ''}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-brown-300 px-6 text-sm font-medium text-cream-50 transition-colors hover:bg-brown-400 disabled:opacity-50"
        >
          {submitting && <Loader2 size={16} className="animate-spin" />}
          {submitting ? 'Göndərilir…' : 'Sualı göndər'}
        </button>
      </div>
    </form>
  )
}
