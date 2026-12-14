// What happens in a module, first on its Setup (ui-rules M11; Kenil, 14 Dec: eleven workflows in a row
// were too much to follow): a short story of steps, from what starts it to where it ends, each saying
// who does it and how many rows are there now, the person's own in amber. A step opens to what it
// does, what they can change it by, when it last ran and what stopped; the workflows themselves are
// one press away, under it.
import type { ModuleStory, ModuleView, StoryStep, StoryWork, WorkflowView } from '@alpha/core/api'
import { Play } from 'lucide-react'
import { useState } from 'react'
import { api } from './api.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Busy } from './ui/busy.tsx'
import { Button } from './ui/button.tsx'
import { cn } from './ui/cn.ts'
import { Failed, useLoad } from './ui/failed.tsx'
import { FoldMark } from './ui/fold.tsx'
import { Part } from './ui/part.tsx'
import { Switch } from './ui/switch.tsx'
import { atWords } from './WorkflowDid.tsx'
import { WorkflowsCard } from './Workflows.tsx'

export function StoryCard({ m, version }: { m: ModuleView; version: number }) {
  const [tick, setTick] = useState(0)
  const at = `${version}:${tick}`
  const { data, failed, retry } = useLoad<{ story: ModuleStory | null }>(
    `/api/modules/${m.id}/story`,
    at,
  )
  const { data: flows } = useLoad<WorkflowView[]>(`/api/modules/${m.id}/workflows`, at)
  const [whole, setWhole] = useState(false) // the workflows themselves
  const again = () => setTick((t) => t + 1)
  if (failed && !data) return <Failed words={failed} onRetry={retry} />
  if (!data || !flows) return null
  const { story } = data
  // nothing runs in it yet: the workflows' own card says so, with its Add
  if (!story) return <WorkflowsCard m={m} version={version} />
  const told = new Set(story.steps.flatMap((s) => s.does))
  return (
    <>
      <Part
        title={story.title}
        whole
        about={`What Alpha does in ${m.name} by itself, and where it needs you. Click a step to read more or change it.`}
        action={
          <>
            <RunNow flows={flows.filter((w) => story.starts.includes(w.id))} onChange={again} />
            <OnOrPaused m={m} flows={flows.filter((w) => told.has(w.id))} onChange={again} />
          </>
        }
      >
        <ol className="flex flex-col">
          {story.steps.map((s, i) => (
            <Step
              key={s.name}
              s={s}
              n={i + 1}
              last={i === story.steps.length - 1}
              flows={flows.filter((w) => s.does.includes(w.id))}
              onChange={again}
            />
          ))}
        </ol>
        <Button
          size="sm"
          variant="ghost"
          aria-expanded={whole}
          className="-ml-2 self-start"
          onClick={() => setWhole(!whole)}
        >
          <FoldMark open={whole} />
          {whole ? 'Hide details' : 'Show details'}
        </Button>
      </Part>
      {whole && <WorkflowsCard m={m} version={version} />}
    </>
  )
}

// It set going now, from its start; what follows goes on by itself, lit as it comes to it.
function RunNow({ flows, onChange }: { flows: WorkflowView[]; onChange: () => void }) {
  const { busy, problem, act } = useAct(onChange)
  const free = flows.filter((w) => !w.running)
  if (!flows.length) return null
  return (
    <>
      <Refusal words={problem} />
      <Button
        size="sm"
        busy={busy}
        disabled={busy || !free.length}
        data-tip={
          free.length ? `Runs ${free.map((w) => w.name).join(' and ')}` : 'It is running already'
        }
        onClick={() =>
          act(() => Promise.all(free.map((w) => api.post(`/api/automations/${w.id}/run`))))
        }
      >
        <Play className="size-3.5" />
        Run now
      </Button>
    </>
  )
}

// All of it on, or paused: one switch, its word beside it; paused in part, the steps say which.
function OnOrPaused({
  m,
  flows,
  onChange,
}: {
  m: ModuleView
  flows: WorkflowView[]
  onChange: () => void
}) {
  const { busy, problem, act } = useAct(onChange)
  if (!flows.length) return null
  const on = flows.filter((w) => w.state === 'on').length
  const flip = (to: boolean) =>
    // each of the story's own: a row's button is left as it is
    act(() =>
      Promise.all(
        flows.map((w) => api.post(`/api/automations/${w.id}`, { state: to ? 'on' : 'paused' })),
      ),
    )
  return (
    <>
      <Refusal words={problem} />
      <span className={cn('text-sm', on ? 'text-ink-2' : 'text-warn')}>
        {on === flows.length ? 'On' : on ? 'Paused in part' : 'Paused'}
      </span>
      <Switch
        checked={on === flows.length}
        disabled={busy}
        label={`${m.name} works by itself`}
        onChange={flip}
      />
    </>
  )
}

