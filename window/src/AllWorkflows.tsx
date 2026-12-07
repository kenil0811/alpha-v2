// Settings › Workflows (the 5 Dec proposal's call 7; Kenil, 6 Dec: "very cluttered still"): every
// workflow, grouped under its module in the rail's order, then each agent's own routines under that
// agent, each group's name said once with Setup › beside it. A workflow is one line: its name,
// opening its page (its sentence and its steps are there), and under it how it starts and its last
// run, with how many steps it has where it has more than one; its switch at the right, and Run now
// and ⋮ under the pointer or the keyboard's focus.
import type { WorkflowView } from '@alpha/core/api'
import { dateWords } from './time.ts'
import { Busy } from './ui/busy.tsx'
import { Failed, useLoad } from './ui/failed.tsx'
import { Group, Item } from './ui/group.tsx'
import { Part } from './ui/part.tsx'
import { Empty } from './ui/section.tsx'
import { atWords, OneLine } from './WorkflowDid.tsx'
import { Controls, Ended } from './Workflows.tsx'

export function AllWorkflows({ version }: { version: number }) {
  const { data, failed, retry } = useLoad<WorkflowView[]>(
    version >= 0 ? '/api/workflows' : null,
    version,
  )
  return (
    <Part
      title="Workflows"
      about="What runs on its own: each module’s workflows, then each agent’s own routines."
    >
      {failed && !data && <Failed words={failed} onRetry={retry} />}
      {data && !data.length && <Empty>Nothing runs on its own yet.</Empty>}
      {data && <Grouped flows={data} onChange={retry} />}
    </Part>
  )
}

export function Grouped({ flows, onChange }: { flows: WorkflowView[]; onChange: () => void }) {
  return groupsOf(flows).map((g) => (
    <Group
      key={g.key}
      title={g.name}
      after={
        <a href={g.href} className="hover:text-accent">
          Setup ›
        </a>
      }
    >
      {g.flows.map((w) => (
        <WorkflowLine key={w.id} w={w} onChange={onChange} />
      ))}
    </Group>
  ))
}

// The workflows by where they belong, in the order the core gives them: a module's Setup, or the
// agent's own page (its Setup).
function groupsOf(flows: WorkflowView[]) {
  const groups = new Map<
    string,
    { key: string; name: string; href: string; flows: WorkflowView[] }
  >()
  for (const w of flows) {
    const at = w.module
      ? { key: w.module.id, name: w.module.name, href: `#/module/${w.module.id}/setup` }
      : w.agent
        ? { key: w.agent.id, name: w.agent.name, href: `#/agent/${w.agent.id}` }
        : null
    if (!at) continue
    const g = groups.get(at.key) ?? { ...at, flows: [] }
    g.flows.push(w)
    groups.set(at.key, g)
  }
  return [...groups.values()]
}

function WorkflowLine({ w, onChange }: { w: WorkflowView; onChange: () => void }) {
  const n = w.steps.length
  const r = w.shown
  const when = `${w.when.charAt(0).toUpperCase()}${w.when.slice(1)}`
  return (
    <Item
      title={
        <a href={`#/automation/${w.id}`} className="min-w-0 truncate hover:underline">
          {w.name}
        </a>
      }
      sub={
        <OneLine
          parts={[
            ...(n > 1 ? [`${n} steps`] : []),
            when,
            !r ? (
              'Not run yet'
            ) : r.state === 'running' ? (
              <Busy key="ran">{`Running since ${dateWords(r.at, 'clock')}`}</Busy>
            ) : (
              <span key="ran">
                {`Last run ${atWords(r.at)}`}
                <Ended w={w} />
              </span>
            ),
            ...(w.needs
              ? [<span key="needs" className="text-warn">{`Needs ${w.needs}`}</span>]
              : []),
          ]}
        />
      }
      actions={<Controls w={w} onChange={onChange} reveal />}
    />
  )
}
