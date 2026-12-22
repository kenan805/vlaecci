import Link from 'next/link'
import Image from 'next/image'
import { ProductImage } from '@/components/ProductImage'
import { formatPostDate, postDescription, type BlogPost } from '@/lib/blog'

export function BlogCard({ post, heading: Heading = 'h2', priority }: { post: BlogPost; heading?: 'h2' | 'h3'; priority?: boolean }) {
  return (
    <Link
      href={`/bloq/${post.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-sand-200/50 bg-cream-50 transition-all hover:border-sand-300 hover:shadow-md"
    >
      <div className="relative aspect-[16/9] overflow-hidden bg-sand-200/40">
        {post.coverImage ? (
          <ProductImage
            src={post.coverImage}
            alt=""
            fill
            priority={priority}
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 360px"
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <Image src="/logo-mark.png" alt="" width={64} height={64} className="h-14 w-14 object-contain opacity-40" />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        {post.publishedAt && (
          <time dateTime={post.publishedAt} className="text-xs text-brown-100/80">
            {formatPostDate(post.publishedAt)}
          </time>
        )}
        <Heading className="mt-1.5 line-clamp-3 font-serif text-lg font-medium leading-snug text-brown-300 transition-colors group-hover:text-accent-rose">
          {post.title}
        </Heading>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-brown-100">{postDescription(post, 200)}</p>
        <span className="mt-auto pt-4 text-sm font-medium text-brown-300" aria-hidden="true">
          Oxu →
        </span>
      </div>
    </Link>
  )
}
