// What is said of a row under its name on its own page, whichever tab is open: the fields its module
// names (where it stands, what it waits for, its links), and at the right what the person can do
// with it in one press (its moves and its buttons; quiet leaves them out, as in a flow).
import type { RowPageView } from '@alpha/core/api'
import { RowButtonBar } from '../table/RowButtons.tsx'
import { show } from '../table/values.ts'
import { Choice } from '../ui/pill.tsx'

export function RowHead({ view, quiet = false }: { view: RowPageView; quiet?: boolean }) {
  const fields = (view.head ?? []).flatMap((slug) => view.fields.find((f) => f.slug === slug) ?? [])
  if (!fields.length) return null
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-ink-2 text-md">
      {fields.map((f) => {
        const value = view.row.values[f.slug]
        const words = show(f, value, view.names)
        if (!words) return null
        if (f.kind === 'choice' && !f.many) return <Choice key={f.id} of={f} value={words} />
        if (f.kind === 'link')
          return (
            <a
              key={f.id}
              href={String(value)}
              target="_blank"
              rel="noreferrer"
              className="text-accent hover:underline"
            >
              {f.name}
            </a>
          )
        return <span key={f.id}>{words}</span>
      })}
      {!quiet && (
        <span className="ml-auto">
          <RowButtonBar row={view.row} />
        </span>
      )}
    </div>
  )
}
