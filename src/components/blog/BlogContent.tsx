import Link from 'next/link'
import { ProductImage } from '@/components/ProductImage'
import { parseBlogContent, type BlogInline } from '@/lib/blog-content'

const linkClass = 'text-brown-300 underline underline-offset-4 decoration-accent-rose hover:text-accent-rose'

function Inline({ nodes }: { nodes: BlogInline[] }) {
  return (
    <>
      {nodes.map((node, i) => {
        if (node.type === 'text') return node.text
        if (node.type === 'bold') {
          return (
            <strong key={i} className="font-semibold text-brown-300">
              <Inline nodes={node.children} />
            </strong>
          )
        }
        if (node.href.startsWith('/')) {
          return (
            <Link key={i} href={node.href} className={linkClass}>
              {node.text}
            </Link>
          )
        }
        const external = /^https?:/i.test(node.href)
        return (
          <a
            key={i}
            href={node.href}
            className={linkClass}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            {node.text}
          </a>
        )
      })}
    </>
  )
}

/** Article body: used by the public page and by the admin preview. */
export function BlogContent({ source }: { source: string }) {
  return (
    <div className="space-y-5 break-words text-base leading-relaxed text-brown-100 md:text-[17px]">
      {parseBlogContent(source).map((block, i) => {
        switch (block.type) {
          case 'h2':
            return (
              <h2 key={i} className="pt-4 font-serif text-2xl font-medium leading-snug text-brown-300 md:text-[28px]">
                <Inline nodes={block.content} />
              </h2>
            )
          case 'h3':
            return (
              <h3 key={i} className="pt-2 font-serif text-xl font-medium leading-snug text-brown-300">
                <Inline nodes={block.content} />
              </h3>
            )
          case 'ul':
          case 'ol': {
            const List = block.type
            return (
              <List
                key={i}
                className={`space-y-2 pl-6 marker:text-accent-rose ${block.type === 'ul' ? 'list-disc' : 'list-decimal'}`}
              >
                {block.items.map((item, j) => (
                  <li key={j} className="pl-1">
                    <Inline nodes={item} />
                  </li>
                ))}
              </List>
            )
          }
          case 'image':
            return (
              <div key={i} className="relative aspect-[3/2] overflow-hidden rounded-2xl bg-sand-200/30">
                <ProductImage
                  src={block.src}
                  alt={block.alt}
                  fill
                  className="object-contain"
                  sizes="(max-width: 767px) 100vw, 720px"
                />
              </div>
            )
          default: {
            const lines = block.lines.map((line, j) => (
              <span key={j}>
                {j > 0 && <br />}
                <Inline nodes={line} />
              </span>
            ))
            return block.type === 'quote' ? (
              <blockquote key={i} className="rounded-xl border-l-4 border-accent-rose bg-cream-100 px-5 py-4 text-brown-300">
                {lines}
              </blockquote>
            ) : (
              <p key={i}>{lines}</p>
            )
          }
        }
      })}
    </div>
  )
}
