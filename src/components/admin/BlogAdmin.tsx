'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Bold,
  ExternalLink,
  Heading2,
  Heading3,
  ImagePlus,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Newspaper,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { slugifyAz } from '@/lib/slug'
import type { BlogPost } from '@/lib/blog'
import { BlogContent } from '@/components/blog/BlogContent'
import { ImageUploadButton } from '@/components/ImageUploadButton'
import { useToast } from './Toast'
import { ConfirmModal } from './ConfirmModal'
import { SlugField } from './SlugField'
import { ImageSlot, ProductPicker } from './ResultsAdmin'
import {
  PageHeader,
  PrimaryButton,
  AdminModal,
  ModalFooter,
  IconButton,
  Card,
  EmptyState,
  Toggle,
  fieldClassName,
  labelClassName,
} from './ui'

type FormState = Pick<BlogPost, 'title' | 'slug' | 'excerpt' | 'content' | 'coverImage' | 'productIds' | 'status'>

const EMPTY_FORM: FormState = {
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  coverImage: null,
  productIds: [],
  status: 'draft',
}

/** Google shows roughly this much of a description. */
const EXCERPT_HINT = 155

function toForm(post: BlogPost): FormState {
  const { title, slug, excerpt, content, coverImage, productIds, status } = post
  return { title, slug, excerpt, content, coverImage, productIds, status }
}

