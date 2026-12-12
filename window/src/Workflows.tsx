// A module's Workflows card, first on its Setup (the workflows design; Kenil, 8 Dec: shorter cards,
// what a workflow does and its steps, no runs by default; ui-rules M6): each workflow three short
// lines. A head line: its name opening its own page, how it starts in light words (changed in
// place), Paused or what it needs only while true, Run now, its switch and ⋮. Its sentence. Its
// steps as chips in order, each saying what it changes, a click opening its panel beside the page
// (StepPanel.tsx). A line of its runs only while one needs the person, or is at work. Its last and
// next run are on its own page (Items.tsx), its earlier runs in Logs; Settings › Workflows lists
// every one (AllWorkflows.tsx).
import type { ModuleView, WorkflowView } from '@alpha/core/api'
import { History, Pencil, Play, Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api } from './api.ts'
import { openLink } from './opened.ts'
import { dateWords, dayWords, tookWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Busy } from './ui/busy.tsx'
import { Button } from './ui/button.tsx'
import { cn } from './ui/cn.ts'
import { Failed, useFailed } from './ui/failed.tsx'
import { List } from './ui/list.tsx'
import { More, ON_HOVER } from './ui/more.tsx'
import { NewLine } from './ui/new-line.tsx'
import { notify } from './ui/notice.tsx'
import { Part } from './ui/part.tsx'
import { Pill } from './ui/pill.tsx'
import { MenuItem } from './ui/popover.tsx'
import { Empty } from './ui/section.tsx'
import { type Start, StartField, startOf } from './ui/start-field.tsx'
import { StepChip, StepChips } from './ui/step-chips.tsx'
import { Switch } from './ui/switch.tsx'
import { SaveCancel } from './ui/yes-no.tsx'
import { atWords, changeWords, OneLine, stepHref } from './WorkflowDid.tsx'

export function WorkflowsCard({ m, version }: { m: ModuleView; version: number }) {
  const [flows, setFlows] = useState<WorkflowView[] | null>(null)
  const { failed, ok, fail } = useFailed()
  const load = useCallback(() => {
    api.get<WorkflowView[]>(`/api/modules/${m.id}/workflows`).then(ok(setFlows), fail)
  }, [m.id, ok, fail])
  useEffect(() => {
    if (version >= 0) load()
  }, [load, version])
  const [adding, setAdding] = useState(false)
  // its words go to Alpha, where workflows are made, saying they are this module's
  const keep = async (words: string) => {
    await api.post('/api/say', { words, about: { kind: 'workflow', module: m.id } })
    notify({ words: 'Sent to Alpha: the workflow shows here once it is built.' })
  }
  return (
    <Part
      title="Workflows"
      about={`What runs in ${m.name} on its own: each a start, then its steps in order.`}
      action={
        <>
          {flows && flows.length > 1 && <AllOnOrPaused m={m} flows={flows} onChange={load} />}
          <Button size="sm" onClick={() => setAdding(true)}>
            <Plus className="size-3.5" />
            Add
          </Button>
        </>
      }
    >
      {failed && !flows && <Failed words={failed} onRetry={load} />}
      {flows && !flows.length && !adding && <Empty>Nothing runs in {m.name} on its own yet.</Empty>}
      {flows && (flows.length > 0 || adding) && (
        <List>
          {flows.map((w) => (
            <Workflow key={w.id} w={w} onChange={load} />
          ))}
          {adding && (
            <NewLine
              label="What it does, and when"
              onKeep={keep}
              onClose={() => setAdding(false)}
            />
          )}
        </List>
      )}
    </Part>
  )
}

// One workflow on the card: its head line, its sentence, what needs the person (only while
// something does) and its steps as chips. Run now and ⋮ show under the pointer or the keyboard's
// focus, the switch always.
export function Workflow({ w, onChange }: { w: WorkflowView; onChange: () => void }) {
  return (
    <section
      aria-label={w.name}
      className="group/row flex flex-col gap-1 border-hair border-t px-4 py-3 first:border-t-0"
    >
      <div className="flex min-w-0 items-center gap-2">
        <a
          href={`#/automation/${w.id}`}
          className="shrink-0 font-medium text-base text-ink hover:underline"
        >
          {w.name}
        </a>
        <span className="min-w-0 text-ink-3 text-sm">
          <ChangeStart w={w} onChange={onChange}>{`starts ${w.when}`}</ChangeStart>
        </span>
        <States w={w} />
        <Controls w={w} onChange={onChange} reveal />
      </div>
      {w.description && <p className="text-ink-2 text-md">{w.description}</p>}
      <Trouble w={w} />
      <Steps w={w} className="mt-1.5" />
    </section>
  )
}

