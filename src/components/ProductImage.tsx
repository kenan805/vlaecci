import Image from 'next/image'

interface ProductImageProps {
  src: string
  alt: string
  fill?: boolean
  className?: string
  sizes?: string
  priority?: boolean
}

/**
 * Product photos go through next/image (resized per device, served as WebP/AVIF, lazy-loaded
 * unless `priority`). That includes the /api/media proxy for Vercel Blob uploads, which used to
 * be sent to phones as full 1200px JPEGs. Data URLs and SVG placeholders are rendered as-is.
 */
export function ProductImage({ src, alt, fill, className, sizes, priority }: ProductImageProps) {
  const passthrough = src.startsWith('data:') || /\.svg($|\?)/i.test(src)

  if (passthrough) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        className={fill ? `absolute inset-0 h-full w-full object-cover ${className || ''}` : className}
      />
    )
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill={fill}
      className={className}
      sizes={sizes}
      priority={priority}
    />
  )
}
