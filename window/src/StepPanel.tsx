// A workflow's step beside the page (the workflows design's step panel; Kenil, 8 Dec: back to the
// design; ui-rules M7), opened from its chip: everything the step goes by, in the person's words,
// as one column with a hairline between its parts and no card inside (the panel is the card), each
// part only where the step has something in it, always in this order. Which step of which
// workflow, opening the workflow; what it does (its own sentences); the rows it reads, each with
// its switch and, where it could not be read last run, why; the agent it hands its work to; its
// rules, each outcome with what it does and the lines under it, changed in place as on Setup; the
// table and fields it writes; its last run, said once, with Run again from this step where the run
// stopped there; and Ask Alpha to change this step.
import type {
  AgentView,
  RunRowsView,
  StepView,
  TableView as TableData,
  TextTableView,
  WorkflowView,
} from '@alpha/core/api'
import { useCallback, useEffect, useState } from 'react'
import { useAgents } from './Agents.tsx'
import { api } from './api.ts'
import { HeadingLines, useTexts } from './RulesText.tsx'
import { titleOf } from './table/values.ts'
import { dateWords, tookWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { Confirm } from './ui/dialog.tsx'
import { Failed, useFailed } from './ui/failed.tsx'
import { Select } from './ui/field.tsx'
import { Group, Item } from './ui/group.tsx'
import { notify } from './ui/notice.tsx'
import { Pane, PaneSection } from './ui/part.tsx'
import { Switch } from './ui/switch.tsx'
import { atWords, DidLines, didOf, leadsOn, OneLine, rowsOf } from './WorkflowDid.tsx'

export function StepBeside({
  id,
  version,
  onName,
}: {
  id: string // <workflow>:<its place, from 1>
  version: number
  onName: (name: string) => void
}) {
  const [workflow, at = '1'] = id.split(':')
  const [w, setW] = useState<WorkflowView | null>(null)
  const { failed, ok, fail } = useFailed()
  const load = useCallback(() => {
    api.get<WorkflowView>(`/api/workflows/${workflow}`).then(ok(setW), fail)
  }, [workflow, ok, fail])
  useEffect(() => {
    if (version >= 0) load()
  }, [load, version])
  const index = Number(at) - 1
  const s = w?.steps[index]
  const many = (w?.steps.length ?? 0) > 1
  useEffect(() => {
    if (s) onName(many ? `${index + 1} ${s.name}` : s.name)
  }, [s, onName, many, index])
  const { tables, load: reload } = useTexts(s?.lines ? (w?.module?.id ?? null) : null, version)
  if (failed && !w) return <Failed className="p-4" words={failed} onRetry={load} />
  if (!w) return null
  if (!s) return <p className="p-4 text-ink-3">That step is not in {w.name} any more.</p>
  const changed = () => {
    load()
    reload()
  }
  return (
    <StepPage
      w={w}
      index={index}
      lines={tables.find((t) => t.id === s.lines?.id)}
      version={version}
      onChange={changed}
    />
  )
}

// The step's parts, drawn from its workflow's view and its lines alone.
export function StepPage({
  w,
  index,
  lines,
  version,
  onChange,
}: {
  w: WorkflowView
  index: number
  lines: TextTableView | undefined
  version: number
  onChange: () => void
}) {
  const s = w.steps[index] as StepView
  const workflow = (
    <a href={`#/automation/${w.id}`} className="text-accent hover:underline">
      {w.name}
    </a>
  )
  return (
    <Pane
      lead={
        w.steps.length > 1 ? (
          <>
            {`Step ${index + 1} of `}
            {workflow}
          </>
        ) : (
          <>In {workflow}</>
        )
      }
    >
      {s.does.length > 0 && (
        <PaneSection title="What it does">
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-md text-ink marker:text-ink-3">
            {s.does.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ol>
        </PaneSection>
      )}
      {s.reads && <ReadsFrom s={s} version={version} />}
      {s.kind === 'wakes' && w.agent && <DoneBy w={w} onChange={onChange} />}
      {s.asks && s.asks.waiting.length > 0 && (
        <PaneSection title="Needs you">
          <ul className="flex flex-col gap-1 text-md">
            {s.asks.waiting.map((c) => (
              <li key={c.card}>
                <a href={`#/card/${c.card}`} className="text-accent hover:underline">
                  {c.name}
                </a>
              </li>
            ))}
          </ul>
        </PaneSection>
      )}
      {s.lines && <Rules w={w} s={s} lines={lines} onChange={onChange} />}
      <Writes s={s} />
      <LastRun w={w} s={s} onChange={onChange} />
      {w.module && (
        <PaneSection>
          <a
            href={`#/new/change/${w.module.id}?workflow=${w.id}&step=${encodeURIComponent(s.name)}`}
            className="self-start text-accent text-md hover:underline"
          >
            Ask Alpha to change this step
          </a>
        </PaneSection>
      )}
    </Pane>
  )
}

// The rows a step reads one by one (its sources), each with its switch: switched off, the workflow
// passes it by. One that could not be read last run says why, in amber, on its own row; nothing
// else is said on a row. Adding one is a row of the table itself.
function ReadsFrom({ s, version }: { s: StepView; version: number }) {
  const reads = s.reads as NonNullable<StepView['reads']>
  const run = s.last?.list ? s.last.run : null
  const [got, setGot] = useState<{ table: TableData; failed: RunRowsView | null } | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (version < 0) return
    void tick
    Promise.all([
      api.get<TableData>(`/api/tables/${reads.id}`),
      run ? api.get<RunRowsView>(`/api/runs/${run}/rows?of=failed`) : Promise.resolve(null),
    ]).then(
      ([table, failed]) => setGot({ table, failed }),
      () => setGot(null),
    )
  }, [reads.id, run, version, tick])
  const { act } = useAct(() => setTick((t) => t + 1))
  const flip = (row: string, on: boolean) =>
    void act(() => api.post(`/api/rows/${row}/switch`, { on })).then(
      (ok) =>
        ok &&
        notify({
          words: on
            ? `Switched on: ${s.name} reads it again.`
            : `Switched off: ${s.name} passes it by.`,
          undo: () => flip(row, !on),
        }),
    )
  const off = new Set(got?.table.switches?.off ?? [])
  return (
    <PaneSection title="Reads from" note={rowsOf(reads.on + reads.off, reads.name)}>
      {got && (
        <div className="flex flex-col">
          {got.table.rows.map((r) => {
            const name = titleOf(got.table.fields, r)
            const why = got.failed?.ids.includes(r.id)
              ? (got.failed.why[r.id] ?? 'Could not be read')
              : null
            return (
              <Item
                key={r.id}
                className={off.has(r.id) ? 'pl-0 text-ink-3' : 'pl-0'}
                title={<span className={off.has(r.id) ? 'text-ink-3' : undefined}>{name}</span>}
                actions={
                  <>
                    {why && !off.has(r.id) && (
                      <span className="max-w-48 truncate text-sm text-warn" data-tip={why}>
                        {why}
                      </span>
                    )}
                    <Switch
                      checked={!off.has(r.id)}
                      label={`${s.name} reads ${name}`}
                      onChange={(on) => flip(r.id, on)}
                    />
                  </>
                }
              />
            )
          })}
        </div>
      )}
      <a href={`#/table/${reads.id}`} className="self-start text-accent text-md hover:underline">
        Open {reads.name}
      </a>
    </PaneSection>
  )
}

