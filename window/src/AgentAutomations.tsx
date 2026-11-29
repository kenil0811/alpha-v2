// An agent's routines, what people asked it to do on a clock for themselves: a line each on its
// page with who asked, and each one's own page with what it does, when, and how its runs came out.
// Made in chat with the agent, or here. Under them, the modules' automations that hand it their work.
import type { AgentAutomationView, AgentDetail } from '@alpha/core/api'
import { CalendarClock, Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api, isGone, Problem } from './api.ts'
import { Record } from './Record.tsx'
import { dayWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { cn } from './ui/cn.ts'
import { Confirm } from './ui/dialog.tsx'
import { Failed, Gone, useFailed } from './ui/failed.tsx'
import { Field, FOCUS, Select } from './ui/field.tsx'
import { Frame } from './ui/frame.tsx'
import { Info } from './ui/info.tsx'
import { List, Row } from './ui/list.tsx'
import { More } from './ui/more.tsx'
import { Pill } from './ui/pill.tsx'
import { DeleteItem } from './ui/popover.tsx'
import { Switch } from './ui/switch.tsx'
import { Waiting } from './ui/waiting.tsx'
import { Words } from './ui/words.tsx'
import { SaveCancel } from './ui/yes-no.tsx'

const EVERY: [string, string][] = [
  ['day', 'Every day'],
  ['weekday', 'Every weekday'],
  ['monday', 'Every Monday'],
  ['tuesday', 'Every Tuesday'],
  ['wednesday', 'Every Wednesday'],
  ['thursday', 'Every Thursday'],
  ['friday', 'Every Friday'],
  ['saturday', 'Every Saturday'],
  ['sunday', 'Every Sunday'],
  ['week', 'Every week'],
  ['month', 'Every month'],
  ['hour', 'Every hour'],
]

const money = (usd: number | null) => (usd === null ? '' : ` ($${usd.toFixed(2)})`)

function AutomationForm({
  agent,
  was,
  onDone,
  onCancel,
}: {
  agent: string
  was?: AgentAutomationView
  onDone: () => void
  onCancel: () => void
}) {
  const [name, setName] = useState(was?.name ?? '')
  const [what, setWhat] = useState(was?.what ?? '')
  const [every, setEvery] = useState(was?.every?.every ?? 'day')
  const [at, setAt] = useState(was?.every?.at ?? '08:00')
  const [next, setNext] = useState<string | null>(null)
  // a pattern or a change in a table is kept as it is here: the agent changes those in chat
  const fixed = !!was && !was.every
  useEffect(() => {
    if (fixed) return
    api
      .post<{ next: string | null }>('/api/automations/when', {
        when: every === 'hour' ? { every } : { every, at },
      })
      .then(
        (r) => setNext(r.next),
        () => setNext(null),
      )
  }, [every, at, fixed])
  const { busy, problem, act } = useAct(onDone)
  const save = () =>
    act(() => {
      const body = {
        name: name.trim(),
        what: what.trim(),
        ...(fixed ? {} : { when: every === 'hour' ? { every } : { every, at } }),
      }
      return was
        ? api.post(`/api/automations/${was.id}/change`, body)
        : api.post(`/api/agents/${agent}/automations`, body)
    })
  return (
    <Frame className="flex flex-col gap-2">
      <Field
        placeholder="What to call it"
        aria-label="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <textarea
        placeholder="What to do each time, written so it needs nothing else to go on"
        aria-label="What to do"
        value={what}
        onChange={(e) => setWhat(e.target.value)}
        className={cn(
          'min-h-20 rounded-md border border-line bg-surface px-2.5 py-1.5 text-ink text-md',
          FOCUS,
        )}
      />
      {fixed ? (
        <p className="flex items-center gap-1.5 text-ink-3 text-sm">
          Runs {was.when}
          <Info help="Ask the agent to change this." />
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Select value={every} aria-label="How often" onChange={(e) => setEvery(e.target.value)}>
            {EVERY.map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </Select>
          {every !== 'hour' && (
            <Field type="time" aria-label="At" value={at} onChange={(e) => setAt(e.target.value)} />
          )}
          {next && <span className="text-ink-3 text-sm">Next {dayWords(next)}</span>}
        </div>
      )}
      <div className="flex items-center gap-2">
        <SaveCancel
          busy={busy}
          ready={!!name.trim() && !!what.trim()}
          onSave={save}
          onCancel={onCancel}
        />
        <Refusal words={problem} />
      </div>
    </Frame>
  )
}

function Controls({ s, onChange }: { s: AgentAutomationView; onChange: () => void }) {
  const { busy, problem, act } = useAct(onChange)
  return (
    <>
      <Refusal words={problem} />
      {s.running && <Pill tone="accent">Running</Pill>}
      <Button
        size="sm"
        variant="ghost"
        disabled={busy || s.running}
        onClick={() => act(() => api.post(`/api/automations/${s.id}/run`))}
      >
        Run now
      </Button>
      <Switch
        checked={s.state === 'on'}
        disabled={busy}
        label={s.name}
        onChange={(on) =>
          act(() => api.post(`/api/automations/${s.id}`, { state: on ? 'on' : 'paused' }))
        }
      />
    </>
  )
}

function lineUnder(s: AgentAutomationView): string {
  const last = s.runs[0]
  return [
    s.for ? `For ${s.for}` : '',
    s.when,
    s.state === 'on' ? (s.next ? `next ${dayWords(s.next)}` : '') : 'paused',
    last ? `last: ${last.words}${money(last.usd)}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

export function AgentAutomations({
  agent,
  routines: automations,
  wokenBy = [],
  onChange,
  from = null,
}: {
  agent: string
  routines: AgentAutomationView[]
  wokenBy?: AgentDetail['wokenBy']
  onChange: () => void
  from?: string | null // a shipped agent's source: its automations change only with it
}) {
  const [adding, setAdding] = useState(false)
  return (
    <section className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <h2 className="font-medium font-serif text-ink text-xl">Automations</h2>
        {from ? (
          <span className="text-ink-3 text-sm">Change with {from}</span>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => setAdding(true)}>
            <Plus className="size-3.5" />
            Add
          </Button>
        )}
      </div>
      {adding && (
        <AutomationForm
          agent={agent}
          onCancel={() => setAdding(false)}
          onDone={() => {
            setAdding(false)
            onChange()
          }}
        />
      )}
      {automations.length > 0 && (
        <List>
          {automations.map((s) => (
            <Row
              key={s.id}
              lead={<CalendarClock className="size-4 text-ink-3" />}
              title={
                <a href={`#/automation/${s.id}`} className="hover:underline">
                  {s.name}
                </a>
              }
              sub={lineUnder(s)}
              actions={<Controls s={s} onChange={onChange} />}
            />
          ))}
        </List>
      )}
      {wokenBy.length > 0 && (
        <p className="text-ink-3 text-sm">
          Woken by{' '}
          {wokenBy.map((w, i) => (
            <span key={w.id}>
              {i > 0 && (i === wokenBy.length - 1 ? ' and ' : ', ')}
              <a href={`#/module/${w.module.id}/setup`} className="text-ink-2 hover:underline">
                {w.name}
              </a>{' '}
              in {w.module.name}
            </span>
          ))}
        </p>
      )}
    </section>
  )
}