function Step({
  s,
  n,
  last,
  flows,
  onChange,
}: {
  s: StoryStep
  n: number
  last: boolean
  flows: WorkflowView[]
  onChange: () => void
}) {
  const [open, setOpen] = useState(false)
  const waits = s.you && !!s.now?.n
  const who = [s.you ? 'You' : 'Alpha', s.when].filter(Boolean).join(', ')
  return (
    <li className="flex gap-3" aria-current={s.work ? 'step' : undefined}>
      <span className="flex flex-col items-center">
        <span
          className={cn(
            'grid size-6 shrink-0 place-items-center rounded-full border text-sm tabular-nums',
            s.work
              ? 'face-pulse border-accent bg-accent text-accent-ink'
              : s.you
                ? 'border-warn text-warn'
                : 'border-line text-ink-2',
          )}
        >
          {n}
        </span>
        {!last && <span aria-hidden className="w-px flex-1 bg-line" />}
      </span>
      <div className={cn('min-w-0 flex-1', !last && 'pb-4')}>
        <div
          className={cn(
            'flex items-baseline gap-3',
            s.work && '-mx-2.5 -mt-1.5 rounded-lg bg-accent-soft px-2.5 py-1.5',
          )}
        >
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="min-w-0 flex-1 text-left"
          >
            <span className={cn('block text-base text-ink', s.work && 'font-medium')}>
              {s.name}
            </span>
            {s.work ? (
              <Busy className="block text-sm">{workWords(s.work)}</Busy>
            ) : (
              <span className={cn('block text-sm', s.you ? 'text-warn' : 'text-ink-3')}>{who}</span>
            )}
          </button>
          {s.work?.task ? (
            <a
              href={`#/tasks/${s.work.task}/work`}
              className="shrink-0 text-accent text-sm hover:underline"
            >
              See it work
            </a>
          ) : s.now ? (
            s.now.href ? (
              <a
                href={s.now.href}
                className={cn(
                  'shrink-0 text-sm hover:underline',
                  waits ? 'text-warn' : 'text-ink-2',
                )}
              >
                {s.now.words}
              </a>
            ) : (
              <span className="shrink-0 text-ink-3 text-sm">
                {s.now.n ? s.now.words : 'None now'}
              </span>
            )
          ) : null}
        </div>
        <Stopped flows={flows} onChange={onChange} />
        {open && <Opened s={s} flows={flows} />}
      </div>
    </li>
  )
}

// What it is doing, as an agent's chat says it: the rows it is on, how far through its list it is, and
// how many wait their turn.
export function workWords(w: StoryWork): string {
  const [first, ...more] = w.rows
  const on = first
    ? `Working on ${first}${more.length ? ` and ${more.length} more` : ''}`
    : w.done
      ? `At work, ${w.done.done} of ${w.done.of} done`
      : 'At work'
  return `${on}${w.next ? `, then ${w.next} more` : ''}`
}

// What of a step needs the person, whether or not it is open: one paused while the rest are on, one
// that lacks something, one whose last run stopped. Nothing while all is well.
function Stopped({ flows, onChange }: { flows: WorkflowView[]; onChange: () => void }) {
  const { busy, problem, act } = useAct(onChange)
  const some = flows.some((w) => w.state === 'on')
  return (
    <div className="mt-1 flex flex-col gap-1 text-sm text-warn empty:hidden">
      {flows.flatMap((w) => {
        if (w.state === 'paused')
          return some
            ? [
                <span key={w.id} className="flex items-center gap-2">
                  {`“${w.name}” is paused`}
                  <Button
                    size="sm"
                    busy={busy}
                    disabled={busy}
                    onClick={() => act(() => api.post(`/api/automations/${w.id}`, { state: 'on' }))}
                  >
                    Turn on
                  </Button>
                </span>,
              ]
            : []
        if (w.needs) return [<span key={w.id}>{`Needs ${w.needs}`}</span>]
        const state = w.shown?.state
        return state === 'failed' || state === 'stopped'
          ? [
              <a key={w.id} href={`#/automation/${w.id}`} className="hover:underline">
                {`${w.name} ${state} ${atWords(w.shown?.at ?? '')}`}
              </a>,
            ]
          : []
      })}
      <Refusal words={problem} />
    </div>
  )
}

function Opened({ s, flows }: { s: StoryStep; flows: WorkflowView[] }) {
  const ran = flows
    .flatMap((w) => (w.shown ? [w.shown.at] : []))
    .sort()
    .at(-1)
  const [first] = flows
  return (
    <div className="mt-2 flex flex-col gap-1.5 rounded-lg bg-canvas px-3 py-2.5 text-md">
      {s.says && <p className="text-ink">{s.says}</p>}
      {s.change.length > 0 && (
        <p className="text-ink-3">
          {'You can change: '}
          {s.change.map((t, i) => (
            <span key={t.id}>
              {i > 0 && ', '}
              <a href={`#/table/${t.id}`} className="text-accent hover:underline">
                {t.name}
              </a>
            </span>
          ))}
        </p>
      )}
      {ran && <p className="text-ink-3">{`Last time: ${atWords(ran)}`}</p>}
      {first?.module && (
        <a
          href={`#/new/change/${first.module.id}?workflow=${first.id}`}
          className="self-start text-accent hover:underline"
        >
          Change how this works
        </a>
      )}
    </div>
  )
}
