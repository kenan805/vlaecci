'use client'

import { useState } from 'react'
import { ExternalLink, Loader2 } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { normalizeSocialLink, SOCIAL_NETWORKS, type SocialLinks } from '@/lib/social-links'
import { SocialIcon } from '@/components/SocialIcon'
import { Card, PrimaryButton, fieldClassName, labelClassName } from './ui'
import { useToast } from './Toast'

/** Social media links shown as icons in the footer ("Sayt ayarları"). */
export function SocialLinksForm({ initial }: { initial: SocialLinks }) {
  const { toast } = useToast()
  const [saved, setSaved] = useState(initial)
  const [values, setValues] = useState(initial)
  const [saving, setSaving] = useState(false)

  const invalid = SOCIAL_NETWORKS.some((n) => normalizeSocialLink(n.id, values[n.id]) === null)
  const unchanged = SOCIAL_NETWORKS.every((n) => values[n.id].trim() === saved[n.id])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (invalid) return
    setSaving(true)
    try {
      const res = await apiFetch('/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ socialLinks: values }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Saxlanılmadı')
      setSaved(data.socialLinks)
      setValues(data.socialLinks)
      toast('Sosial şəbəkə linkləri yeniləndi')
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Saxlanılmadı', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="mt-6 p-5 sm:p-6">
      <form onSubmit={handleSubmit} noValidate>
        <h3 className="font-medium text-brown-300">Sosial şəbəkələr</h3>
        <p className="mt-1 text-sm text-brown-100/70">
          Saytın aşağısında (footer) ikon kimi göstərilir. Xananı boş saxlasanız, həmin ikon saytda görünməyəcək.
        </p>

        <div className="mt-5 space-y-4">
          {SOCIAL_NETWORKS.map(({ id, label, example }) => {
            const bad = normalizeSocialLink(id, values[id]) === null
            return (
              <div key={id}>
                <label htmlFor={`social-${id}`} className={labelClassName}>
                  {label}
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brown-100/60">
                      <SocialIcon network={id} size={18} />
                    </span>
                    <input
                      id={`social-${id}`}
                      type="url"
                      inputMode="url"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={values[id]}
                      onChange={(e) => setValues({ ...values, [id]: e.target.value })}
                      placeholder={example}
                      aria-invalid={bad}
                      aria-describedby={bad ? `social-${id}-error` : undefined}
                      className={`${fieldClassName} !pl-10 ${bad ? '!border-red-300 focus:!ring-red-200' : ''}`}
                    />
                  </div>
                  {saved[id] && (
                    <a
                      href={saved[id]}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Saytdakı linki aç"
                      aria-label={`${label}: saytdakı linki aç`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-brown-100 transition-colors hover:bg-sand-200/50 hover:text-brown-300"
                    >
                      <ExternalLink size={17} />
                    </a>
                  )}
                </div>
                {bad && (
                  <p id={`social-${id}-error`} className="mt-1.5 text-xs text-red-600">
                    {label} profilinin linkini yazın, məs. {example}
                  </p>
                )}
              </div>
            )
          })}
        </div>

        <div className="mt-6 flex justify-end">
          <PrimaryButton type="submit" disabled={saving || unchanged || invalid}>
            {saving && <Loader2 size={16} className="animate-spin" />}
            {saving ? 'Saxlanılır...' : 'Yadda saxla'}
          </PrimaryButton>
        </div>
      </form>
    </Card>
  )
}
