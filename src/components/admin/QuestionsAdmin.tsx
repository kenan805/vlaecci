'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ExternalLink, MessageCircleQuestion, Pencil, Plus, Reply, Trash2 } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import type { AdminQuestion } from '@/lib/product-questions'
import { ConfirmModal } from './ConfirmModal'
import { useToast } from './Toast'
import {
  AdminModal,
  Card,
  EmptyState,
  fieldClassName,
  IconButton,
  labelClassName,
  ModalFooter,
  modernSelectClassName,
  PageHeader,
  PrimaryButton,
  SearchInput,
  selectChevronStyle,
  Toggle,
} from './ui'

type Status = 'unanswered' | 'published' | 'hidden'
type Filter = Status | 'all'

const STATUS: Record<Status, { label: string; style: string }> = {
  unanswered: { label: 'Cavabsız', style: 'bg-amber-100 text-amber-700' },
  published: { label: 'Saytda', style: 'bg-accent-sage/15 text-accent-sage' },
  hidden: { label: 'Gizli', style: 'bg-sand-200/60 text-brown-200' },
}

const FILTERS: Filter[] = ['all', 'unanswered', 'published', 'hidden']

function statusOf(q: AdminQuestion): Status {
  if (!q.answer) return 'unanswered'
  return q.published ? 'published' : 'hidden'
}