export function AgentAutomationPage({
  id,
  version,
  onName,
}: {
  id: string
  version: number
  onName: (name: string) => void
}) {
  const [s, setS] = useState<AgentAutomationView | null | undefined>(undefined)
  // the core's refusal says it is not there; a core not answering is Failed, with Retry
  const { failed, ok, fail } = useFailed()
  const load = useCallback(() => {
    api.get<AgentAutomationView>(`/api/automations/${id}`).then(
      ok((d: AgentAutomationView) => {
        setS(d)
        onName(d.name)
      }),
      (e) => (isGone(e) ? setS(null) : fail(e)),
    )
  }, [id, onName, ok, fail])
  useEffect(() => {
    if (version >= 0) load()
  }, [load, version])
  const [changing, setChanging] = useState(false)
  const [asking, setAsking] = useState(false)
  const { busy, problem, act } = useAct()
  if (s === undefined)
    return failed ? <Failed className="p-6" words={failed} onRetry={load} /> : <Waiting />
  if (s === null)
    return (
      <Gone
        what="This automation"
        back={{ label: 'Automations', href: '#/settings/automations' }}
      />
    )
  return (
    <Record kind={`Automation of ${s.agent.name}`}>
      <h1 className="font-serif text-2xl text-ink">{s.name}</h1>
      <p className="flex items-center gap-1.5 text-ink-2 text-md">
        Runs {s.when}
        {s.next ? `, next ${dayWords(s.next)}` : ''}
        <Info
          help={
            s.hasCheck
              ? 'It checks first, and wakes the agent only when there is something.'
              : 'It wakes the agent every time.'
          }
        />
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Controls s={s} onChange={load} />
        <Button size="sm" variant="ghost" onClick={() => setChanging(true)}>
          Change
        </Button>
        <More label="More for this automation" shown>
          {(close) => (
            <DeleteItem
              onClick={() => {
                close()
                setAsking(true)
              }}
            />
          )}
        </More>
        <Refusal words={problem} />
      </div>
      {changing && (
        <AutomationForm
          agent={s.agent.id}
          was={s}
          onCancel={() => setChanging(false)}
          onDone={() => {
            setChanging(false)
            load()
          }}
        />
      )}
      <section className="flex flex-col gap-1.5">
        <h2 className="font-medium font-serif text-ink text-xl">What it does</h2>
        <div className="text-md">
          <Words text={s.what || 'Nothing written yet.'} />
        </div>
      </section>
      <section className="flex flex-col gap-1.5">
        <h2 className="font-medium font-serif text-ink text-xl">Runs</h2>
        {s.runs.length > 0 && (
          <List>
            {s.runs.map((r) => (
              <Row
                key={r.id}
                title={`${r.words}${money(r.usd)}`}
                sub={dayWords(r.at)}
                actions={
                  r.task ? (
                    <a
                      href={`#/tasks/${r.task}/work`}
                      className="text-ink-3 text-sm hover:text-ink"
                    >
                      See what it did
                    </a>
                  ) : undefined
                }
              />
            ))}
          </List>
        )}
      </section>
      {asking && (
        <Confirm
          open
          title={`Delete ${s.name}?`}
          yes="Delete"
          busy={busy}
          done={{ words: `${s.name} is deleted. What it reported stays.` }}
          onClose={() => setAsking(false)}
          onYes={() => {
            setAsking(false)
            return act(async () => {
              await api.post(`/api/automations/${s.id}/remove`)
              window.location.hash = `#/agent/${s.agent.id}`
            })
          }}
        >
          It stops running. What it already reported stays.
        </Confirm>
      )}
    </Record>
  )
}
