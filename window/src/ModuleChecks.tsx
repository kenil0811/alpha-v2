// A module's checks on its Setup, under What it is for (the Module builder redesign, step 4): the
// tests it keeps, each with how it last came out and when, and Run now. Alpha runs them again by
// itself after any change to the module, by anyone (rules D21); a check that broke says why.
import type { ModuleView } from '@alpha/core/api'
import { api } from './api.ts'
import { dayWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { DoneTick } from './ui/done-tick.tsx'
import { List, Row } from './ui/list.tsx'
import { Part } from './ui/part.tsx'

export function ModuleChecks({ m, onChange }: { m: ModuleView; onChange: () => void }) {
  const run = useAct(onChange)
  if (!m.checks.length) return null
  return (
    <Part
      title="Checks"
      about={`How we know ${m.name} works: each runs on made-up rows in a world of its own, and again by itself after any change to ${m.name}.`}
      action={
        <Button
          size="sm"
          busy={run.busy}
          disabled={run.busy}
          onClick={() => void run.act(() => api.post(`/api/modules/${m.id}/checks`))}
        >
          Run now
        </Button>
      }
    >
      <List>
        {m.checks.map((c) => (
          <Row
            key={c.name}
            lead={
              <span className="grid size-4 place-items-center">
                {c.result === 'passed' ? (
                  <DoneTick done className="size-4 text-good" />
                ) : c.result === 'failed' ? (
                  <span className="text-bad">✗</span>
                ) : (
                  <span className="size-1.5 rounded-full bg-ink-3" />
                )}
              </span>
            }
            title={<span className="font-normal">{c.name.replaceAll('-', ' ')}</span>}
            sub={
              c.result === 'failed'
                ? `Failed ${c.at ? dayWords(c.at) : ''}: ${c.why ?? ''}`
                : c.result === 'passed'
                  ? `Passed ${c.at ? dayWords(c.at) : ''}`
                  : 'Not run yet'
            }
          />
        ))}
      </List>
      <Refusal words={run.problem} />
    </Part>
  )
}
