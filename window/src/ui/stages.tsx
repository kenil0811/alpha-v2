// Where a flow stands (a build on New module): its stages in a row, each one done ticked, the one at
// hand marked, the rest still to come. Read aloud as steps, the one at hand as the current step.
import { Check } from 'lucide-react'
import { cn } from './cn.ts'

export function Stages({ stages, at }: { stages: string[]; at: number }) {
  return (
    <ol aria-label="Stages" className="flex flex-wrap items-center gap-2 text-sm">
      {stages.map((s, i) => (
        <li
          key={s}
          className="flex items-center gap-2"
          aria-current={i === at ? 'step' : undefined}
        >
          {i > 0 && <span aria-hidden className="h-px w-6 bg-line" />}
          <span
            className={cn(
              'grid size-5 place-items-center rounded-full border text-xs',
              i < at
                ? 'border-good text-good'
                : i === at
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line text-ink-3',
            )}
          >
            {i < at ? <Check className="size-3" /> : i + 1}
          </span>
          <span
            className={cn(i === at ? 'font-medium text-ink' : i < at ? 'text-ink-2' : 'text-ink-3')}
          >
            {s}
          </span>
        </li>
      ))}
    </ol>
  )
}
