// A card on Home: the one card's head (its name, a line under it, its count and its act) over its
// lines (L31), and what it says when empty. Home's grid gives it the frame.
import type { ReactNode } from 'react'
import { CardHead } from './card.tsx'
import { cn } from './cn.ts'

export function Group({
  title,
  sub,
  count,
  action,
  flush = false,
  children,
}: {
  flush?: boolean // its lines edge to edge under the head, as a list in a card is (L31)
  title: string
  sub?: string | undefined
  count?: number | undefined
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section aria-label={title} className="flex flex-col">
      <CardHead
        label={title}
        sub={sub}
        marks={
          (!!count || action) && (
            <>
              {!!count && (
                <span className="grid h-4.5 min-w-4.5 place-items-center rounded-full bg-warn-soft px-1.5 font-semibold text-warn text-xs">
                  {count}
                </span>
              )}
              {action}
            </>
          )
        }
      />
      <div className={flush ? 'flex flex-col' : 'flex flex-col gap-2.5 p-4'}>{children}</div>
    </section>
  )
}

export function Line({
  icon,
  head,
  words,
  warn,
  href,
  onClick,
  boxed,
}: {
  icon: ReactNode
  head: string
  words: string
  warn?: boolean | undefined
  href?: string | undefined
  onClick?: (() => void) | undefined
  boxed?: boolean | undefined
}) {
  const className = cn(
    'flex items-start gap-2.5 text-left hover:bg-hover',
    boxed ? 'border-hair border-t px-4 py-2.5 first:border-t-0' : '-mx-2 rounded-md px-2 py-1.5',
  )
  const inside = (
    <>
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-ink-3 text-sm">{head}</span>
        <span className={cn('line-clamp-2 text-md', warn ? 'text-warn' : 'text-ink')}>{words}</span>
      </span>
    </>
  )
  return href ? (
    <a href={href} className={className}>
      {inside}
    </a>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      {inside}
    </button>
  )
}

export function Quiet({ children }: { children: ReactNode }) {
  return <p className="text-ink-3 text-md">{children}</p>
}
