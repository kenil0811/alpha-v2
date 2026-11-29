// A form's foot, in a row of its own under its fields (L7): what it says at the left (a refusal, a
// note), then any other worded acts, Cancel's cross, and the main act at the right edge, as on a
// Mac. A pop-up's foot is its Dialog's actions, in the same order. A box edited in place keeps its
// tick and cross (L13).
import type { ReactNode } from 'react'
import { Cross } from './yes-no.tsx'

export function Foot({
  words,
  others,
  onCancel,
  children,
}: {
  words?: ReactNode // a refusal or a note, at the left
  others?: ReactNode // other worded acts, before Cancel
  onCancel?: (() => void) | undefined // Cancel's cross, just before the main act
  children: ReactNode // the main act, at the right edge
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {words && <span className="mr-auto flex min-w-0 items-center gap-2">{words}</span>}
      {others}
      {onCancel && <Cross onClick={onCancel} />}
      {children}
    </div>
  )
}
