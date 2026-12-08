// A page for each workflow, run and rule, so each can be linked to, reviewed and shared:
// #/automation/<id>, #/run/<id>, #/rule/<id>. Each is built from what the core already serves
// (/api/workflows/:id, /api/working, /api/activity, /api/rules) and comes again when the world
// changes, so a running run's steps arrive as they happen.
import type {
  AutomationView,
  RuleView,
  RunView,
  WorkflowView,
  WorkingModuleView,
} from '@alpha/core/api'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { AgentAutomationPage } from './AgentAutomations.tsx'
import { api, isGone } from './api.ts'
import { RunRow } from './Logs.tsx'
import { Record } from './Record.tsx'
import { dayWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { Failed, Gone, useFailed, useLoad } from './ui/failed.tsx'
import { FRAME } from './ui/frame.tsx'
import { List, Row } from './ui/list.tsx'
import { SIDE_WORDS } from './ui/sides.ts'
import { Waiting } from './ui/waiting.tsx'
import { Controls, RunLine, States, StepTiles } from './Workflows.tsx'

export type ItemKind = 'automation' | 'run' | 'rule'

// The bar holds the way back (the crumb); the page names what the item is, then its title.
// What acts on the item sits on its title's line, at the right.
function Page({
  kind,
  title,
  acts,
  children,
}: {
  kind: ReactNode
  title: string
  acts?: ReactNode
  children: ReactNode
}) {
  const h1 = <h1 className="font-serif text-2xl text-ink">{title}</h1>
  return (
    <Record kind={kind}>
      {acts ? (
        <div className="flex flex-wrap items-center gap-2">
          {h1}
          {acts}
        </div>
      ) : (
        h1
      )}
      {children}
    </Record>
  )
}

// Facts about an item, a term and its value a line each.
function Facts({ lines }: { lines: [string, ReactNode][] }) {
  return (
    <dl className={`${FRAME} grid grid-cols-[160px_1fr] gap-x-4 gap-y-2 p-4 text-md`}>
      {lines.map(([term, value]) => (
        <div key={term} className="contents">
          <dt className="text-ink-3">{term}</dt>
          <dd className="text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

// The module and automation a run or an automation belongs to, found among what does work on its own.
function findAutomation(
  modules: WorkingModuleView[],
  pick: (m: WorkingModuleView, a: AutomationView) => boolean,
) {
  for (const m of modules)
    for (const a of m.automations) if (pick(m, a)) return { module: m, automation: a }
  return null
}

export function ItemPage({
  kind,
  id,
  version,
  onName,
}: {
  kind: ItemKind
  id: string
  version: number
  onName: (name: string) => void
}) {
  if (kind === 'automation') return <WorkflowPage id={id} version={version} onName={onName} />
  return <RunOrRule kind={kind} id={id} version={version} onName={onName} />
}

function RunOrRule({
  kind,
  id,
  version,
  onName,
}: {
  kind: Exclude<ItemKind, 'automation'>
  id: string
  version: number
  onName: (name: string) => void
}) {
  const at = (url: string, of: ItemKind) => (version >= 0 && kind === of ? url : null)
  // a run names the workflow it is one of, found among what does work on its own
  const working = useLoad<WorkingModuleView[]>(at('/api/working', 'run'), version).data
  const loads = {
    run: useLoad<RunView[]>(at('/api/activity', 'run'), version),
    rule: useLoad<RuleView[]>(at('/api/rules', 'rule'), version),
  }
  const runs = loads.run.data
  const rules = loads.rule.data
  // what the page is about, found before anything is drawn, so its name reaches the bar
  const run = kind === 'run' ? runs?.find((r) => r.id === id) : undefined
  const rule = kind === 'rule' ? rules?.find((r) => r.id === id) : undefined
  const name = run?.name ?? (rule ? 'A rule' : undefined)
  useEffect(() => {
    onName(name ?? '')
  }, [name, onName])
  const load = loads[kind]
  if (load.data === undefined)
    return load.failed ? (
      <Failed className="p-6" words={load.failed} onRetry={load.retry} />
    ) : (
      <Loading />
    )
  if (run) {
    const by = working
      ? findAutomation(working, (m, a) => m.id === run.moduleId && a.name === run.name)
      : null
    return <RunPage run={run} automation={by?.automation ?? null} />
  }
  if (rule) return <RulePage rule={rule} />
  return (
    <Gone
      what={{ run: 'This run', rule: 'This rule' }[kind]}
      back={
        {
          run: { label: 'Logs', href: '#/settings/logs' },
          rule: { label: 'Boundaries', href: '#/settings/boundaries' },
        }[kind]
      }
    />
  )
}

const Loading = () => <Waiting />

// A workflow's own page (#/automation/<id>): Workflow in its module, opening that module's Setup;
// its name with Run now, its switch and ⋮; its sentence (said here alone, never on Setup); one line
// of how it starts, its last run and its next; its steps as the same tiles as on Setup, each
// opening its panel beside; and its earlier runs, in Logs (Kenil, 8 Dec: back to the design). An
// agent's routine has its agent's routine page.
function WorkflowPage({
  id,
  version,
  onName,
}: {
  id: string
  version: number
  onName: (name: string) => void
}) {
  const [w, setW] = useState<WorkflowView | null>() // null: gone
  const { failed, ok, fail } = useFailed()
  const load = useCallback(() => {
    api
      .get<WorkflowView>(`/api/workflows/${id}`)
      .then(ok(setW), (e) => (isGone(e) ? setW(null) : fail(e)))
  }, [id, ok, fail])
  useEffect(() => {
    if (version >= 0) load()
  }, [load, version])
  const m = w?.module
  useEffect(() => {
    if (w !== undefined && (w === null || w.module)) onName(w?.name ?? '')
  }, [w, onName])
  if (w === undefined)
    return failed ? <Failed className="p-6" words={failed} onRetry={load} /> : <Loading />
  if (w === null)
    return <Gone what="This workflow" back={{ label: 'Workflows', href: '#/settings/workflows' }} />
  if (!m) return <AgentAutomationPage id={id} version={version} onName={onName} />
  return (
    <Page
      kind={
        <>
          Workflow in{' '}
          <a href={`#/module/${m.id}/setup`} className="hover:underline">
            {m.name}
          </a>
        </>
      }
      title={w.name}
      acts={
        <>
          <States w={w} />
          <Controls w={w} onChange={load} logs={false} />
        </>
      }
    >
      <div className="-mt-3 flex flex-col gap-1">
        {w.description && <p className="text-base text-ink">{w.description}</p>}
        <RunLine w={w} onChange={load} start />
      </div>
      <StepTiles w={w} />
      <a
        href={`#/settings/logs?workflow=${w.id}`}
        className="self-start text-accent text-md hover:underline"
      >
        Earlier runs are in Logs ›
      </a>
    </Page>
  )
}

function RunPage({ run, automation }: { run: RunView; automation: AutomationView | null }) {
  return (
    <Page kind="Run" title={run.name}>
      <Facts
        lines={[
          ...(automation
            ? ([
                [
                  'Workflow',
                  <a key="a" href={`#/automation/${automation.id}`} className="hover:underline">
                    {automation.name}
                  </a>,
                ],
              ] as [string, ReactNode][])
            : []),
          ...(run.module && run.moduleId
            ? ([
                [
                  'Module',
                  <a key="m" href={`#/module/${run.moduleId}`} className="hover:underline">
                    {run.module}
                  </a>,
                ],
              ] as [string, ReactNode][])
            : []),
          ['Started', dayWords(run.startedAt)],
        ]}
      />
      <List>
        <RunRow
          run={run}
          open
          onOpen={() => undefined}
          onStop={() => void api.post(`/api/runs/${run.id}/stop`)}
        />
      </List>
    </Page>
  )
}

// A boundary: its words as code holds them, where it holds, where it came from and how often it
// was used. Switch off stops one of yours holding, kept to switch on again; what Alpha noticed is
// approved or dismissed.
const OFF: Record<RuleView['side'], string> = {
  never: 'Alpha may do this again.',
  ask: 'Alpha does this without asking you first, unless something else asks.',
  may: 'Alpha asks you again each time.',
}

function RulePage({ rule: r }: { rule: RuleView }) {
  const { busy, problem, act } = useAct()
  const noticed = r.kind === 'inferred'
  const turn = (to: 'on' | 'off' | 'approve') => act(() => api.post(`/api/rules/${r.id}/${to}`))
  return (
    <Page kind={noticed ? 'What Alpha noticed' : SIDE_WORDS[r.side]} title={r.words}>
      <Facts
        lines={[
          ['Applies', r.where],
          [
            noticed ? 'Noticed' : r.always ? 'Given when you pressed Always' : 'Made by',
            `${r.madeBy}, ${dayWords(r.madeAt)}`,
          ],
          ...(r.said ? ([['Asked in', `“${r.said}”`]] as [string, ReactNode][]) : []),
          ...(r.noticedFrom.length
            ? ([
                [
                  'From',
                  <span key="from" className="flex flex-col">
                    {r.noticedFrom.map((l) => (
                      <span key={l.id}>
                        {dayWords(l.at)}: {l.words}
                      </span>
                    ))}
                  </span>,
                ],
              ] as [string, ReactNode][])
            : []),
          ['Used', r.uses === 1 ? 'once' : r.uses ? `${r.uses} times` : 'not yet'],
          ['Last used', r.lastUsedAt ? dayWords(r.lastUsedAt) : 'not yet'],
          ...(r.offAt
            ? ([[noticed ? 'Dismissed' : 'Switched off', dayWords(r.offAt)]] as [
                string,
                ReactNode,
              ][])
            : []),
        ]}
      />
      {!r.offAt && noticed && (
        <List>
          <Row
            title="Make it your boundary"
            about="Alpha keeps to it from now on, as if you had said it."
            actions={
              <Button size="sm" disabled={busy} onClick={() => turn('approve')}>
                Approve
              </Button>
            }
          />
          <Row
            title="Dismiss it"
            about="Alpha stops following it; it stays listed."
            actions={
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => turn('off')}>
                Dismiss
              </Button>
            }
          />
        </List>
      )}
      {!r.offAt && !noticed && (
        <List>
          <Row
            title="Switch it off"
            about={`${OFF[r.side]} It stays listed, to switch on again.`}
            actions={
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => turn('off')}>
                Switch off
              </Button>
            }
          />
        </List>
      )}
      {r.offAt && (
        <List>
          <Row
            title="Switch it on"
            about="It holds again from now on."
            actions={
              <Button size="sm" disabled={busy} onClick={() => turn('on')}>
                Switch on
              </Button>
            }
          />
        </List>
      )}
      <Refusal words={problem} />
    </Page>
  )
}
