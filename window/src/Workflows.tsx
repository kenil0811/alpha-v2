// A module's Workflows card, first on its Setup (the workflows design; Kenil, 8 Dec: back to the
// design; ui-rules M6): each workflow a head line, its name opening its own page, how it starts in
// light words (changed in place), Paused or what it needs only while true, Run now, its switch and
// ⋮; one line of its last run and its next, or what it waits on; then its steps as tiles in order,
// each saying what it uses and what it did last run, a click opening its panel beside the page
// (StepPanel.tsx). Its sentence is on its own page (Items.tsx), its earlier runs in Logs.
// Settings › Workflows lists every one (AllWorkflows.tsx).
import type { ModuleView, WorkflowView } from '@alpha/core/api'
import { Play, Plus } from 'lucide-react'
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
import { Switch } from './ui/switch.tsx'
import { StepTile, Tiles } from './ui/tiles.tsx'
import { SaveCancel } from './ui/yes-no.tsx'
import { atWords, DidLines, didOf, OneLine, stepHref, usesOf } from './WorkflowDid.tsx'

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
    await api.post('/api/say', { words, about: { kind: 'automation', module: m.id } })
    notify({ words: 'Sent to Alpha: the workflow shows here once it is made.' })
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

// One workflow on the card: its head line, its run line and its steps as tiles. Run now and ⋮ show
// under the pointer or the keyboard's focus, the switch always.
export function Workflow({ w, onChange }: { w: WorkflowView; onChange: () => void }) {
  return (
    <section
      aria-label={w.name}
      className="group/row flex flex-col gap-1.5 border-hair border-t px-4 py-3 first:border-t-0"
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
      <RunLine w={w} onChange={onChange} />
      <StepTiles w={w} />
    </section>
  )
}

// Its steps as tiles in order (the design's tiles): each its number and name, what it uses, and
// what it did in the run shown; one the run never came to is quiet. A lone step bearing the
// workflow's name has no name of its own, and no tile while it has nothing to say.
export function StepTiles({ w }: { w: WorkflowView }) {
  const lone = w.steps.length === 1
  const tiles = w.steps.map((s, i) => {
    const did = didOf(w, s)
    const uses = usesOf(w, s)
    const named = !lone || s.name !== w.name
    if (!named && !did && !uses) return null
    return (
      <StepTile
        key={s.name}
        name={!named ? undefined : lone ? s.name : `${i + 1} ${s.name}`}
        uses={uses}
        href={stepHref(w.id, i)}
        quiet={!did}
      >
        {did && <DidLines did={did} />}
      </StepTile>
    )
  })
  if (!tiles.some(Boolean)) return null
  return <Tiles>{tiles}</Tiles>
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
// under its tiles opens them); in a row (`reveal`), Run now and ⋮ show under the pointer or the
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
      <More label={`More for ${w.name}`} shown={!reveal}>
        {(close) => (
          <>
            {w.module && (
              <MenuItem
                onClick={() => {
                  close()
                  openLink(`#/new/change/${w.module?.id}?workflow=${w.id}`)
                }}
              >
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
                Its runs in Logs
              </MenuItem>
            )}
          </>
        )}
      </More>
    </div>
  )
}

// Its last run and its next, in one line (Kenil, 8 Dec: what the design said, said once): when
// it last ran and how long it took, where it stopped or failed, or since when a run is at work (how
// far it has got is on its step's tile); then its next run, or what it waits on in its place (rules
// W6), opening that card. On its own page the line starts with how it starts (`start`), changed
// there.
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
    // how far it has got is on the step at work's tile, said there once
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
        w.waits ? (
          <a key="waits" href={`#/card/${w.waits.card}`} className="text-warn hover:underline">
            {w.waits.on === 'answer' ? 'Waits for your answer' : 'Waits for your yes'}
          </a>
        ) : (
          next
        ),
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
