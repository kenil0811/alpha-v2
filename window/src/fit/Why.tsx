// Why a row was wrong for the person (the kit format's why on a row's move; ui-rules T36): asked once the
// row has gone where they sent it, by a press on a reason or in their own words. Alpha makes it a line of
// what fits and opens that page with the line in it, showing what it would change; Save is theirs.
// Closed, the row stays where they sent it and nothing more is asked. Mounted once, as the row it is
// about may have left the screen.
import type { FitWhy } from '@alpha/core/api'
import { useState, useSyncExternalStore } from 'react'
import { api } from '../api.ts'
import { Refusal, useAct } from '../ui/act.tsx'
import { Button } from '../ui/button.tsx'
import { Dialog } from '../ui/dialog.tsx'
import { Field } from '../ui/field.tsx'
import { suggest } from './draft.ts'

interface Asked {
  table: string
  reasons: string[]
  row: string
}
let asked: Asked | null = null
const listeners = new Set<() => void>()
const set = (to: Asked | null) => {
  asked = to
  for (const l of listeners) l()
}
export const askWhy = (a: Asked) => set(a)

export function Why() {
  const now = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => asked,
  )
  return now ? <Ask key={now.row} {...now} /> : null
}

function Ask({ table, reasons, row }: Asked) {
  const [words, setWords] = useState('')
  const [said, setSaid] = useState<string | null>(null) // the reason on its way
  const { busy, problem, act } = useAct()
  const send = (why: string) => {
    if (!why.trim() || busy) return
    setSaid(why)
    void act(async () => {
      const got = await api.post<FitWhy>(`/api/fit/${table}/why`, { row, why })
      suggest(got.table, got.line)
    }).then((ok) => {
      if (!ok) return
      set(null)
      window.location.hash = `#/table/${table}`
    })
  }
  return (
    <Dialog
      open
      title="Why not this one?"
      onClose={() => set(null)}
      cross="Close"
      actions={
        <Button
          variant="primary"
          busy={busy && said === words}
          disabled={busy || !words.trim()}
          onClick={() => send(words)}
        >
          See what it changes
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          {reasons.map((r) => (
            <Button
              key={r}
              size="sm"
              busy={busy && said === r}
              disabled={busy}
              onClick={() => send(r)}
            >
              {r}
            </Button>
          ))}
        </div>
        <Field
          aria-label="In your own words"
          placeholder="Or in your own words"
          value={words}
          disabled={busy}
          onChange={(e) => setWords(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') send(words)
          }}
        />
        <Refusal words={problem} />
      </div>
    </Dialog>
  )
}
