import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { JsonLd } from '@/components/JsonLd'
import { ProductImage } from '@/components/ProductImage'
import { BlogCard } from '@/components/blog/BlogCard'
import { BlogContent } from '@/components/blog/BlogContent'
import {
  findRenamedPostSlug,
  formatPostDate,
  getPublishedPost,
  listPublishedPosts,
  postDescription,
  type BlogPost,
} from '@/lib/blog'
import { listActiveProducts, type ProductListItem } from '@/lib/products'
import { pageMetadata } from '@/lib/site'
import { blogPostJsonLd, breadcrumbJsonLd } from '@/lib/structured-data'

export const dynamic = 'force-dynamic'

type PageProps = { params: Promise<{ slug: string }> }

/** Resolves the post or ends the request with a real 404 / 308 (see the product page). */
async function loadPost(slug: string): Promise<BlogPost> {
  const lower = slug.toLowerCase()
  if (slug !== lower) permanentRedirect(`/bloq/${encodeURIComponent(lower)}`)
  const post = await getPublishedPost(slug)
  if (post) return post
  const renamed = await findRenamedPostSlug(slug)
  if (renamed) permanentRedirect(`/bloq/${encodeURIComponent(renamed)}`)
  notFound()
}

/** The linked products that are still on sale, in the order the admin picked them. */
async function loadLinkedProducts(ids: string[]): Promise<ProductListItem[]> {
  if (ids.length === 0) return []
  const products = await listActiveProducts()
  return ids.flatMap((id) => products.find((p) => p.id === id) ?? [])
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const post = await loadPost(slug)
  return pageMetadata({
    title: post.title,
    description: postDescription(post),
    path: `/bloq/${post.slug}`,
    images: post.coverImage ? [{ url: post.coverImage, alt: post.title }] : undefined,
    type: 'article',
  })
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params
  const post = await loadPost(slug)
  // Extras under the article: a failure here must not take the article down.
  const [products, posts] = await Promise.all([
    loadLinkedProducts(post.productIds).catch((err) => {
      console.error('Blog products error:', err)
      return []
    }),
    listPublishedPosts().catch((err) => {
      console.error('Blog related posts error:', err)
      return []
    }),
  ])
  const others = posts.filter((p) => p.id !== post.id).slice(0, 3)

  const crumbs = [{ name: 'Ana səhifə', href: '/' }, { name: 'Bloq', href: '/bloq' }, { name: post.title }]

  return (
    <>
      <Header />
      <main className="pt-24 pb-16 min-h-screen">
        <JsonLd data={blogPostJsonLd(post, postDescription(post))} />
        <JsonLd data={breadcrumbJsonLd(crumbs)} />
        <article className="mx-auto max-w-3xl px-4 sm:px-6">
          <Breadcrumbs items={crumbs} className="mb-8" />
          <h1 className="font-serif text-3xl md:text-4xl font-medium leading-tight text-brown-300 break-words">
            {post.title}
          </h1>
          {post.publishedAt && (
            <time dateTime={post.publishedAt} className="mt-3 block text-sm text-brown-100/80">
              {formatPostDate(post.publishedAt)}
            </time>
          )}
          {post.coverImage && (
            <div className="relative mt-8 aspect-[16/9] overflow-hidden rounded-2xl bg-sand-200/30">
              <ProductImage
                src={post.coverImage}
                alt={post.title}
                fill
                priority
                className="object-cover"
                sizes="(max-width: 767px) 100vw, 720px"
              />
            </div>
          )}
          <div className="mt-8">
            <BlogContent source={post.content} />
          </div>

          {products.length > 0 && (
            <section className="mt-12 border-t border-sand-200/60 pt-8">
              <h2 className="mb-5 font-serif text-2xl font-medium text-brown-300">Bu mövzuda məhsullar</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {products.map((product) => (
                  <li key={product.id}>
                    <Link
                      href={`/mehsullar/${product.slug}`}
                      className="group flex h-full items-center gap-4 rounded-xl border border-sand-200/50 p-3 transition-all hover:border-sand-300 hover:shadow-md"
                    >
                      <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-sand-200/30">
                        {product.images[0] && (
                          <ProductImage src={product.images[0]} alt="" fill className="object-cover" sizes="80px" />
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="line-clamp-2 text-sm font-medium leading-snug text-brown-300 transition-colors group-hover:text-accent-rose">
                          {product.name}
                        </span>
                        <span className="mt-1 block text-sm text-brown-100">Məhsula bax →</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>

        {others.length > 0 && (
          <section className="mx-auto mt-16 max-w-6xl px-4 sm:px-6">
            <h2 className="mb-6 font-serif text-2xl font-medium text-brown-300">Digər məqalələr</h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {others.map((p) => (
                <BlogCard key={p.id} post={p} heading="h3" />
              ))}
            </div>
          </section>
        )}
      </main>
      <Footer />
    </>
  )
}
