import type { RowWaits } from '@alpha/core/api'
import { openLink } from '../opened.ts'

// The address of what waits at a workflow's step that asks (AskScreen.tsx), opened on one row of it.
export const askHref = (
  module: string,
  a: { automation: string; step: string },
  row?: string,
): string =>
  `#/module/${module}/ask/${a.automation}/${encodeURIComponent(a.step)}${row ? `?row=${row}` : ''}`

// A board's card that waits for the person opens where it waits (M10); any other, its row.
export const whereItWaits =
  (waits: RowWaits | undefined, row: (id: string) => void) =>
  (id: string): void => {
    const at = waits?.[id]
    if (at) openLink(askHref(at.module, at, id))
    else row(id)
  }