// The agent a step hands its work to, picked here; a change holds for every run from then on, so
// it is asked first (ui-rules M2).
function DoneBy({ w, onChange }: { w: WorkflowView; onChange: () => void }) {
  const agents = useAgents(0)
  const { busy, problem, act } = useAct(onChange)
  const [picked, setPicked] = useState<AgentView | null>(null)
  const now = w.agent as NonNullable<WorkflowView['agent']>
  return (
    <PaneSection title="Done by">
      <div className="flex items-center gap-2">
        <Select
          value={now.id}
          aria-label={`The agent ${w.name} runs with`}
          disabled={busy}
          onChange={(e) => setPicked(agents.find((x) => x.id === e.target.value) ?? null)}
        >
          {agents.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </Select>
        <Refusal words={problem} />
      </div>
      {picked && (
        <Confirm
          open
          title={`Run with ${picked.name} instead?`}
          yes="Change"
          done={{ words: `${w.name} now runs with ${picked.name}.` }}
          busy={busy}
          onClose={() => setPicked(null)}
          onYes={() => act(() => api.post(`/api/automations/${w.id}/agent`, { agent: picked.id }))}
        >
          {w.name} runs with {picked.name} every time from now on, in place of {now.name}.
        </Confirm>
      )}
    </PaneSection>
  )
}

// The step's rules (Kenil, 6 Dec): each outcome a group, what it does said once under its name and
// where its rows go next, and the lines under it, changed in place; what it marked last run is
// said once, under Last run.
function Rules({
  w,
  s,
  lines,
  onChange,
}: {
  w: WorkflowView
  s: StepView
  lines: TextTableView | undefined
  onChange: () => void
}) {
  const heads = s.lines?.headings ?? []
  const count = s.lines?.count ?? 0
  // the heading that says which rows it is for first, then its outcomes in their order
  const names = [
    ...(s.onlyFor ? [s.onlyFor] : []),
    ...s.outcomes.map((o) => o.name).filter((n) => n !== s.onlyFor),
  ]
  return (
    <PaneSection title="Rules" note={`${count} ${count === 1 ? 'line' : 'lines'}`}>
      <div className="flex flex-col gap-3">
        {names.map((name) => {
          const o = s.outcomes.find((x) => x.name === name)
          const h = heads.some((x) => x.toLowerCase() === name.toLowerCase())
            ? lines?.headings.find((x) => x.under.toLowerCase() === name.toLowerCase())
            : undefined
          // another step that decides by the same heading says so
          const also = (h?.steps ?? []).filter((x) => x.workflow.id !== w.id || x.step !== s.name)
          const says = (
            <OneLine
              parts={[
                name === s.onlyFor ? 'The rows it is for: the rest pass by it.' : (o?.does ?? ''),
                ...leadsOn(w, s, name),
                ...(also.length
                  ? [
                      `Also decided by ${also.map((x) => `${x.step} in ${x.workflow.name}`).join(', ')}`,
                    ]
                  : []),
              ]}
            />
          )
          return h && lines && !lines.ranks ? (
            <HeadingLines key={name} t={lines} h={h} says={says} onChange={onChange} />
          ) : (
            <Group key={name} title={name} says={says} />
          )
        })}
      </div>
      {lines?.ranks && (
        <a href={`#/table/${lines.id}`} className="self-start text-accent text-md hover:underline">
          Open {lines.name}
        </a>
      )}
    </PaneSection>
  )
}

// The tables it writes and the fields it sets, from its last run's record, a line each: what it
// did there is said once, under Last run.
function Writes({ s }: { s: StepView }) {
  const wrote = s.last?.wrote ?? []
  const table = (t: { id: string; name: string }) => (
    <a key={t.id} href={`#/table/${t.id}`} className="text-accent hover:underline">
      {t.name}
    </a>
  )
  const adds = wrote.filter((t) => t.added)
  const changes = wrote.filter((t) => t.changed)
  return (
    <>
      {adds.length > 0 && (
        <PaneSection title="Adds to" note={<OneLine parts={adds.map(table)} />} />
      )}
      {changes.length > 0 && (
        <PaneSection
          title="Changes"
          note={
            <OneLine
              parts={changes.map((t) => (
                <span key={t.id}>
                  {t.fields.length ? `${t.fields.map((f) => f.name).join(' and ')} in ` : ''}
                  {table(t)}
                </span>
              ))}
            />
          }
        />
      )}
    </>
  )
}

// Its last run, from its own run's record: when and how long at its right, then what it did, said
// once; where the run stopped before it, that, once; Run again from this step where the run
// stopped here (rules W6).
function LastRun({ w, s, onChange }: { w: WorkflowView; s: StepView; onChange: () => void }) {
  const last = s.last
  const did = didOf(w, s)
  const { busy, problem, act } = useAct(onChange)
  const stopped = w.steps.find((x) => x.last?.state === 'stopped' || x.last?.state === 'failed')
  const when = last
    ? last.state === 'running'
      ? `since ${dateWords(last.at, 'clock')}`
      : `${atWords(last.at)}${last.ended ? `, took ${tookWords(Date.parse(last.ended) - Date.parse(last.at))}` : ''}`
    : undefined
  return (
    <PaneSection title="Last run" note={when}>
      {did ? (
        <div className="flex flex-col gap-0.5 text-md text-ink">
          <DidLines did={did} />
        </div>
      ) : (
        <p className="text-ink-3 text-md">
          {!w.shown
            ? 'Not run yet.'
            : w.shown.state === 'running'
              ? 'Its run has not come to it yet.'
              : stopped
                ? `The run ${stopped.last?.state} at ${stopped.name}, before this step.`
                : 'The last run did not come to it.'}
        </p>
      )}
      {last?.again && (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            busy={busy}
            disabled={busy || w.running}
            onClick={() => act(() => api.post(`/api/automations/${w.id}/again`))}
          >
            Run again from this step
          </Button>
          <Refusal words={problem} />
        </div>
      )}
    </PaneSection>
  )
}
