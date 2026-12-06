// Tasks' Setup, as a module's: the automations that make tasks, the agents holding them and the
// properties a task has, each a part in the module Setup's own look.
import type {
  AgentView,
  AutomationView,
  FieldView,
  TasksView,
  WorkingModuleView,
} from '@alpha/core/api'
import { CalendarClock } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useAgents } from './Agents.tsx'
import { api } from './api.ts'
import { when } from './Modules.tsx'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { Confirm } from './ui/dialog.tsx'
import { Failed, useFailed } from './ui/failed.tsx'
import { Select } from './ui/field.tsx'
import { List, Row } from './ui/list.tsx'
import { Part } from './ui/part.tsx'
import { Pill } from './ui/pill.tsx'
import { Switch } from './ui/switch.tsx'

export function TasksSetup({ version, fields }: { version: number; fields: FieldView[] }) {
  const [modules, setModules] = useState<WorkingModuleView[]>([])
  const { failed, ok, fail } = useFailed()
  const load = useCallback(() => {
    api.get<WorkingModuleView[]>('/api/working').then(ok(setModules), fail)
  }, [ok, fail])
  useEffect(() => {
    if (version >= 0) load()
  }, [load, version])
  const agents = useAgents(version)
  // the open tasks, to count what each agent holds now
  const [open, setOpen] = useState<TasksView['lines']>([])
  useEffect(() => {
    if (version >= 0)
      api.get<TasksView>('/api/tasks?list=open').then(
        (v) => setOpen(v.lines),
        () => undefined,
      )
  }, [version])
  // every agent with an open task, the Chief of staff too, named by the agents list else by the
  // task's own owner words
  const held = [
    ...Map.groupBy(
      open.filter((t) => t.ownerId),
      (t) => t.ownerId as string,
    ),
  ]
    .map(([id, ts]) => {
      const a = agents.find((x) => x.id === id)
      return { id, name: a?.name ?? ts[0]?.owner ?? id, title: a?.title, n: ts.length }
    })
    .sort((x, y) => y.n - x.n)
  // an automation that wakes an agent hands it a task each time it runs
  const making: AutomationView[] = modules.flatMap((m) => m.automations).filter((s) => s.wakes)
  return (
    <div className="h-full overflow-y-auto">
      <div className="flex max-w-page flex-col gap-7 px-7 py-6">
        <Part
          title="Automations"
          about="The automations that hand an agent a task each time they run."
        >
          {failed && <Failed words={failed} onRetry={load} />}
          {making.length > 0 && (
            <List>
              {making.map((s) => (
                <OneAutomation key={s.id} a={s} agents={agents} onChange={load} />
              ))}
            </List>
          )}
        </Part>
        <Part title="Agents" about="The agents that hold open tasks now.">
          {held.length ? (
            <List>
              {held.map((a) => {
                const n = a.n
                return (
                  <Row
                    key={a.id}
                    className="relative hover:bg-canvas"
                    title={
                      <a href={`#/agent/${a.id}`} className="after:absolute after:inset-0">
                        {a.name}
                      </a>
                    }
                    sub={`${a.title ? `${a.title} · ` : ''}${n} open task${n === 1 ? '' : 's'}`}
                  />
                )
              })}
            </List>
          ) : (
            <p className="text-ink-2 text-md">No agent holds a task yet.</p>
          )}
        </Part>
        <Part title="Properties" about="What every task has.">
          <List>
            {fields.map((f) => (
              <Row
                key={f.id}
                title={f.name}
                sub={f.choices.length ? f.choices.join(', ') : f.kind}
              />
            ))}
          </List>
        </Part>
      </div>
    </div>
  )
}

// One automation that hands an agent a task: Run now, on or paused, and the agent it runs with,
// changed after a question, since that holds for every run from then on.
function OneAutomation({
  a,
  agents,
  onChange,
}: {
  a: AutomationView
  agents: AgentView[]
  onChange: () => void
}) {
  const { busy, problem, act } = useAct(onChange)
  // who it wakes changes every run from then on: asked first (ui-rules M2)
  const [picked, setPicked] = useState<AgentView | null>(null)
  return (
    <>
      <Row
        lead={<CalendarClock className="size-4 text-ink-3" />}
        title={
          <a href={`#/automation/${a.id}`} className="hover:underline">
            {a.name}
          </a>
        }
        sub={`${a.state === 'on' ? 'Runs' : 'Would run'} ${a.when} · last ran ${when(a.lastRunAt)}${
          a.needs ? ` · ${a.needs}` : ''
        }`}
        actions={
          <>
            <Refusal words={problem} />
            {a.running && <Pill tone="accent">Running</Pill>}
            {a.wakes && (
              <Select
                value={a.wakes.id}
                aria-label={`The agent ${a.name} runs with`}
                disabled={busy}
                onChange={(e) => setPicked(agents.find((x) => x.id === e.target.value) ?? null)}
              >
                {agents.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </Select>
            )}
            <Button
              size="sm"
              variant="ghost"
              disabled={busy || a.running}
              onClick={() => act(() => api.post(`/api/automations/${a.id}/run`))}
            >
              Run now
            </Button>
            <Switch
              checked={a.state === 'on'}
              disabled={busy}
              label={a.name}
              onChange={(on) =>
                act(() => api.post(`/api/automations/${a.id}`, { state: on ? 'on' : 'paused' }))
              }
            />
          </>
        }
      />
      {picked && a.wakes && (
        <Confirm
          open
          title={`Run with ${picked.name} instead?`}
          yes="Change"
          done={{ words: `${a.name} now runs with ${picked.name}.` }}
          busy={busy}
          onClose={() => setPicked(null)}
          onYes={() => act(() => api.post(`/api/automations/${a.id}/agent`, { agent: picked.id }))}
        >
          {a.name} runs with {picked.name} every time from now on, in place of {a.wakes.name}.
        </Confirm>
      )}
    </>
  )
}