function formatDate(value: string) {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('az-AZ', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** Product questions: answer the customers' ones and add frequently asked ones. */
export function QuestionsAdmin({
  products,
  onUnansweredChange,
}: {
  products: { id: string; name: string }[]
  onUnansweredChange?: (count: number) => void
}) {
  const { toast } = useToast()
  const [questions, setQuestions] = useState<AdminQuestion[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<AdminQuestion | 'new' | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AdminQuestion | null>(null)
  const closeEditor = useCallback(() => setEditing(null), [])

  const load = useCallback(async () => {
    try {
      const res = await apiFetch('/admin/questions')
      if (!res.ok) throw new Error()
      const list: AdminQuestion[] = (await res.json()).questions
      setQuestions(list)
      onUnansweredChange?.(list.filter((q) => !q.answer).length)
    } catch {
      toast('Suallar yüklənmədi', 'error')
    } finally {
      setLoading(false)
    }
  }, [toast, onUnansweredChange])

  useEffect(() => {
    load()
  }, [load])

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      const res = await apiFetch(`/admin/questions/${deleteTarget.id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error()
      toast('Sual silindi')
      await load()
    } catch {
      toast('Silinmə uğursuz', 'error')
    } finally {
      setDeleteTarget(null)
    }
  }

  const term = search.trim().toLocaleLowerCase('az')
  const found = questions.filter((q) =>
    `${q.question} ${q.answer} ${q.authorName} ${q.product.name}`.toLocaleLowerCase('az').includes(term)
  )
  const visible = filter === 'all' ? found : found.filter((q) => statusOf(q) === filter)

  return (
    <div>
      <PageHeader
        title="Sual-cavab"
        subtitle="Məhsul səhifələrindəki suallar. Yalnız cavab yazıb dərc etdikləriniz saytda görünür."
        action={
          <PrimaryButton type="button" onClick={() => setEditing('new')}>
            <Plus size={16} />
            Sual əlavə et
          </PrimaryButton>
        }
      />

      <div className="flex flex-col lg:flex-row lg:items-center gap-3 mb-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Sual, cavab və ya məhsul ilə axtar..." className="flex-1" />
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              aria-pressed={filter === f}
              className={`px-3 h-10 rounded-xl text-sm font-medium transition-colors ${
                filter === f
                  ? 'bg-brown-300 text-cream-50'
                  : 'bg-white border border-sand-200/70 text-brown-100 hover:bg-sand-200/40'
              }`}
            >
              {f === 'all' ? 'Hamısı' : STATUS[f].label}
              <span className="ml-1.5 opacity-60 tabular-nums">
                {f === 'all' ? found.length : found.filter((q) => statusOf(q) === f).length}
              </span>
            </button>
          ))}
        </div>
      </div>

      <Card>
        {loading ? (
          <p className="text-sm text-brown-100/60 py-12 text-center">Yüklənir...</p>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<MessageCircleQuestion size={24} />}
            title={questions.length === 0 ? 'Hələ sual yoxdur' : 'Sual tapılmadı'}
          />
        ) : (
          <ul className="divide-y divide-sand-200/50">
            {visible.map((q) => {
              const status = STATUS[statusOf(q)]
              return (
                <li key={q.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:p-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-brown-100/70">
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${status.style}`}>{status.label}</span>
                      <Link
                        href={`/mehsullar/${q.product.slug}#suallar`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-accent-rose hover:underline"
                      >
                        {q.product.name}
                        <ExternalLink size={11} />
                      </Link>
                      {q.authorName && <span>{q.authorName}</span>}
                      <span>{formatDate(q.createdAt)}</span>
                    </div>
                    <p className="mt-2 font-medium text-brown-300 whitespace-pre-line break-words">{q.question}</p>
                    {q.answer && (
                      <p className="mt-1.5 text-sm leading-relaxed text-brown-100/90 whitespace-pre-line break-words">{q.answer}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {q.answer ? (
                      <IconButton onClick={() => setEditing(q)} aria-label="Düzəliş et" title="Düzəliş et" className="!h-10 !w-10">
                        <Pencil size={16} />
                      </IconButton>
                    ) : (
                      <PrimaryButton type="button" onClick={() => setEditing(q)}>
                        <Reply size={16} />
                        Cavab yaz
                      </PrimaryButton>
                    )}
                    <IconButton danger onClick={() => setDeleteTarget(q)} aria-label="Sil" title="Sil" className="!h-10 !w-10">
                      <Trash2 size={16} />
                    </IconButton>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      {editing && (
        <QuestionEditor
          question={editing === 'new' ? null : editing}
          products={products}
          onClose={closeEditor}
          onSaved={() => {
            closeEditor()
            load()
          }}
        />
      )}

      <ConfirmModal
        open={deleteTarget !== null}
        message="Bu sualı silmək istədiyinizə əminsiniz?"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}

function QuestionEditor({
  question,
  products,
  onClose,
  onSaved,
}: {
  /** null = a new question written by the shop. */
  question: AdminQuestion | null
  products: { id: string; name: string }[]
  onClose: () => void
  onSaved: () => void
}) {
  const { toast } = useToast()
  const [productId, setProductId] = useState(question?.product.id ?? '')
  const [text, setText] = useState(question?.question ?? '')
  const [answer, setAnswer] = useState(question?.answer ?? '')
  // Answering normally means publishing; only a question hidden on purpose starts switched off.
  const [published, setPublished] = useState(question?.answer ? question.published : true)
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await apiFetch(question ? `/admin/questions/${question.id}` : '/admin/questions', {
        method: question ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, question: text, answer, published }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Saxlanılmadı')
      toast(published ? 'Saxlanıldı və saytda dərc olundu' : 'Saxlanıldı')
      onSaved()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Saxlanılmadı', 'error')
      setSaving(false)
    }
  }

  return (
    <AdminModal
      title={!question ? 'Yeni sual' : question.answer ? 'Suala düzəliş' : 'Cavab yaz'}
      onClose={onClose}
      footer={<ModalFooter onCancel={onClose} submitForm="question-form" submitLabel="Yadda saxla" loading={saving} />}
    >
      <form id="question-form" onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="qa-product" className={labelClassName}>
            Məhsul
          </label>
          {question ? (
            <p id="qa-product" className="text-sm font-medium text-brown-300">
              {question.product.name}
            </p>
          ) : (
            <select
              id="qa-product"
              required
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className={modernSelectClassName}
              style={selectChevronStyle}
            >
              <option value="">Məhsul seçin</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
        </div>
        <div>
          <label htmlFor="qa-question" className={labelClassName}>
            Sual
          </label>
          <textarea
            id="qa-question"
            required
            minLength={5}
            maxLength={500}
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className={`${fieldClassName} resize-y`}
          />
        </div>
        <div>
          <label htmlFor="qa-answer" className={labelClassName}>
            Cavab
          </label>
          <textarea
            id="qa-answer"
            required={published}
            maxLength={2000}
            rows={6}
            autoFocus={question !== null}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            className={`${fieldClassName} resize-y`}
          />
        </div>
        <div className="flex min-h-[40px] items-center justify-between gap-4">
          <span className="text-sm font-medium text-brown-100">Saytda göstər</span>
          <Toggle checked={published} onChange={setPublished} label="Saytda göstər" />
        </div>
      </form>
    </AdminModal>
  )
}