/** Textarea with formatting buttons and a preview that renders exactly like the public page. */
function ContentEditor({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [preview, setPreview] = useState(false)
  const [addingImage, setAddingImage] = useState(false)

  /** Replaces the selection and leaves `select` (offsets inside `text`) highlighted. */
  const insert = (start: number, end: number, text: string, select: [number, number]) => {
    onChange(value.slice(0, start) + text + value.slice(end))
    requestAnimationFrame(() => {
      ref.current?.focus()
      ref.current?.setSelectionRange(start + select[0], start + select[1])
    })
  }

  const selection = (): [number, number] => [ref.current?.selectionStart ?? value.length, ref.current?.selectionEnd ?? value.length]

  const wrap = (before: string, after: string, fallback: string) => {
    const [start, end] = selection()
    const text = value.slice(start, end) || fallback
    insert(start, end, before + text + after, [before.length, before.length + text.length])
  }

  const addLink = () => {
    const [start, end] = selection()
    const text = value.slice(start, end) || 'mətn'
    const url = '/mehsullar'
    const offset = text.length + 3
    insert(start, end, `[${text}](${url})`, [offset, offset + url.length])
  }

  /** Puts a prefix in front of every selected line. */
  const prefixLines = (prefix: (index: number) => string) => {
    const [start, end] = selection()
    const from = value.lastIndexOf('\n', start - 1) + 1
    const nextBreak = value.indexOf('\n', end)
    const to = nextBreak === -1 ? value.length : nextBreak
    const text = value
      .slice(from, to)
      .split('\n')
      .map((line, i) => prefix(i) + line.replace(/^(#{1,3}\s+|[-*•]\s+|\d+[.)]\s+)/, ''))
      .join('\n')
    insert(from, to, text, [text.length, text.length])
  }

  const addImage = (url: string) => {
    const [, end] = selection()
    const text = `\n\n![Şəklin təsviri](${url})\n\n`
    setAddingImage(false)
    insert(end, end, text, [4, 4 + 'Şəklin təsviri'.length])
  }

  const tools = [
    { label: 'Başlıq', icon: Heading2, run: () => prefixLines(() => '## ') },
    { label: 'Alt başlıq', icon: Heading3, run: () => prefixLines(() => '### ') },
    { label: 'Qalın', icon: Bold, run: () => wrap('**', '**', 'qalın mətn') },
    { label: 'Siyahı', icon: List, run: () => prefixLines(() => '- ') },
    { label: 'Nömrəli siyahı', icon: ListOrdered, run: () => prefixLines((i) => `${i + 1}. `) },
    { label: 'Link', icon: Link2, run: addLink },
    { label: 'Şəkil', icon: ImagePlus, run: () => setAddingImage((v) => !v) },
  ]

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <label htmlFor="blog-content" className="text-sm font-medium text-brown-100">
          Mətn
        </label>
        <div className="flex rounded-xl border border-sand-200/70 bg-white p-0.5">
          {[
            { on: false, label: 'Yaz' },
            { on: true, label: 'Önizləmə' },
          ].map((t) => (
            <button
              key={t.label}
              type="button"
              aria-pressed={preview === t.on}
              onClick={() => setPreview(t.on)}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-medium transition-colors ${
                preview === t.on ? 'bg-brown-300 text-cream-50' : 'text-brown-100 hover:text-brown-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {preview ? (
        <div className="min-h-[320px] rounded-xl border border-sand-200/70 bg-cream-50 p-4 sm:p-6">
          {value.trim() ? (
            <BlogContent source={value} />
          ) : (
            <p className="text-sm text-brown-100/60">Mətn yazdıqdan sonra burada saytdakı görünüşü görəcəksiniz.</p>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1 rounded-t-xl border border-b-0 border-sand-200/70 bg-cream-100/70 p-1">
            {tools.map((tool) => (
              <button
                key={tool.label}
                type="button"
                onClick={tool.run}
                title={tool.label}
                aria-label={tool.label}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-brown-100 transition-colors hover:bg-sand-200/60 hover:text-brown-300"
              >
                <tool.icon size={17} />
              </button>
            ))}
          </div>
          {addingImage && (
            <div className="flex items-center justify-center gap-3 border border-b-0 border-sand-200/70 bg-white p-3 text-xs text-brown-100">
              <ImageUploadButton onUploaded={addImage} />
              <span>Şəkli seçin (maks. 4MB), kursorun yerinə əlavə olunacaq.</span>
            </div>
          )}
          <textarea
            ref={ref}
            id="blog-content"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={16}
            placeholder={'Saç tökülməsinin səbəbləri fərqlidir...\n\n## Saç niyə tökülür?\n- Stress\n- Vitamin çatışmazlığı'}
            className={`${fieldClassName} rounded-t-none leading-relaxed`}
          />
          <p className="mt-1.5 text-xs text-brown-100/60">
            Yeni abzas üçün boş sətir qoyun. Hissələri başlıqlara bölün — oxucu və Google üçün daha rahatdır.
          </p>
        </>
      )}
    </div>
  )
}

export function BlogAdmin({ products }: { products: { id: string; name: string }[] }) {
  const { toast } = useToast()

  const [posts, setPosts] = useState<BlogPost[]>([])
  const [loaded, setLoaded] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<BlogPost | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<BlogPost | null>(null)

  const patch = (next: Partial<FormState>) => setForm((f) => ({ ...f, ...next }))

  const fetchPosts = useCallback(async () => {
    try {
      const res = await apiFetch('/admin/blog')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setPosts(data.posts || [])
    } catch {
      toast('Məqalələr yüklənmədi', 'error')
    } finally {
      setLoaded(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    fetchPosts()
  }, [fetchPosts])

  const open = (post: BlogPost | null) => {
    setEditing(post)
    setForm(post ? toForm(post) : EMPTY_FORM)
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setConfirmClose(false)
  }

  // A click on the backdrop or Escape must not throw away a written article.
  const requestClose = () => {
    if (saving || confirmClose) return
    const dirty = JSON.stringify(form) !== JSON.stringify(editing ? toForm(editing) : EMPTY_FORM)
    if (dirty) setConfirmClose(true)
    else closeModal()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await apiFetch(editing ? `/admin/blog/${editing.id}` : '/admin/blog', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, slug: slugifyAz(form.slug) }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Xəta')
      toast(form.status === 'published' ? 'Məqalə saytda dərc olundu' : 'Qaralama saxlanıldı')
      closeModal()
      await fetchPosts()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Xəta baş verdi', 'error')
    } finally {
      setSaving(false)
    }
  }

  const toggleStatus = async (post: BlogPost) => {
    const status = post.status === 'published' ? 'draft' : 'published'
    try {
      const res = await apiFetch(`/admin/blog/${post.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Status dəyişmədi')
      toast(status === 'published' ? 'Məqalə saytda dərc olundu' : 'Məqalə saytdan gizlədildi')
      await fetchPosts()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Status dəyişmədi', 'error')
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      const res = await apiFetch(`/admin/blog/${deleteTarget.id}`, { method: 'DELETE' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Xəta')
      toast('Məqalə silindi')
      await fetchPosts()
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Xəta baş verdi', 'error')
    } finally {
      setDeleteTarget(null)
    }
  }

  return (
    <div>
      <PageHeader
        title="Bloq"
        subtitle="Saytın “Bloq” bölməsindəki məqalələr"
        action={
          <PrimaryButton onClick={() => open(null)}>
            <Plus size={18} />
            Yeni məqalə
          </PrimaryButton>
        }
      />

      {!loaded ? (
        <div className="flex justify-center py-16 text-brown-100/60">
          <Loader2 size={24} className="animate-spin" />
        </div>
      ) : posts.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Newspaper size={24} />}
            title="Hələ məqalə yazılmayıb"
            action={
              <PrimaryButton onClick={() => open(null)}>
                <Plus size={16} />
                İlk məqaləni yaz
              </PrimaryButton>
            }
          />
        </Card>
      ) : (
        <div className="grid gap-3">
          {posts.map((post) => {
            const published = post.status === 'published'
            return (
              <Card key={post.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <div className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-sand-200/40 text-sand-400">
                    {post.coverImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={post.coverImage} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    ) : (
                      <Newspaper size={20} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-sm font-medium text-brown-300">{post.title}</p>
                    <p className="mt-0.5 truncate text-xs text-brown-100/60">/bloq/{post.slug}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <Toggle checked={published} onChange={() => toggleStatus(post)} label="Saytda göstər" />
                    <span className={`text-xs font-medium ${published ? 'text-accent-sage' : 'text-brown-100/60'}`}>
                      {published ? 'Dərc olunub' : 'Qaralama'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {published && (
                      <a
                        href={`/bloq/${post.slug}`}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-brown-100/70 transition-colors hover:bg-sand-200/60 hover:text-brown-300"
                        title="Saytda aç"
                        aria-label="Saytda aç"
                      >
                        <ExternalLink size={16} />
                      </a>
                    )}
                    <IconButton onClick={() => open(post)} aria-label="Redaktə et" title="Redaktə et">
                      <Pencil size={16} />
                    </IconButton>
                    <IconButton danger onClick={() => setDeleteTarget(post)} aria-label="Sil" title="Sil">
                      <Trash2 size={16} />
                    </IconButton>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {modalOpen && (
        <AdminModal
          title={editing ? 'Məqaləni redaktə et' : 'Yeni məqalə'}
          onClose={requestClose}
          wide
          footer={
            <ModalFooter
              onCancel={requestClose}
              submitForm="blog-form"
              submitLabel={form.status === 'published' ? 'Dərc et' : 'Qaralama saxla'}
              loading={saving}
              disabled={!form.title.trim() || (form.status === 'published' && !form.content.trim())}
            />
          }
        >
          <form id="blog-form" onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="blog-title" className={labelClassName}>
                Başlıq
              </label>
              <input
                id="blog-title"
                value={form.title}
                onChange={(e) =>
                  // The link follows the title until the post is first saved.
                  patch({ title: e.target.value, ...(editing ? {} : { slug: slugifyAz(e.target.value) }) })
                }
                placeholder="məs. Saç niyə tökülür və nə etməli?"
                className={fieldClassName}
                required
              />
            </div>
            <SlugField
              id="blog-slug"
              basePath="/bloq/"
              value={form.slug}
              onChange={(slug) => patch({ slug })}
              source={form.title}
              savedSlug={editing?.slug}
              placeholder="meqalenin-adi"
              mismatchHint="Link məqalənin başlığından fərqlidir. Məqalə artıq dərc olunubsa, linki dəyişməyə ehtiyac yoxdur."
            />
            <div>
              <label htmlFor="blog-excerpt" className={labelClassName}>
                Qısa təsvir
              </label>
              <textarea
                id="blog-excerpt"
                value={form.excerpt}
                onChange={(e) => patch({ excerpt: e.target.value })}
                rows={2}
                className={fieldClassName}
              />
              <p className="mt-1.5 text-xs text-brown-100/60">
                Bloq siyahısında və Google nəticəsində görünür. Boş qalsa, mətnin əvvəli götürülür.{' '}
                <span className={`tabular-nums ${form.excerpt.length > EXCERPT_HINT ? 'text-amber-700' : ''}`}>
                  {form.excerpt.length}/{EXCERPT_HINT}
                </span>
              </p>
            </div>
            <ContentEditor value={form.content} onChange={(content) => patch({ content })} />
            <div className="max-w-sm">
              <ImageSlot
                label="Üz şəkli"
                aspectClassName="aspect-[16/9]"
                value={form.coverImage ?? ''}
                onChange={(url) => patch({ coverImage: url || null })}
              />
              <p className="mt-1.5 text-xs text-brown-100/60">Üfüqi şəkil daha yaxşı görünür (maks. 4MB).</p>
            </div>
            <div>
              <span className={labelClassName}>Məhsullar</span>
              <ProductPicker
                products={products}
                value={form.productIds}
                onChange={(productIds) => patch({ productIds })}
              />
              <p className="mt-1.5 text-xs text-brown-100/60">Məqalənin sonunda məhsul səhifələrinə keçid kimi göstərilir.</p>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-cream-100/70 px-3 py-2.5">
              <div>
                <p className="text-sm text-brown-300">Saytda dərc et</p>
                <p className="text-xs text-brown-100/60">Söndürülübsə, məqalə yalnız burada qaralama kimi qalır</p>
              </div>
              <Toggle
                checked={form.status === 'published'}
                onChange={(v) => patch({ status: v ? 'published' : 'draft' })}
                label="Saytda dərc et"
              />
            </div>
          </form>
        </AdminModal>
      )}

      <ConfirmModal
        open={confirmClose}
        title="Saxlanılmayıb"
        message="Yazdığınız dəyişikliklər saxlanılmayıb. Bağlasanız, itəcək."
        confirmLabel="Saxlamadan bağla"
        cancelLabel="Yazmağa davam et"
        onConfirm={closeModal}
        onCancel={() => setConfirmClose(false)}
      />
      <ConfirmModal
        open={deleteTarget !== null}
        message={`“${deleteTarget?.title ?? ''}” məqaləsini silmək istədiyinizə əminsiniz? Linki də işləməyəcək.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
