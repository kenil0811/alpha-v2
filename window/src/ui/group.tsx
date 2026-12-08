// Groups in a card (the 5 Dec proposal; Kenil, 6 Dec: a step's rules, Setup's Rules): each group
// its name with its button on its line, what it does in light words once under it, and its items
// indented on a rule beside them; a hairline runs edge to edge between groups (in a pane, to its
// margins, as its own do), never between a group's name and its items. An item is its words alone:
// its ⋮ shows on its hover or the keyboard's focus, and under it only what needs saying.
import type { ReactNode } from 'react'
import { cn } from './cn.ts'
import { useInPane } from './part.tsx'

export function Group({
  title,
  after,
  says,
  action,
  children,
}: {
  title: string
  after?: ReactNode | undefined // just after its name, in light words: where it opens (Setup ›)
  says?: ReactNode | undefined // what its items do, once, in light words
  action?: ReactNode | undefined // on its name's line: + Add
  children?: ReactNode | undefined // its items, when it has some
}) {
  const pane = useInPane()
  return (
    <section
      aria-label={title}
      className={cn(
        'flex flex-col border-hair border-t pt-3 first:border-t-0 first:pt-0',
        !pane && '-mx-4 px-4',
      )}
    >
      <div className="flex min-h-8 items-center gap-2">
        <h3 className="font-medium text-ink text-md">{title}</h3>
        {after && <span className="text-ink-3 text-sm">{after}</span>}
        {action && <div className="ml-auto flex shrink-0 items-center gap-2">{action}</div>}
      </div>
      {says && <p className="text-ink-3 text-sm">{says}</p>}
      {children && <div className="mt-2 flex flex-col border-line border-l-2">{children}</div>}
    </section>
  )
}

export function Item({
  title,
  sub,
  actions,
  className,
}: {
  title: ReactNode
  sub?: ReactNode | undefined // only what needs saying
  actions?: ReactNode | undefined
  className?: string | undefined
}) {
  return (
    <div className={cn('group/row flex min-h-9 items-center gap-2 py-1 pl-3', className)}>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-ink text-md">{title}</div>
        {sub && <div className="text-ink-3 text-sm">{sub}</div>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}
