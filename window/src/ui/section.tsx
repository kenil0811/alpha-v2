// A section of a page: its title in serif, an ⓘ with what it is, then its rows; no card around it,
// so what it holds (a list, a table) is the only frame (no card inside a card).
import type { ReactNode } from 'react'
import { cn } from './cn.ts'
import { Info } from './info.tsx'
import { useInCard } from './part.tsx'

export function Section({
  title,
  about,
  action,
  small = false,
  children,
}: {
  small?: boolean // inside a block of a record page: the size of a card's head
  title: string
  about?: string
  action?: ReactNode // on the heading's right: a short list's Add
  children: ReactNode
}) {
  return (
    <section className="flex min-w-0 flex-col gap-2.5">
      <div className="flex items-center gap-1.5">
        {small ? (
          <h3 className="font-semibold text-base text-ink">{title}</h3>
        ) : (
          <h2 className="font-medium font-serif text-ink text-xl">{title}</h2>
        )}
        {about && <Info help={about} />}
        {action && <span className="ml-auto">{action}</span>}
      </div>
      {children}
    </section>
  )
}

// What an empty section shows: a dashed card saying what would be here and how it comes; in a
// card, only the words.
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div
      className={cn(
        'px-4 text-center text-ink-3 text-md',
        useInCard() ? 'py-2' : 'rounded-lg border border-line border-dashed py-5',
      )}
    >
      {children}
    </div>
  )
}
