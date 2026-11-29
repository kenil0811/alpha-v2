// The one fold (L53): words that open to what they hold, their › after them, turning down as it
// opens. Every fold in the window is this one, a list or a detail alike: the chat's steps, an ask's
// answer, a card's longer list, the ways to pair by hand. A control that folds something elsewhere
// (the rail's module, a table's group, a Logs line) wears the same mark (FoldMark).
import { ChevronRight } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { cn } from './cn.ts'

// The › that turns down while what it folds is open.
export function FoldMark({ open, className }: { open: boolean; className?: string }) {
  return (
    <ChevronRight
      aria-hidden
      className={cn(
        'size-3.5 shrink-0 transition-transform duration-200 ease-soft',
        open && 'rotate-90',
        className,
      )}
    />
  )
}

export function Fold({
  summary,
  children,
  className,
  startOpen = false,
}: {
  summary: ReactNode // the words it opens on, with anything that goes beside them (a count, an ⓘ)
  children: ReactNode
  className?: string // the fold's place: its size of words, its margins
  startOpen?: boolean
}) {
  const [open, setOpen] = useState(startOpen)
  return (
    <details
      open={startOpen || undefined}
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className={cn('min-w-0 text-ink-3', className)}
    >
      <summary className="inline-flex max-w-full cursor-pointer select-none list-none items-center gap-1.5 hover:text-ink-2 [&::-webkit-details-marker]:hidden">
        {summary}
        <FoldMark open={open} />
      </summary>
      {children}
    </details>
  )
}
