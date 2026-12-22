'use client'

import { useEffect, useRef, useState } from 'react'
import { ProductImage } from './ProductImage'
import Link from 'next/link'
import {
  ArrowDown,
  PenLine,
  ChevronDown,
  ChevronUp,
  ShoppingBag,
  Check,
  Minus,
  Plus,
} from 'lucide-react'
import { DiscountCodeInput } from './DiscountCodeInput'
import { apiFetch } from '@/lib/api'
import { useCart } from '@/lib/cart'
import type { ProductDetail as ProductDetailType, ProductReview } from '@/lib/products'
import { formatMoney, variantDisplayName, variantImages } from '@/lib/variants'
import { VariantSelector } from './VariantSelector'
import { BeforeAfterSlider } from './BeforeAfterSlider'
import { ProductRating, RatingStars } from './reviews/RatingStars'
import { ReviewImages } from './reviews/ImageLightbox'
import { ReviewForm } from './reviews/ReviewForm'
import { ProductQuestions } from './ProductQuestions'
import type { ProductQuestion } from '@/lib/product-questions'
import { INITIAL_VISIBLE_REVIEWS, sortReviewsForDisplay } from '@/lib/review-order'

/** dd.mm.yyyy in UTC — identical on server and client, so hydration matches. */
function formatReviewDate(value: string) {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`
}

interface ProductDetailProps {
  product: ProductDetailType
  /** Published questions with answers. */
  questions: ProductQuestion[]
  /** Active hair types offered on the review form. */
  hairTypes: { id: string; label: string }[]
  /** Variant preselected from the URL (?variant=<id>), e.g. when arriving from a Shopping result. */
  initialVariantId?: string | null
}

function Section({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border-b border-sand-200/60 py-6">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between w-full text-left"
      >
        <h2 className="font-serif text-xl font-medium text-brown-300">{title}</h2>
        {open ? <ChevronUp size={20} className="text-brown-100" /> : <ChevronDown size={20} className="text-brown-100" />}
      </button>
      {open && <div className="mt-4 text-brown-100/90 leading-relaxed whitespace-pre-line">{children}</div>}
    </div>
  )
}

export function ProductDetail({ product, questions, hairTypes, initialVariantId }: ProductDetailProps) {
  const [activeImage, setActiveImage] = useState(0)
  const [variantId, setVariantId] = useState<string | null>(
    (initialVariantId && product.variants?.some((v) => v.id === initialVariantId) ? initialVariantId : null) ??
      product.variants?.[0]?.id ??
      null
  )
  const variant = product.variants?.find((v) => v.id === variantId) ?? null
  const shownImages = variantImages(product.images || [], variant, product.variantImages)
  const images = shownImages.length ? shownImages : ['']
  const price = variant ? variant.price : product.price

  const teaser = product.beforeAfter?.[0] ?? null

  const selectVariant = (id: string) => {
    setVariantId(id)
    setActiveImage(0)
  }
  const [reviewFilter, setReviewFilter] = useState<string>('all')
  const [showAllReviews, setShowAllReviews] = useState(false)
  const [reviewFormOpen, setReviewFormOpen] = useState(false)
  const reviewsTopRef = useRef<HTMLDivElement>(null)
  const [reviews, setReviews] = useState<ProductReview[]>(product.reviews)
  const [rating, setRating] = useState(product.rating)
  const [qty, setQty] = useState(1)
  const [added, setAdded] = useState(false)
  const { add } = useCart()

  const handleAddToCart = () => {
    add(
      {
        productId: product.id,
        variantId: variant?.id ?? null,
        variantLabel: variant ? variantDisplayName(variant) : null,
        name: product.name,
        slug: product.slug,
        price,
        image: shownImages[0] ?? null,
      },
      qty
    )
    setAdded(true)
    window.setTimeout(() => setAdded(false), 1800)
  }

  useEffect(() => {
    if (!product.slug) return
    apiFetch(`/products/${product.slug}/view`, { method: 'POST' }).catch(() => {})
  }, [product.slug])

  const filteredReviews = reviewFilter === 'all'
    ? reviews
    : reviews.filter((r) => r.hairType === reviewFilter)
  const visibleReviews = showAllReviews ? filteredReviews : filteredReviews.slice(0, INITIAL_VISIBLE_REVIEWS)
  const hiddenReviewCount = filteredReviews.length - visibleReviews.length

  // Collapse back to the first reviews and return to the top of the list, so the reader isn't
  // left far below at the form / footer.
  const collapseReviews = () => {
    setShowAllReviews(false)
    reviewsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const changeReviewFilter = (value: string) => {
    setReviewFilter(value)
    setShowAllReviews(false)
  }

  const hairTypesInReviews = Array.from(new Set(reviews.map((r) => r.hairType).filter(Boolean)))

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6">
      <div className="grid md:grid-cols-2 gap-12 mb-16">
        <div>
          <div className="aspect-square rounded-2xl overflow-hidden bg-sand-200/30 relative mb-4">
            {images[activeImage] ? (
              <ProductImage
                src={images[activeImage]}
                alt={product.name}
                fill
                className="object-cover"
                sizes="(max-width: 767px) 100vw, 560px"
                priority
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-sand-400">
                Şəkil yoxdur
              </div>
            )}
          </div>
          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setActiveImage(i)}
                  aria-label={`Şəkil ${i + 1}`}
                  aria-pressed={activeImage === i}
                  className={`relative w-16 h-16 rounded-lg overflow-hidden flex-shrink-0 border-2 ${
                    activeImage === i ? 'border-brown-300' : 'border-transparent'
                  }`}
                >
                  <ProductImage src={img} alt="" fill className="object-cover" sizes="64px" />
                </button>
              ))}
            </div>
          )}
          {teaser && (
            <a
              href="#neticeler"
              className="group mt-4 flex items-center gap-4 rounded-2xl border border-sand-200/70 bg-cream-100/70 p-3 pr-5 transition-colors hover:border-brown-300/30 hover:bg-cream-100"
            >
              <span className="relative flex h-16 w-24 shrink-0 overflow-hidden rounded-xl ring-1 ring-brown-300/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={teaser.beforeImage} alt="" loading="lazy" decoding="async" className="h-full w-1/2 object-cover" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={teaser.afterImage} alt="" loading="lazy" decoding="async" className="h-full w-1/2 object-cover" />
                <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/90" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-accent-rose">
                  Əvvəl / Sonra
                </span>
                <span className="mt-0.5 block text-sm font-medium text-brown-300">
                  {product.beforeAfter.length > 1
                    ? `${product.beforeAfter.length} real nəticəyə baxın`
                    : 'Real nəticəyə baxın'}
                </span>
              </span>
              <ArrowDown size={18} className="shrink-0 text-brown-100 transition-transform group-hover:translate-y-0.5" />
            </a>
          )}
        </div>

        <div>
          <span className="text-sm text-accent-rose font-medium">{product.category?.name}</span>
          <h1 className="font-serif text-3xl md:text-4xl font-medium text-brown-300 mt-1 mb-2">
            {product.name}
          </h1>
          {rating?.count > 0 && (
            <a href="#reyler" className="inline-flex mb-3 hover:opacity-80 transition-opacity">
              <ProductRating rating={rating} size={18} />
            </a>
          )}
          <p className="text-4xl font-medium text-brown-300 mb-6 mt-2">{formatMoney(price)} ₼</p>
          {product.variants?.length > 0 && (
            <div className="mb-6">
              <p className="text-sm font-medium text-brown-200 mb-2.5">
                Həcm:{' '}
                <span className="text-brown-300">{variant ? variantDisplayName(variant) : ''}</span>
              </p>
              <VariantSelector variants={product.variants} value={variant?.id ?? null} onChange={selectVariant} />
            </div>
          )}
          <p className="text-brown-100/90 leading-relaxed mb-8">{product.description}</p>

          <div className="flex items-stretch gap-3 mb-6">
            <div className="inline-flex items-center rounded-full border border-sand-200 bg-cream-50 px-1">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                disabled={qty <= 1}
                aria-label="Azalt"
                className="w-10 h-10 flex items-center justify-center text-brown-100 hover:text-brown-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <Minus size={16} />
              </button>
              <span className="w-8 text-center font-medium text-brown-300 tabular-nums">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => q + 1)}
                aria-label="Artır"
                className="w-10 h-10 flex items-center justify-center text-brown-100 hover:text-brown-300 transition-colors"
              >
                <Plus size={16} />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddToCart}
              className={`flex-1 inline-flex items-center justify-center gap-2 whitespace-nowrap px-5 sm:px-6 py-3.5 rounded-full font-medium transition-colors ${
                added ? 'bg-accent-sage text-cream-50' : 'bg-brown-300 text-cream-50 hover:bg-brown-400'
              }`}
            >
              {added ? (
                <>
                  <Check size={18} /> Əlavə edildi
                </>
              ) : (
                <>
                  <ShoppingBag size={18} /> Səbətə əlavə et
                </>
              )}
            </button>
          </div>

          <div className="mb-6">
            <p className="text-sm text-brown-100 mb-2">Endirim kodunuz var?</p>
            <DiscountCodeInput
              onValid={(code, pct) => {
                if (typeof window !== 'undefined') {
                  sessionStorage.setItem('vlaecci_discount', JSON.stringify({ code, percentage: pct }))
                }
              }}
            />
          </div>

          <Link
            href="/elaqe"
            className="inline-flex items-center justify-center w-full md:w-auto px-8 py-4 bg-brown-300 text-cream-50 rounded-full font-medium hover:bg-brown-400 transition-colors"
          >
            Sifariş və ya sual üçün əlaqə
          </Link>
        </div>
      </div>

      {product.beforeAfter?.length > 0 && (
        <section
          id="neticeler"
          className="mb-16 scroll-mt-28 rounded-[32px] bg-cream-100/60 px-4 py-12 sm:px-8 md:py-16"
        >
          <div className="mb-10 text-center">
            <h2 className="font-serif text-3xl font-medium text-brown-300 md:text-4xl">Nəticələr özü danışır</h2>
            <p className="mx-auto mt-3 max-w-xl text-brown-100/80">
              {product.name} istifadə edən müştərilərimizin real əvvəl və sonra görüntüləri.
            </p>
          </div>
          <BeforeAfterSlider results={product.beforeAfter} />
        </section>
      )}

      <div className="max-w-3xl">
        {product.ingredients && (
          <Section title="Tərkibi">
            {product.ingredients}
          </Section>
        )}
        {product.howToUse && (
          <Section title="İstifadə qaydası">
            {product.howToUse}
          </Section>
        )}

        <ProductQuestions productSlug={product.slug} questions={questions} />

        <section id="reyler" className="mt-6 border-t border-sand-200/60 pt-10 pb-4 scroll-mt-28">
          <div ref={reviewsTopRef} className="scroll-mt-28">
            <div>
              <h2 className="font-serif text-2xl md:text-3xl font-medium text-brown-300">Müştəri rəyləri</h2>
              {rating.count > 0 ? (
                <div className="mt-3 flex items-center gap-3">
                  <span className="font-serif text-4xl leading-none text-brown-300 tabular-nums">
                    {rating.average.toFixed(1).replace('.', ',')}
                  </span>
                  <div className="flex flex-col gap-1">
                    <RatingStars value={rating.average} size={18} />
                    <span className="text-xs text-brown-100/70">{rating.count} rəy əsasında</span>
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-sm text-brown-100/70">Hələ rəy yoxdur.</p>
              )}
            </div>
          </div>

          {reviews.length > 0 && (
            <div className="mt-8">
              {hairTypesInReviews.length > 1 && (
                <div className="mb-5 flex flex-wrap gap-2">
                  {[{ value: 'all', label: 'Hamısı' }, ...hairTypesInReviews.map((ht) => ({
                    value: ht,
                    label: reviews.find((r) => r.hairType === ht)?.hairTypeLabel || ht,
                  }))].map((f) => (
                    <button
                      key={f.value}
                      type="button"
                      onClick={() => changeReviewFilter(f.value)}
                      className={`h-9 rounded-full px-4 text-sm transition-colors ${
                        reviewFilter === f.value
                          ? 'bg-brown-300 text-cream-50'
                          : 'border border-sand-200 bg-cream-50 text-brown-100 hover:border-sand-300 hover:text-brown-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-4">
                {visibleReviews.map((review) => {
                  const name = review.authorName || 'Anonim'
                  return (
                    <article
                      key={review.id}
                      className="rounded-2xl border border-sand-200/60 bg-cream-50 p-5 sm:p-6"
                    >
                      <div className="flex items-start gap-3">
                        <span
                          aria-hidden
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand-200/70 text-sm font-semibold text-brown-200"
                        >
                          {name.charAt(0).toLocaleUpperCase('az')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-brown-300">{name}</span>
                              {review.hairTypeLabel && (
                                <span className="rounded-full bg-accent-sage/15 px-2.5 py-0.5 text-xs text-brown-200">
                                  {review.hairTypeLabel}
                                </span>
                              )}
                            </div>
                            <time dateTime={review.createdAt} className="text-xs text-brown-100/60">
                              {formatReviewDate(review.createdAt)}
                            </time>
                          </div>
                          <div className="mt-1">
                            <span className="sr-only">{review.rating} / 5</span>
                            <RatingStars value={review.rating} size={14} />
                          </div>
                          {review.comment && (
                            <p className="mt-3 text-[15px] leading-relaxed text-brown-100/90 whitespace-pre-line">
                              {review.comment}
                            </p>
                          )}
                          {review.images.length > 0 && (
                            <div className="mt-4">
                              <ReviewImages images={review.images} />
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>

              {filteredReviews.length > INITIAL_VISIBLE_REVIEWS && (
                <div className="mt-6 flex justify-center">
                  {showAllReviews ? (
                    <button
                      type="button"
                      onClick={collapseReviews}
                      className="inline-flex h-11 items-center gap-1.5 rounded-full border border-sand-300 px-6 text-sm font-medium text-brown-300 hover:bg-sand-200/50 transition-colors"
                    >
                      Daha az göstər
                      <ChevronUp size={16} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowAllReviews(true)}
                      className="inline-flex h-11 items-center gap-1.5 rounded-full border border-sand-300 px-6 text-sm font-medium text-brown-300 hover:bg-sand-200/50 transition-colors"
                    >
                      Daha çox göstər ({hiddenReviewCount})
                      <ChevronDown size={16} />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Write a review — after the list: people read reviews first, then decide to write one. */}
          <div className="mt-10">
            {reviewFormOpen ? (
              <ReviewForm
                productSlug={product.slug}
                hairTypes={hairTypes}
                onClose={() => setReviewFormOpen(false)}
                onPublished={(review, next) => {
                  setReviews((cur) => sortReviewsForDisplay([review, ...cur]))
                  setRating(next)
                }}
              />
            ) : (
              <div className="flex flex-col gap-4 rounded-3xl border border-sand-200/70 bg-cream-100/60 px-6 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8">
                <div>
                  <p className="font-serif text-xl text-brown-300">
                    {reviews.length > 0 ? 'Bu məhsulu istifadə etmisiniz?' : 'İlk rəyi siz yazın'}
                  </p>
                  <p className="mt-1 text-sm text-brown-100/70">
                    Təcrübənizi bölüşün — digər alıcılara doğru seçim etməyə kömək edin.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReviewFormOpen(true)}
                  className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-brown-300 px-6 text-sm font-medium text-cream-50 shadow-sm hover:bg-brown-400 transition-colors"
                >
                  <PenLine size={17} />
                  Rəy yaz
                </button>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
