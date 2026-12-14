// The ones a document starts from (Kenil, 14 Dec: resumes as templates), as cards to pick from over it: each
// its name and what it is good for, the one in use marked. Picking makes the document from it; the one
// as it goes now is kept among them under a name.
import type { DrawnDocument, RowAsk } from '@alpha/core/api'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { api } from '../api.ts'
import { Refusal, useAct } from '../ui/act.tsx'
import { Busy } from '../ui/busy.tsx'
import { Button } from '../ui/button.tsx'
import { cn } from '../ui/cn.ts'
import { Field } from '../ui/field.tsx'
import { notify } from '../ui/notice.tsx'

export function Picks({
  picks,
  row,
  onDone,
}: {
  picks: NonNullable<DrawnDocument['picks']>
  row: string
  onDone: () => void
}) {
  const { busy, on, problem, act } = useAct(onDone)
  const { use } = picks
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-2.5">
        {picks.options.map((o) => {
          const picked = o.id === picks.on
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={picked}
              disabled={busy || !use}
              onClick={() =>
                !picked &&
                use &&
                void act(
                  () => api.post(`/api/automations/${use.automation}/run`, { row, words: o.name }),
                  o.id,
                )
              }
              className={cn(
                'flex min-h-16 flex-col gap-0.5 rounded-lg border px-3.5 py-2.5 text-left transition-colors press',
                picked ? 'border-accent bg-accent-soft' : 'border-line bg-surface hover:bg-hover',
              )}
            >
              <span className="flex items-center gap-1.5 font-medium text-ink text-md">
                <span className="min-w-0 flex-1 truncate">{o.name}</span>
                {picked && <Check aria-label="In use" className="size-4 text-accent" />}
              </span>
              {busy && on === o.id ? (
                <Busy className="text-ink-3 text-sm">Making it</Busy>
              ) : (
                <span className="line-clamp-2 text-ink-3 text-sm">{o.about}</span>
              )}
            </button>
          )
        })}
      </div>
      <Refusal words={problem} />
    </div>
  )
}

// This one kept as one to start from, under the name they give it.
export function KeepIt({ keep, row, onDone }: { keep: RowAsk; row: string; onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const { busy, problem, act } = useAct(onDone)
  if (!open)
    return (
      <Button size="sm" onClick={() => setOpen(true)}>
        {keep.label}
      </Button>
    )
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        const words = name.trim()
        if (words)
          void act(() => api.post(`/api/automations/${keep.automation}/run`, { row, words })).then(
            (ok) => {
              if (!ok) return
              notify({ words: `Kept as ${words}.` })
              setOpen(false)
              setName('')
            },
          )
      }}
    >
      <Field
        autoFocus
        className="min-w-40 flex-1"
        aria-label={keep.box}
        placeholder={keep.box}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      />
      <Button size="sm" type="submit" variant="primary" busy={busy} disabled={!name.trim()}>
        Keep
      </Button>
      <Refusal words={problem} />
    </form>
  )
}
