// A module's Workflows card, first on its Setup (the 5 Dec proposal's calls 3 and 4; ui-rules M6):
// each workflow summary first, a row each: its name, Paused only while it is, Run now, its switch
// and ⋮; its sentence; its start, its last run and its next in one line, with how far a run at
// work has got; its steps as chips, each saying what acts in it and opening its panel beside the
// page (StepPanel.tsx). A click on a workflow opens its steps in order, numbered, each with one
// line of what it did last run, every count opening its rows. Its earlier runs live in Logs.
import type { ModuleView, WorkflowView } from '@alpha/core/api'
import { ChevronRight, Play, Plus } from 'lucide-react'
import { type MouseEvent, useCallback, useEffect, useState } from 'react'
import { api } from './api.ts'
import { openLink } from './opened.ts'
import { dateWords, dayWords, tookWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Busy } from './ui/busy.tsx'
import { Button, IconButton } from './ui/button.tsx'
import { Chip } from './ui/chip.tsx'
import { Failed, useFailed } from './ui/failed.tsx'
import { FoldMark } from './ui/fold.tsx'
import { List, Row } from './ui/list.tsx'
import { More } from './ui/more.tsx'
import { NewLine } from './ui/new-line.tsx'
import { notify } from './ui/notice.tsx'
import { Part, useShowWhole } from './ui/part.tsx'
import { Pill } from './ui/pill.tsx'
import { MenuItem } from './ui/popover.tsx'
import { Empty } from './ui/section.tsx'
import { type Start, StartField, startOf } from './ui/start-field.tsx'
import { Switch } from './ui/switch.tsx'
import { SaveCancel } from './ui/yes-no.tsx'
import { atWords, didOf, leadsOn, OneLine, rowsOf, stepHref } from './WorkflowDid.tsx'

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

// One workflow: its summary, and its steps under it once opened. A click anywhere on the summary
// but its controls opens or closes them; its name is the button that does it from the keys.
export function Workflow({ w, onChange }: { w: WorkflowView; onChange: () => void }) {
  const [open, setOpen] = useState(false)
  // opened, its card shows whole, so its steps are never cut
  const showWhole = useShowWhole()
  const flip = () => {
    if (!open) showWhole()
    setOpen(!open)
  }
  const toggle = (e: MouseEvent) => {
    if ((e.target as Element).closest('a, button, input, select, [role="switch"]')) return
    flip()
  }
  return (
    <section aria-label={w.name} className="border-hair border-t first:border-t-0">
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: its name is the button that opens it from the keys */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: as above */}
      <div onClick={toggle} className="flex cursor-default flex-col gap-1.5 px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-expanded={open}
            onClick={flip}
            className="flex min-w-0 items-center gap-1.5 text-left"
          >
            <FoldMark open={open} className="text-ink-3" />
            <span className="truncate font-medium text-base text-ink">{w.name}</span>
          </button>
          {w.state === 'paused' && <Pill>Paused</Pill>}
          <Controls w={w} onChange={onChange} />
        </div>
        <div className="flex flex-col gap-1 pl-5">
          {w.description && <p className="text-ink-2 text-md">{w.description}</p>}
          <RunLine w={w} onChange={onChange} />
          <div className="mt-1 flex flex-wrap gap-1.5">
            {w.steps.map((s, i) => (
              <a key={s.name} href={stepHref(w.id, i)} className="min-w-0 rounded-md">
                <Chip
                  failed={s.last?.state === 'failed'}
                  busy={s.last?.state === 'running'}
                  className="hover:bg-hover"
                >
                  <span className="text-ink-3 tabular-nums">{i + 1}</span> {s.name}
                </Chip>
              </a>
            ))}
          </div>
        </div>
      </div>
      {open && <Steps w={w} />}
    </section>
  )
}