// Its steps as chips in order: each its name and what it changes, a click opening its panel. A
// lone step bearing the workflow's name has no name of its own, and no chip while it has nothing
// to say.
export function Steps({ w, className }: { w: WorkflowView; className?: string }) {
  const lone = w.steps.length === 1
  const chips = w.steps.flatMap((s, i) => {
    const words = changeWords(w, s)
    const named = !lone || s.name !== w.name
    if (!named && !words) return []
    return [
      <StepChip
        key={s.name}
        name={named ? s.name : undefined}
        words={words}
        href={stepHref(w.id, i)}
      />,
    ]
  })
  if (!chips.length) return null
  return (
    <div className={className}>
      <StepChips>{chips}</StepChips>
    </div>
  )
}

// What needs the person, one line on the card and nothing while nothing does (Kenil, 8 Dec):
// where its last run stopped (amber) or failed (red), opening that step's panel, where it runs
// again; what it waits on, opening that card (rules W6); that it waits for its module to be
// rebuilt (rules W13). A run at work says since when, in light words, so a press of Run now is
// seen to take.
export function Trouble({ w }: { w: WorkflowView }) {
  const r = w.shown
  if (w.before) return <Rebuild w={w} className="self-start text-sm" />
  if (w.waits) return <Waits w={w} className="self-start text-sm" />
  if (r?.state === 'running')
    return <Busy className="text-ink-3 text-sm">{`Running since ${dateWords(r.at, 'clock')}`}</Busy>
  if (r?.state !== 'failed' && r?.state !== 'stopped') return null
  const i = w.steps.findIndex((s) => s.last?.state === r.state)
  const where = w.steps.length > 1 && i >= 0 ? ` at ${w.steps[i]?.name}` : ''
  return (
    <a
      href={stepHref(w.id, Math.max(i, 0))}
      className={cn(
        'self-start text-sm hover:underline',
        r.state === 'failed' ? 'text-bad' : 'text-warn',
      )}
    >
      {`Last run ${r.state}${where}, ${atWords(r.at)}`}
    </a>
  )
}

// a workflow kept in the shape modules had before workflows (rules W13)
// : opening the change that rebuilds it
function Rebuild({ w, className }: { w: WorkflowView; className?: string }) {
  const words = `Runs again once ${w.module?.name ?? 'its module'} is rebuilt`
  if (!w.module) return <span className={cn('text-warn', className)}>{words}</span>
  return (
    <a
      href={`#/new/change/${w.module.id}?tidy`}
      className={cn('text-warn hover:underline', className)}
    >
      {words}
    </a>
  )
}

// what it waits on in amber, opening that card (rules W6)
function Waits({ w, className }: { w: WorkflowView; className?: string }) {
  if (!w.waits) return null
  return (
    <a href={`#/card/${w.waits.card}`} className={cn('text-warn hover:underline', className)}>
      {w.waits.on === 'answer' ? 'Waits for your answer' : 'Waits for your yes'}
    </a>
  )
}

// Paused only while it is, and what it needs that is not there.
export function States({ w }: { w: WorkflowView }) {
  return (
    <>
      {w.state === 'paused' && <Pill>Paused</Pill>}
      {w.needs && <Pill tone="warn">Needs {w.needs}</Pill>}
    </>
  )
}

// Run now, its switch, and ⋮ with Change this workflow and its runs in Logs (on its own page a link
// under its steps opens them); in a row (`reveal`), Run now and ⋮ show under the pointer or the
// keyboard's focus, the switch always.
export function Controls({
  w,
  onChange,
  reveal = false,
  logs = true,
}: {
  w: WorkflowView
  onChange: () => void
  reveal?: boolean
  logs?: boolean // its runs in Logs, in ⋮ where nothing else on the page opens them
}) {
  const { busy, problem, act } = useAct(onChange)
  return (
    <div className="ml-auto flex shrink-0 items-center gap-2">
      <Refusal words={problem} />
      <span className={cn(reveal && !busy && ON_HOVER)}>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy || w.running}
          onClick={() => act(() => api.post(`/api/automations/${w.id}/run`))}
        >
          <Play className="size-3.5" />
          Run now
        </Button>
      </span>
      <Switch
        checked={w.state === 'on'}
        disabled={busy}
        label={w.name}
        onChange={(on) =>
          act(() => api.post(`/api/automations/${w.id}`, { state: on ? 'on' : 'paused' }))
        }
      />
      <WorkflowMenu w={w} shown={!reveal} logs={logs} />
    </div>
  )
}

