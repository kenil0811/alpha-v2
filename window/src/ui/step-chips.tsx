// Step chips (the workflows design, calmer; Kenil, 8 Dec: shorter cards, chips): things done in
// order, a short chip each in a row with an arrow between, wrapping where the row is full (a
// workflow's steps on Setup and on its own page). A chip is its name and, in light words, what it
// changes ("Sets Fit and Score"), cut to the room there is and whole on the tip; a click on it
// opens it (a step's panel beside the page); one with nothing to open is words alone, ticked once
// it is done (a build's brief and Ready). An arrow starts the line a chip wraps to, so the order
// still reads.
import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from './cn.ts'
import { cutTip } from './cut-tip.ts'
import { DoneTick } from './done-tick.tsx'

export function StepChips({ children }: { children: ReactNode[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-y-1.5">
      {children.map((chip, i) => (
        <li key={i} className="flex min-w-0 max-w-full items-center">
          {i > 0 && <ArrowRight aria-hidden className="mx-1.5 size-3.5 shrink-0 text-ink-3" />}
          {chip}
        </li>
      ))}
    </ol>
  )
}

export function StepChip({
  name,
  words,
  href,
  done = false,
}: {
  name?: string | undefined // none: a lone step named by what holds it
  words?: string | undefined // what it changes, in light words
  href?: string | undefined // what a click on it opens; none, nothing
  done?: boolean | undefined
}) {
  const look =
    'flex min-w-0 max-w-full items-baseline gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1 text-md'
  const tip = cutTip([name, words].filter(Boolean).join(': '))
  const inside = (
    <>
      <DoneTick done={done} className="size-3.5 shrink-0 self-center text-good" />
      {name && <span className="truncate text-ink">{name}</span>}
      {words && (
        <span className={cn('truncate', name ? 'shrink-[2] text-ink-3 text-sm' : 'text-ink')}>
          {words}
        </span>
      )}
    </>
  )
  return href ? (
    <a href={href} className={cn(look, 'hover:border-ink-3')} {...tip}>
      {inside}
    </a>
  ) : (
    <span className={look} {...tip}>
      {inside}
    </span>
  )
}
