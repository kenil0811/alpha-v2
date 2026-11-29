// A page for each automation, run and rule, so each can be linked to, reviewed and shared:
// #/automation/<id>, #/run/<id>, #/rule/<id>. Each is built from what the core already serves
// (/api/working, /api/activity, /api/rules) and comes again when the world changes, so a running
// run's steps arrive as they happen.
import type { AutomationView, RuleView, RunView, WorkingModuleView } from '@alpha/core/api'
import { type ReactNode, useEffect, useState } from 'react'
import { AgentAutomationPage } from './AgentAutomations.tsx'
import { api } from './api.ts'
import { RunRow } from './Logs.tsx'
import { openLink } from './opened.ts'
import { Record } from './Record.tsx'
import { dayWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { Failed, Gone, useLoad } from './ui/failed.tsx'
import { FRAME } from './ui/frame.tsx'
import { List, Row } from './ui/list.tsx'
import { Pill } from './ui/pill.tsx'
import { SIDE_WORDS } from './ui/sides.ts'
import { Switch } from './ui/switch.tsx'
import { UpdateNow } from './ui/update-now.tsx'
import { Waiting } from './ui/waiting.tsx'

export type ItemKind = 'automation' | 'run' | 'rule'

// The bar holds the way back (the crumb); the page names what the item is, then its title.
function Page({ kind, title, children }: { kind: string; title: string; children: ReactNode }) {
  return (
    <Record kind={kind}>
      <h1 className="font-serif text-2xl text-ink">{title}</h1>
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
  const at = (url: string) => (version >= 0 ? url : null)
  const loads = {
    automation: useLoad<WorkingModuleView[]>(at('/api/working'), version),
    run: useLoad<RunView[]>(at('/api/activity'), version),
    rule: useLoad<RuleView[]>(at('/api/rules'), version),
  }
  const working = loads.automation.data
  const runs = loads.run.data
  const rules = loads.rule.data
  // what the page is about, found before anything is drawn, so its name reaches the bar
  const automation =
    kind === 'automation' && working ? findAutomation(working, (_, a) => a.id === id) : null
  const run = kind === 'run' ? runs?.find((r) => r.id === id) : undefined
  const rule = kind === 'rule' ? rules?.find((r) => r.id === id) : undefined
  const name = automation?.automation.name ?? run?.name ?? (rule ? 'A rule' : undefined)
  // an automation not found among the modules is an agent's, and its own page names it
  const agents = kind === 'automation' && !!working && !automation
  useEffect(() => {
    if (!agents) onName(name ?? '')
  }, [name, onName, agents])
  const load = loads[kind]
  if (load.data === undefined)
    return load.failed ? (
      <Failed className="p-6" words={load.failed} onRetry={load.retry} />
    ) : (
      <Loading />
    )
  if (agents) {
    return <AgentAutomationPage id={id} version={version} onName={onName} />
  }
  if (automation)
    return (
      <AutomationPage
        module={automation.module}
        automation={automation.automation}
        runs={(runs ?? []).filter(
          (r) => r.moduleId === automation.module.id && r.name === automation.automation.name,
        )}
      />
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
      what={{ automation: 'This automation', run: 'This run', rule: 'This rule' }[kind]}
      back={
        {
          automation: { label: 'Automations', href: '#/settings/automations' },
          run: { label: 'Logs', href: '#/settings/logs' },
          rule: { label: 'Boundaries', href: '#/settings/boundaries' },
        }[kind]
      }
    />
  )
}

const Loading = () => <Waiting />

function AutomationPage({
  module: m,
  automation: a,
  runs,
}: {
  module: WorkingModuleView
  automation: AutomationView
  runs: RunView[]
}) {
  // what changes comes back through the world's next change, which loads the page again
  const { busy, problem, act } = useAct()
  return (
    <Page kind={`Automation in ${m.name}`} title={a.name}>
      {a.description && <p className="text-ink-2 text-md">{a.description}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Switch
          checked={a.state === 'on'}
          label={a.name}
          disabled={busy}
          onChange={(on) =>
            act(() => api.post(`/api/automations/${a.id}`, { state: on ? 'on' : 'paused' }))
          }
        />
        <span className="text-ink-2 text-md">{a.state === 'on' ? 'On' : 'Paused'}</span>
        <UpdateNow
          label="Run now"
          at={a.lastRunAt}
          busy={busy || a.running}
          onClick={() => act(() => api.post(`/api/automations/${a.id}/run`))}
        />
        {a.running && <Pill tone="accent">Running</Pill>}
        {a.needs && <Pill tone="warn">{a.needs}</Pill>}
        <Refusal words={problem} />
      </div>
      <Facts
        lines={[
          [
            'Module',
            <a key="m" href={`#/module/${m.id}/setup`} className="hover:underline">
              {m.name}
            </a>,
          ],
          [a.state === 'on' ? 'Runs' : 'Would run', a.when],
          ['Last ran', a.lastRunAt ? dayWords(a.lastRunAt) : 'not yet'],
        ]}
      />
      <h2 className="font-medium font-serif text-ink text-xl">Recent runs</h2>
      {runs.length > 0 && (
        <List>
          {runs.map((r) => (
            <RunRow
              key={r.id}
              run={r}
              open={false}
              onOpen={() => {
                openLink(`#/run/${r.id}`)
              }}
              onStop={() => act(() => api.post(`/api/runs/${r.id}/stop`))}
            />
          ))}
        </List>
      )}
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
                  'Automation',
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
