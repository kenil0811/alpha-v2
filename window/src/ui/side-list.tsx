// The side list: a list on the left, the chosen one's page on the right. Settings' sections first.
import type { ReactNode } from 'react'
import { openLink } from '../opened.ts'
import { cn } from './cn.ts'

export function SideList({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <nav aria-label={label} className={cn('flex flex-col gap-px self-start', className)}>
      {children}
    </nav>
  )
}

// A small heading over a group of its lines (Settings' General, Intelligence, Data); on a narrow
// window, where the lines run across, there are no headings.
export function SideHead({ children }: { children: ReactNode }) {
  return (
    <div className="px-2.5 pt-4 pb-1 text-ink-3 text-sm first:pt-0 max-md:hidden">{children}</div>
  )
}

// One line of it, the chosen one in the accent with its dot. It goes where its href says as every
// link in the window does (a ⌘-click too, L14), with no address at the window's foot.
export function SideItem({
  on,
  href,
  children,
}: {
  on: boolean
  href: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      data-href={href}
      aria-current={on ? 'page' : undefined}
      onClick={(e) => openLink(href, e)}
      className={cn(
        'flex h-7 items-center gap-2 truncate whitespace-nowrap rounded-md px-2.5 text-left text-ink-2 text-md hover:bg-hover hover:text-ink',
        on && 'bg-accent-soft font-medium text-accent hover:bg-accent-soft hover:text-accent',
      )}
    >
      <span className={cn('size-1.5 shrink-0 rounded-full', on ? 'bg-accent' : 'bg-transparent')} />
      {children}
    </button>
  )
}