// A workflow's ⋮: Run now where no button of its own says it (`run`), Change this workflow, and its
// runs in Logs.
export function WorkflowMenu({
  w,
  shown,
  logs = true,
  run,
}: {
  w: WorkflowView
  shown: boolean
  logs?: boolean
  run?: (() => void) | undefined
}) {
  return (
    <More label={`More for ${w.name}`} shown={shown}>
      {(close) => (
        <>
          {run && (
            <MenuItem
              disabled={w.running}
              onClick={() => {
                close()
                run()
              }}
            >
              <Play className="size-3.5" />
              Run now
            </MenuItem>
          )}
          {w.module && (
            <MenuItem
              onClick={() => {
                close()
                openLink(`#/new/change/${w.module?.id}?workflow=${w.id}`)
              }}
            >
              <Pencil className="size-3.5" />
              Change this workflow
            </MenuItem>
          )}
          {logs && (
            <MenuItem
              onClick={() => {
                close()
                openLink(`#/settings/logs?workflow=${w.id}`)
              }}
            >
              <History className="size-3.5" />
              Its runs in Logs
            </MenuItem>
          )}
        </>
      )}
    </More>
  )
}

// Its last run and its next, in one light line on its own page (Kenil, 8 Dec): how it starts,
// changed there (`start`); when it last ran and how long it took, where it stopped or failed, or
// since when a run is at work (how far it has got is on its step's panel); then its next run, or in
// its place what it waits on, opening that card (rules W6), or that it waits for its module to be
// rebuilt (rules W13).
export function RunLine({
  w,
  onChange,
  start = false,
}: {
  w: WorkflowView
  onChange: () => void
  start?: boolean
}) {
  const r = w.shown
  const ran = !r ? (
    'Not run yet'
  ) : r.state === 'running' ? (
    // how far it has got is on the step at work's panel, said there once
    <Busy>{`Running since ${dateWords(r.at, 'clock')}`}</Busy>
  ) : (
    <>
      {`Last run ${atWords(r.at)}${r.ended ? `, took ${tookWords(Date.parse(r.ended) - Date.parse(r.at))}` : ''}`}
      <Ended w={w} />
    </>
  )
  const next =
    w.state === 'on' && w.next
      ? Date.parse(w.next) > Date.now() + 60_000
        ? `Next run ${dayWords(w.next)}`
        : 'Next run within a minute'
      : null
  return (
    <OneLine
      className="text-ink-3 text-sm"
      parts={[
        start && (
          <ChangeStart key="start" w={w} onChange={onChange}>{`Starts ${w.when}`}</ChangeStart>
        ),
        <span key="ran">{ran}</span>,
        w.before ? <Rebuild key="before" w={w} /> : w.waits ? <Waits key="waits" w={w} /> : next,
      ]}
    />
  )
}

// How its last run ended, where that needs saying: where it stopped in amber (waiting on the
// person's Run again), where it failed in red.
export function Ended({ w }: { w: WorkflowView }) {
  const state = w.shown?.state
  if (state !== 'failed' && state !== 'stopped') return null
  const where = w.steps.length > 1 ? w.steps.find((s) => s.last?.state === state)?.name : undefined
  const words = `, ${state}${where ? ` at ${where}` : ''}`
  return <span className={state === 'failed' ? 'text-bad' : 'text-warn'}>{words}</span>
}

// Words about when it starts; on the clock, a double-click (or Enter, F2) changes the start where
// they show, with ✓ and ✕.
function ChangeStart({
  w,
  onChange,
  children,
}: {
  w: WorkflowView
  onChange: () => void
  children: string
}) {
  const [start, setStart] = useState<Start | null>(null)
  const { busy, problem, act } = useAct(() => {
    setStart(null)
    onChange()
  })
  const save = (s: Start) =>
    act(() => api.post(`/api/automations/${w.id}/change`, { when: startOf(s) }))
  if (start)
    return (
      <span className="inline-flex items-center gap-2">
        <StartField
          value={start}
          onChange={setStart}
          autoFocus
          onKeyDown={(e) => {
            if (e.key === 'Escape') setStart(null)
            if (e.key === 'Enter') void save(start)
          }}
          after={
            <SaveCancel
              busy={busy}
              onSave={() => void save(start)}
              onCancel={() => setStart(null)}
            />
          }
        />
        <Refusal words={problem} />
      </span>
    )
  if (!w.every) return <>{children}</>
  const edit = () => setStart({ every: w.every?.every ?? 'day', at: w.every?.at ?? '07:00' })
  return (
    <button
      type="button"
      className="rounded-sm text-left"
      data-tip="Double-click to change when it starts"
      onDoubleClick={edit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === 'F2') edit()
      }}
    >
      {children}
    </button>
  )
}

// Every workflow of a module on at once, or all paused once they are all on.
function AllOnOrPaused({
  m,
  flows,
  onChange,
}: {
  m: ModuleView
  flows: WorkflowView[]
  onChange: () => void
}) {
  const { busy, problem, act } = useAct(onChange)
  const allOn = flows.every((w) => w.state === 'on')
  return (
    <>
      <Refusal words={problem} />
      <Button
        size="sm"
        disabled={busy}
        onClick={() =>
          act(() =>
            api.post(`/api/modules/${m.id}/automations`, { state: allOn ? 'paused' : 'on' }),
          )
        }
      >
        {allOn ? 'Pause all' : 'Turn on all'}
      </Button>
    </>
  )
}
