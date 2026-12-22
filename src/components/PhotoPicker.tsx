'use client'

import { useEffect, useRef } from 'react'
import { ImagePlus, X } from 'lucide-react'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export interface PickedPhoto {
  file: File
  /** Object URL; the picker creates and releases it. */
  preview: string
}

/** Thumbnails of the photos a customer picked, with add and remove buttons (reviews and orders). */
export function PhotoPicker({
  value,
  onChange,
  max,
  onError,
}: {
  value: PickedPhoto[]
  onChange: (photos: PickedPhoto[]) => void
  max: number
  /** Called with a message, or '' to clear it. */
  onError: (message: string) => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const valueRef = useRef(value)
  valueRef.current = value
  useEffect(() => () => valueRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), [])

  const onFiles = (list: FileList | null) => {
    if (!list) return
    onError('')
    const files = Array.from(list)
    const images = files.filter((f) => ALLOWED_TYPES.includes(f.type))
    if (images.length < files.length) onError('Yalnız JPG, PNG və WEBP şəkillər qəbul edilir')
    const room = max - value.length
    if (images.length > room) onError(`Ən çox ${max} şəkil yükləyə bilərsiniz`)
    onChange([...value, ...images.slice(0, room).map((file) => ({ file, preview: URL.createObjectURL(file) }))])
    if (fileRef.current) fileRef.current.value = ''
  }

  const remove = (index: number) => {
    onError('')
    URL.revokeObjectURL(value[index].preview)
    onChange(value.filter((_, i) => i !== index))
  }

  return (
    <div className="flex flex-wrap gap-3">
      {value.map((p, i) => (
        <div key={p.preview} className="relative h-20 w-20 overflow-hidden rounded-xl border border-sand-200">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.preview} alt="" className="h-full w-full object-cover" />
          {/* 40px tap target around a small visible badge */}
          <button
            type="button"
            onClick={() => remove(i)}
            className="group absolute right-0 top-0 flex h-10 w-10 items-start justify-end p-1"
            aria-label={`Şəkli sil (${i + 1}/${value.length})`}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white group-hover:bg-black/80">
              <X size={14} />
            </span>
          </button>
        </div>
      ))}
      {value.length < max && (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="Şəkil əlavə et"
          className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-sand-300 bg-cream-100/50 text-[11px] text-brown-100/70 hover:border-brown-300/40 hover:bg-cream-100 hover:text-brown-300 transition-colors"
        >
          <ImagePlus size={20} />
          Əlavə et
        </button>
      )}
      <input
        ref={fileRef}
        type="file"
        accept={ALLOWED_TYPES.join(',')}
        multiple
        className="hidden"
        onChange={(e) => onFiles(e.target.files)}
      />
    </div>
  )
}
