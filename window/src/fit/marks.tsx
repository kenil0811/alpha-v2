// How a row stands against the lines that say what fits (ui-rules T36): a tick for one it meets, a cross
// for one it misses, a question mark for one it does not say, each with the line's words; never points.
import type { FitLines, FitMark } from '@alpha/core/api'
import { Check, CircleHelp, X } from 'lucide-react'
import { cn } from '../ui/cn.ts'

const LOOK = {
  yes: { label: 'Meets', icon: Check, tone: 'text-good' },
  no: { label: 'Misses', icon: X, tone: 'text-bad' },
  unknown: { label: 'Does not say', icon: CircleHelp, tone: 'text-ink-3' },
}

export function Mark({ mark, words, small }: { mark: FitMark; words: string; small?: boolean }) {
  const { label, icon: Icon, tone } = LOOK[mark.verdict]
  return (
    <span
      className={cn('flex min-w-0 items-start gap-1', small ? 'text-sm' : 'text-md')}
      data-tip={[label, mark.why].filter(Boolean).join(': ')}
    >
      <Icon aria-label={label} className={cn('mt-0.5 size-3.5 shrink-0', tone)} />
      <span className={cn('min-w-0', mark.verdict === 'unknown' && 'text-ink-3')}>{words}</span>
    </span>
  )
}

// On a card: what counts for the row, and anything it must have and misses; a line it must have and
// meets goes without saying.
export function Marks({ lines, marks }: { lines: FitLines['lines']; marks: FitMark[] }) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1 text-ink-2">
      {lines.map((l, i) => {
        const mark = marks[i]
        return mark && (!l.must || mark.verdict === 'no') ? (
          <Mark key={l.words} mark={mark} words={l.words} small />
        ) : null
      })}
    </span>
  )
}

// On the row itself: every line, what it must have first, with why in the row's own words.
export function FitOnRow({ fit, marks }: { fit: FitLines; marks: FitMark[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      {fit.lines.map((l, i) => {
        const mark = marks[i]
        return mark ? (
          <div key={l.words} className="text-ink">
            <Mark mark={mark} words={l.words} />
            {mark.why && <div className="pl-4.5 text-ink-3 text-sm">{mark.why}</div>}
          </div>
        ) : null
      })}
      <a
        href={`#/table/${fit.by.id}`}
        className="mt-1 self-start text-accent text-md hover:underline"
      >
        Change {fit.by.name.toLowerCase()}
      </a>
    </div>
  )
}
