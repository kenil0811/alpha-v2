// A tag: what a box or a list is narrowed to, in a soft chip with its ✕ taking it away (L46): what
// a message is about (the assistant's box, Change this module's), or the one workflow Logs shows.
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { IconButton } from './button.tsx'

export function Tag({
  children,
  drop,
  onDrop,
}: {
  children: ReactNode
  drop: string // what the ✕ says: "Not about this", "Show every run"
  onDrop: () => void
}) {
  return (
    <span className="flex max-w-full items-center gap-1 self-start rounded-md bg-accent-soft py-0.5 pr-0.5 pl-2 text-ink-2 text-sm">
      <span className="truncate">{children}</span>
      <IconButton label={drop} className="size-6" onClick={onDrop}>
        <X className="size-3" />
      </IconButton>
    </span>
  )
}
