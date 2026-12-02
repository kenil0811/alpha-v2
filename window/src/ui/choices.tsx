// A question's answers as a list to pick from, one full-width row each (Kenil, 2 Dec: "can we
// make cards look better", as Set up Alpha asks): used when the answers are long or more than two.
// The one the asker recommends is marked Recommended, with why under it, and stands out as the
// main one (rules C1); the person's own words come by the chat icon under the list (L20).
import type { ReactNode } from 'react'
import { answerWords } from '../vocabulary.ts'
import { cn } from './cn.ts'
import { FOCUS } from './field.tsx'
import { Pill } from './pill.tsx'
import { isYesNo } from './yes-no.tsx'

// Whether a question's answers read better as a list than as a row of buttons: never a plain Yes
// and No, which are the tick and the cross (L20).
export const asList = (options: string[]): boolean =>
  !isYesNo(options) && (options.length > 2 || options.some((o) => answerWords(o).length > 22))

export function Choices({
  options,
  recommends,
  busy,
  onAnswer,
  own,
}: {
  options: string[]
  recommends?: { answer: string; why: string } | null | undefined
  busy: boolean
  onAnswer: (answer: string) => void
  own?: ReactNode // the chat icon for the person's own words
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {options.map((o) => {
        const rec = recommends?.answer === o
        return (
          <button
            key={o}
            type="button"
            disabled={busy}
            onClick={() => onAnswer(o)}
            className={cn(
              'flex w-full flex-col gap-0.5 rounded-md border px-3.5 py-2 text-left transition-colors press disabled:opacity-50',
              rec
                ? 'border-accent-line bg-accent-soft hover:border-accent'
                : 'border-line bg-surface hover:bg-hover',
              FOCUS,
            )}
          >
            <span className="flex items-center gap-2 text-ink text-md">
              <span className="min-w-0 flex-1">{answerWords(o)}</span>
              {rec && <Pill tone="accent">Recommended</Pill>}
            </span>
            {rec && recommends?.why && <span className="text-ink-2 text-sm">{recommends.why}</span>}
          </button>
        )
      })}
      {own && (
        <div className="flex items-center gap-2 text-ink-3 text-sm">
          {own}
          <span>Or answer in your own words</span>
        </div>
      )}
    </div>
  )
}
