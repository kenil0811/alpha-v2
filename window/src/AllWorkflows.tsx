// Settings › Workflows (the workflows design; Kenil, 8 Dec: back to the design): every workflow in
// one small table, each module's in the rail's order, then each agent's own routines. A row is its
// name, opening its page; the module it is in (or the agent whose routine it is), opening that
// module's Setup (or the agent); how it starts; its last run; its switch; and ⋮, with Run now. Its
// sentence and its steps are on its page and on its module's Setup. Under it, what
// is kept in sync (KeptInSync.tsx).
import type { WorkflowView } from '@alpha/core/api'
import { api } from './api.ts'
import { KeptInSync } from './KeptInSync.tsx'
import { dateWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Busy } from './ui/busy.tsx'
import { Failed, useLoad } from './ui/failed.tsx'
import { Part } from './ui/part.tsx'
import { Empty } from './ui/section.tsx'
import { SmallCell, SmallRow, SmallTable } from './ui/small-table.tsx'
import { Switch } from './ui/switch.tsx'
import { atWords } from './WorkflowDid.tsx'
import { Ended, WorkflowMenu } from './Workflows.tsx'

export function AllWorkflows({ version }: { version: number }) {
  const { data, failed, retry } = useLoad<WorkflowView[]>(
    version >= 0 ? '/api/workflows' : null,
    version,
  )
  // one that only copies from a connection is under Kept in sync, with the rest of what is kept
  const flows = data?.filter((w) => !w.copies)
  return (
    <>
      <Part
        title="Workflows"
        about="What runs on its own: each module’s workflows, then each agent’s own routines."
      >
        {failed && !data && <Failed words={failed} onRetry={retry} />}
        {flows && !flows.length && <Empty>Nothing runs on its own yet.</Empty>}
        {!!flows?.length && <WorkflowTable flows={flows} onChange={retry} />}
      </Part>
      <KeptInSync version={version} />
    </>
  )
}

const upFirst = (words: string) => `${words.charAt(0).toUpperCase()}${words.slice(1)}`

export function WorkflowTable({
  flows,
  onChange,
}: {
  flows: WorkflowView[]
  onChange: () => void
}) {
  return (
    <SmallTable
      head={[
        // shares of the card, so a narrow window cuts every column a little, never one away
        { name: 'Workflow' },
        { name: 'Module', className: 'w-[16%]' },
        { name: 'Starts', className: 'w-[26%]' },
        { name: 'Last run', className: 'w-[24%]' },
        { name: 'On', className: 'w-20', quiet: true },
      ]}
    >
      {flows.map((w) => (
        <WorkflowRow key={w.id} w={w} onChange={onChange} />
      ))}
    </SmallTable>
  )
}

function WorkflowRow({ w, onChange }: { w: WorkflowView; onChange: () => void }) {
  const { busy, problem, act } = useAct(onChange)
  const at = w.module
    ? { name: w.module.name, href: `#/module/${w.module.id}/setup` }
    : w.agent
      ? { name: w.agent.name, href: `#/agent/${w.agent.id}` }
      : null
  const starts = upFirst(w.when)
  const r = w.shown
  return (
    <SmallRow>
      <SmallCell tip={w.name}>
        <a href={`#/automation/${w.id}`} className="truncate text-ink hover:underline">
          {w.name}
        </a>
      </SmallCell>
      <SmallCell tip={at?.name}>
        {at && (
          <a href={at.href} className="truncate text-ink-2 hover:underline">
            {at.name}
          </a>
        )}
      </SmallCell>
      <SmallCell tip={starts} className="text-ink-2">
        <span className="truncate">{starts}</span>
      </SmallCell>
      <SmallCell className="text-ink-2">
        {r?.state === 'running' ? (
          <Busy className="truncate">{`Running since ${dateWords(r.at, 'clock')}`}</Busy>
        ) : (
          r && (
            <span className="truncate">
              {upFirst(atWords(r.at))}
              <Ended w={w} />
            </span>
          )
        )}
      </SmallCell>
      {/* a refusal takes the room it needs, beside the switch (R5) */}
      <SmallCell end className="max-w-none whitespace-nowrap">
        <Refusal words={problem} />
        <Switch
          checked={w.state === 'on'}
          disabled={busy}
          label={w.name}
          onChange={(on) =>
            act(() => api.post(`/api/automations/${w.id}`, { state: on ? 'on' : 'paused' }))
          }
        />
        <WorkflowMenu
          w={w}
          shown
          run={() => void act(() => api.post(`/api/automations/${w.id}/run`))}
        />
      </SmallCell>
    </SmallRow>
  )
}
