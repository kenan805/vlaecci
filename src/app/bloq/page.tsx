import type { Metadata } from 'next'
import Link from 'next/link'
import { cache } from 'react'
import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { BlogCard } from '@/components/blog/BlogCard'
import { listPublishedPosts } from '@/lib/blog'
import { pageMetadata } from '@/lib/site'

export const dynamic = 'force-dynamic'

const loadPosts = cache(listPublishedPosts)

export async function generateMetadata(): Promise<Metadata> {
  const posts = await loadPosts()
  return {
    ...pageMetadata({
      title: 'Bloq — saç baxımı məsləhətləri',
      description:
        'Saç tökülməsi, zədələnmiş saçlar və gündəlik saç baxımı haqqında VLAECCI məsləhətləri və məqalələri.',
      path: '/bloq',
    }),
    // An empty list is not worth a search result; the first published post lifts this.
    ...(posts.length === 0 ? { robots: { index: false, follow: true } } : {}),
  }
}

export default async function BlogPage() {
  const posts = await loadPosts()

  return (
    <>
      <Header />
      <main className="pt-24 pb-16 min-h-screen">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <h1 className="font-serif text-3xl md:text-4xl font-medium text-brown-300 mb-2">Bloq</h1>
          <p className="text-brown-100/80 mb-12">Saç baxımı haqqında məsləhətlər və məqalələr.</p>
          {posts.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((post, i) => (
                <BlogCard key={post.id} post={post} priority={i === 0} />
              ))}
            </div>
          ) : (
            <div className="py-16 text-center text-brown-100/80">
              <p>Tezliklə məqalələr əlavə ediləcək.</p>
              <Link href="/mehsullar" className="mt-4 inline-flex min-h-[40px] items-center text-accent-rose hover:underline">
                Məhsullara baxın
              </Link>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  )
}