// Run now, its switch, and ⋮ with Change this workflow and its runs in Logs.
function Controls({ w, onChange }: { w: WorkflowView; onChange: () => void }) {
  const { busy, problem, act } = useAct(onChange)
  return (
    <div className="ml-auto flex shrink-0 items-center gap-2">
      <Refusal words={problem} />
      <Button
        size="sm"
        variant="ghost"
        disabled={busy || w.running}
        onClick={() => act(() => api.post(`/api/automations/${w.id}/run`))}
      >
        <Play className="size-3.5" />
        Run now
      </Button>
      <Switch
        checked={w.state === 'on'}
        disabled={busy}
        label={w.name}
        onChange={(on) =>
          act(() => api.post(`/api/automations/${w.id}`, { state: on ? 'on' : 'paused' }))
        }
      />
      <More label={`More for ${w.name}`} shown>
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
            <MenuItem
              onClick={() => {
                close()
                openLink(`#/settings/logs?workflow=${w.id}`)
              }}
            >
              Its runs in Logs
            </MenuItem>
          </>
        )}
      </More>
    </div>
  )
}

// Its start, its last run and its next, in one line: a start on the clock changes in place (a
// double-click, ✓ and ✕, the workflow's file the firm's own after); one whose rows come from
// another workflow names it. A run at work says which step it is on and how far it has got.
function RunLine({ w, onChange }: { w: WorkflowView; onChange: () => void }) {
  const r = w.shown
  const at = w.steps.find((s) => s.last?.state === 'running')
  const live = at?.last?.live
  const noun = (at?.reads ?? at?.works)?.name ?? 'rows'
  const ran = !r ? (
    'Not run yet'
  ) : r.state === 'running' ? (
    <Busy>
      {`Running since ${dateWords(r.at, 'clock')}${at ? `: ${at.name}` : ''}${
        live ? `, ${live.done} of ${rowsOf(live.of, noun)}` : ''
      }`}
    </Busy>
  ) : (
    <>
      {`Last run ${atWords(r.at)}${r.ended ? `, took ${tookWords(Date.parse(r.ended) - Date.parse(r.at))}` : ''}`}
      {r.state === 'failed' && <span className="text-bad">, failed</span>}
      {r.state === 'stopped' && ', stopped'}
    </>
  )
  return (
    <OneLine
      className="text-ink-3 text-sm"
      parts={[
        <StartWords key="start" w={w} onChange={onChange} />,
        <span key="ran">{ran}</span>,
        ...(w.state === 'on' && w.next ? [`Next run ${dayWords(w.next)}`] : []),
      ]}
    />
  )
}

// What starts it, in words; a start on the clock changes where it shows, with ✓ and ✕. Where its
// rows come from another workflow, that one too.
function StartWords({ w, onChange }: { w: WorkflowView; onChange: () => void }) {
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
  const from = w.comesFrom
  const edit = () => setStart({ every: w.every?.every ?? 'day', at: w.every?.at ?? '07:00' })
  const words = `Starts ${w.when}`
  return (
    <span>
      {w.every ? (
        <button
          type="button"
          className="rounded-sm text-left"
          data-tip="Double-click to change when it starts"
          onDoubleClick={edit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'F2') edit()
          }}
        >
          {words}
        </button>
      ) : (
        words
      )}
      {from.length > 0 && (
        <>
          {', from '}
          {from.map((f, i) => (
            <span key={`${f.workflow.id}/${f.step}/${f.outcome}`}>
              {i > 0 && ' or '}
              <a href={`#/automation/${f.workflow.id}`} className="text-accent hover:underline">
                {f.workflow.name}
              </a>
            </span>
          ))}
          {', or by you'}
        </>
      )}
    </span>
  )
}

// Its steps in order, numbered, each with what acts in it and one line of what it did in its last
// run, and › opening its panel beside the page.
export function Steps({ w }: { w: WorkflowView }) {
  return (
    <div className="border-hair border-t bg-canvas">
      {w.steps.map((s, i) => (
        <Row
          key={s.name}
          lead={<span className="w-4 shrink-0 text-right text-ink-3 tabular-nums">{i + 1}</span>}
          className="pl-5"
          title={
            <a href={stepHref(w.id, i)} className="hover:underline">
              {s.name}
            </a>
          }
          sub={<OneLine parts={[...didOf(w, s), ...leadsOn(w, s)]} className="text-md" />}
          actions={
            <IconButton label={`Open ${s.name}`} onClick={() => openLink(stepHref(w.id, i))}>
              <ChevronRight className="size-4" />
            </IconButton>
          }
        />
      ))}
    </div>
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
