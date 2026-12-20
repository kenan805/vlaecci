import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

export interface BreadcrumbItem {
  name: string
  /** Omit for the current page (last item). */
  href?: string
}

export function Breadcrumbs({ items, className = '' }: { items: BreadcrumbItem[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-brown-100">
        {items.map((item, i) => {
          const last = i === items.length - 1
          return (
            <li key={`${item.name}-${i}`} className="inline-flex min-w-0 items-center gap-1.5">
              {item.href && !last ? (
                <Link
                  href={item.href}
                  className="-my-2.5 inline-flex py-2.5 whitespace-nowrap hover:text-brown-300 transition-colors"
                >
                  {item.name}
                </Link>
              ) : (
                <span aria-current={last ? 'page' : undefined} className="truncate text-brown-300">
                  {item.name}
                </span>
              )}
              {!last && <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-brown-100/50" />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
