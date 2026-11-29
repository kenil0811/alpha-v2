import type { KeptTable } from '@alpha/core/api'
import { api } from './api.ts'
import { openLink } from './opened.ts'
import { Embedded } from './Rules.tsx'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { Failed, useLoad } from './ui/failed.tsx'
import { Section } from './ui/section.tsx'

// Settings › Automations: every automation in one shared table, each opening its page. A module's
// Setup and the model's own words still call them automations.
export function Automations({ version }: { version: number }) {
  // every module's automations as one table from the core: On or Paused changes in its cell
  const { data, failed, retry } = useLoad<KeptTable>(
    version >= 0 ? '/api/kept/automations' : null,
    version,
  )
  return (
    <Section title="Automations" about="Every automation, what it does and when it last ran.">
      {failed && !data && <Failed words={failed} onRetry={retry} />}
      {data && (
        <Embedded
          data={data}
          open={(id) => {
            openLink(`#/automation/${id}`)
          }}
          rowAction={(r) => <RunNow id={r.id} />}
        />
      )}
    </Section>
  )
}

// An automation run from the list (Kenil, 10 Nov); one already running says so in a line beside
// it, read aloud, never only in a tip (R5)
function RunNow({ id }: { id: string }) {
  const { busy, problem, act } = useAct()
  return (
    <span className="flex items-center gap-2">
      <Refusal words={problem} />
      <Button
        size="sm"
        variant="ghost"
        busy={busy}
        disabled={busy}
        onClick={(e) => {
          e.stopPropagation()
          void act(() => api.post(`/api/automations/${id}/run`))
        }}
      >
        Run now
      </Button>
    </span>
  )
}
