'use client'

import { slugifyAz } from '@/lib/slug'
import { fieldClassName, labelClassName } from './ui'

/** "Səhifə linki (URL)" input with a "generate from the name" button and rename warnings. */
export function SlugField({
  id,
  basePath,
  value,
  onChange,
  source,
  savedSlug,
  placeholder,
  mismatchHint,
}: {
  id: string
  /** Shown before the slug, e.g. "/mehsullar/". */
  basePath: string
  value: string
  onChange: (slug: string) => void
  /** Name or title the slug is generated from. */
  source: string
  /** The slug currently live, when editing. */
  savedSlug?: string
  placeholder: string
  /** Shown while the saved slug doesn't match `source`. */
  mismatchHint: string
}) {
  const generated = slugifyAz(source)
  return (
    <div>
      <label htmlFor={id} className={labelClassName}>
        Səhifə linki (URL)
      </label>
      <div className="flex gap-2">
        <div className={`${fieldClassName} flex items-center min-w-0 flex-1 focus-within:ring-2 focus-within:ring-brown-300/20 focus-within:border-brown-300/50`}>
          <span className="shrink-0 text-brown-100/60 text-sm">{basePath}</span>
          <input
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value.toLowerCase())}
            onBlur={() => onChange(slugifyAz(value))}
            placeholder={generated || placeholder}
            className="min-w-0 flex-1 bg-transparent outline-none text-sm"
            spellCheck={false}
            autoCapitalize="off"
          />
        </div>
        <button
          type="button"
          onClick={() => onChange(generated)}
          disabled={!source.trim() || value === generated}
          className="shrink-0 px-3 rounded-xl border border-sand-200 text-xs font-medium text-brown-100 hover:bg-sand-200/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Addan yarat
        </button>
      </div>
      {savedSlug && value && value !== savedSlug ? (
        <p className="mt-1.5 text-xs text-amber-700">
          Link dəyişəcək. Köhnə link ({basePath}
          {savedSlug}) avtomatik yeni ünvana yönləndiriləcək; Google nəticələri yeni linkə bir neçə gün–həftə ərzində
          keçir.
        </p>
      ) : savedSlug && source.trim() && value === savedSlug && value !== generated ? (
        <p className="mt-1.5 text-xs text-brown-100/70">{mismatchHint}</p>
      ) : null}
    </div>
  )
}
