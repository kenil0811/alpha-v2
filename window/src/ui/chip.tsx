// A chip: one of a row of things in their order, its words in a quiet frame (a workflow's steps on
// its card: "1 Source jobs"). Red only for one that failed; one at work says so with the light that
// runs across words (Busy).
import type { ReactNode } from 'react'
import { Busy } from './busy.tsx'
import { cn } from './cn.ts'

export function Chip({
  children,
  failed,
  busy,
  className,
}: {
  children: ReactNode
  failed?: boolean | undefined
  busy?: boolean | undefined
  className?: string | undefined
}) {
  return (
    <span
      className={cn(
        'inline-flex h-7 min-w-0 max-w-full items-center rounded-md border bg-surface px-2 text-md',
        failed ? 'border-bad/40 text-bad' : 'border-line text-ink',
        className,
      )}
    >
      <span className="truncate">{busy ? <Busy>{children}</Busy> : children}</span>
    </span>
  )
}
