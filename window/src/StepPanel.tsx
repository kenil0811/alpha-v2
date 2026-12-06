// A workflow's step beside the page (the workflows design's step panel, 4c; ui-rules M7), opened
// from its chip or its › on the Workflows card: everything the step goes by, in the person's words,
// each group only where the step has something in it, always in this order. What starts it; what
// it does (its own sentences); the rows it reads, each with how it went last run and its switch;
// the agent it hands its work to; what it decides by, each outcome with what it does and the lines
// under it, changed in place as on Setup, each with what it caught last run; what it adds or
// changes; its last run, with Run again from this step where the run stopped here; and Ask Alpha
// to change this step. Every count opens its rows.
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
import { openLink, ranHref } from './opened.ts'
import { HeadingLines, useTexts } from './RulesText.tsx'
import { titleOf } from './table/values.ts'
import { tookWords } from './time.ts'
import { Refusal, useAct } from './ui/act.tsx'
import { Button } from './ui/button.tsx'
import { Confirm } from './ui/dialog.tsx'
import { Failed, useFailed } from './ui/failed.tsx'
import { Select } from './ui/field.tsx'
import { Group } from './ui/group.tsx'
import { List, Row } from './ui/list.tsx'
import { notify } from './ui/notice.tsx'
import { AllWhole, Part } from './ui/part.tsx'
import { Switch } from './ui/switch.tsx'
import { atWords, Count, didOf, leadsOn, OneLine } from './WorkflowDid.tsx'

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
  useEffect(() => {
    if (s) onName(s.name)
  }, [s, onName])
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

// The step's groups, drawn from its workflow's view and its lines alone.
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
  return (
    <AllWhole>
      <div className="flex flex-col gap-4 p-4">
        <p className="text-ink-3 text-sm">
          {`Step ${index + 1} of ${w.steps.length} of `}
          <span className="text-ink-2">{w.name}</span>
          {` · ${index === 0 ? `Starts ${w.when}` : `After ${w.steps[index - 1]?.name}`}`}
        </p>
        {s.does.length > 0 && (
          <Part title="What it does">
            <ol className="flex list-decimal flex-col gap-1 pl-5 text-md text-ink marker:text-ink-3">
              {s.does.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ol>
          </Part>
        )}
        {s.reads && <ReadsFrom s={s} version={version} />}
        {s.kind === 'wakes' && w.agent && <DoneBy w={w} onChange={onChange} />}
        {(s.outcomes.length > 0 || lines) && (
          <DecidesBy w={w} s={s} lines={lines} onChange={onChange} />
        )}
        <AddsOrChanges s={s} />
        <LastRun w={w} s={s} onChange={onChange} />
        {w.module && (
          <Button
            variant="ghost"
            className="self-start"
            onClick={() =>
              openLink(
                `#/new/change/${w.module?.id}?workflow=${w.id}&step=${encodeURIComponent(s.name)}`,
              )
            }
          >
            Ask Alpha to change this step
          </Button>
        )}
      </div>
    </AllWhole>
  )
}

// The rows a step reads one by one (its sources), each with how it went in the last run and its
// switch: switched off, the workflow passes it by. Adding one is a row of the table itself.
function ReadsFrom({ s, version }: { s: StepView; version: number }) {
  const reads = s.reads as NonNullable<StepView['reads']>
  const run = s.last?.list ? s.last.run : null
  const [got, setGot] = useState<{
    table: TableData
    failed: RunRowsView | null
    left: RunRowsView | null
    done: RunRowsView | null
  } | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (version < 0) return
    void tick
    const rows = (of: string) =>
      run ? api.get<RunRowsView>(`/api/runs/${run}/rows?of=${of}`) : Promise.resolve(null)
    Promise.all([
      api.get<TableData>(`/api/tables/${reads.id}`),
      rows('failed'),
      rows('left'),
      rows('done'),
    ]).then(
      ([table, failed, left, done]) => setGot({ table, failed, left, done }),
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
  // how a row went in the last run, from that run's own record
  const went = (row: string) =>
    off.has(row)
      ? 'Switched off'
      : got?.failed?.ids.includes(row)
        ? (got.failed.why[row] ?? 'Could not be read')
        : got?.left?.ids.includes(row)
          ? 'Not reached last run: the next run carries on with it'
          : got?.done?.ids.includes(row)
            ? 'Read last run'
            : run
              ? 'Not in the last run'
              : 'Not read yet'
  return (
    <Part
      title="Reads from"
      about={`The rows of ${reads.name} it reads one by one. Switched off, it passes one by.`}
      action={
        <a href={`#/table/${reads.id}`} className="text-accent text-md hover:underline">
          Open {reads.name}
        </a>
      }
    >
      {got && (
        <List>
          {got.table.rows.map((r) => (
            <Row
              key={r.id}
              className={off.has(r.id) ? 'text-ink-3' : undefined}
              title={titleOf(got.table.fields, r)}
              sub={
                <span className={got.failed?.ids.includes(r.id) ? 'text-warn' : undefined}>
                  {went(r.id)}
                </span>
              }
              actions={
                <Switch
                  checked={!off.has(r.id)}
                  label={`${s.name} reads ${titleOf(got.table.fields, r)}`}
                  onChange={(on) => flip(r.id, on)}
                />
              }
            />
          ))}
        </List>
      )}
    </Part>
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
    <Part title="Done by" about="The agent this step hands a task to each time it runs.">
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
    </Part>
  )
}

// The step's rules (Kenil, 6 Dec): each outcome a group, what it does said once under its name with
// how many rows it marked last run where there were some, and the lines under it, changed in place.
function DecidesBy({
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
  const last = s.last
  const heads = s.lines?.headings ?? []
  // the heading that says which rows it is for first, then its outcomes in their order
  const names = [
    ...(s.onlyFor ? [s.onlyFor] : []),
    ...s.outcomes.map((o) => o.name).filter((n) => n !== s.onlyFor),
  ]
  return (
    <Part title="Rules" about="What this step decides by: what each heading does, and its lines.">
      {names.map((name) => {
        const o = s.outcomes.find((x) => x.name === name)
        const marked = o?.sets && last ? (last.outcomes[o.name] ?? 0) : 0
        const h = heads.some((x) => x.toLowerCase() === name.toLowerCase())
          ? lines?.headings.find((x) => x.under.toLowerCase() === name.toLowerCase())
          : undefined
        // another step that decides by the same heading says so
        const also = (h?.steps ?? []).filter((x) => x.workflow.id !== w.id || x.step !== s.name)
        const says = (
          <OneLine
            parts={[
              name === s.onlyFor ? 'The rows it is for: the rest pass by it.' : (o?.does ?? ''),
              ...(marked && last
                ? [
                    <Count key="m" href={ranHref(last.run, 'outcome', name)}>
                      {`${marked} marked last run`}
                    </Count>,
                  ]
                : []),
              ...leadsOn(w, s, name),
              ...(also.length
                ? [
                    `Also decided by ${also.map((x) => `${x.step} in ${x.workflow.name}`).join(', ')}`,
                  ]
                : []),
            ].filter(Boolean)}
          />
        )
        return h && lines ? (
          <HeadingLines key={name} t={lines} h={h} says={says} onChange={onChange} />
        ) : (
          <Group key={name} title={name} says={says} />
        )
      })}
    </Part>
  )
}

// The tables and fields its last run wrote, each with a count that opens its rows.
function AddsOrChanges({ s }: { s: StepView }) {
  const last = s.last
  if (!last?.wrote.length) return null
  return (
    <Part title="What it adds or changes">
      <List>
        {last.wrote.map((t) => (
          <Row
            key={t.id}
            title={
              <OneLine
                className="font-normal"
                parts={[
                  ...(t.added
                    ? [
                        <Count key="a" href={ranHref(last.run, 'added', t.id)}>
                          {`${t.added} added to ${t.name}`}
                        </Count>,
                      ]
                    : []),
                  ...(t.changed
                    ? [
                        <Count key="c" href={ranHref(last.run, 'changed', t.id)}>
                          {`${t.changed} changed in ${t.name}`}
                        </Count>,
                      ]
                    : []),
                ]}
              />
            }
            sub={t.fields.map((f) => `${f.name} on ${f.rows}`).join(' · ')}
          />
        ))}
      </List>
    </Part>
  )
}

// Its last run: when, how long, how it went, from its own run's record; Run again from this step
// where the run stopped here (rules W6).
function LastRun({ w, s, onChange }: { w: WorkflowView; s: StepView; onChange: () => void }) {
  const last = s.last
  const { busy, problem, act } = useAct(onChange)
  return (
    <Part title="Last run">
      <p className="text-md text-ink-2">
        {last
          ? `${last.state === 'running' ? 'Running since' : 'Ran'} ${atWords(last.at)}${
              last.ended ? `, took ${tookWords(Date.parse(last.ended) - Date.parse(last.at))}` : ''
            }`
          : w.shown
            ? `Its workflow’s last run ${w.shown.state === 'running' ? 'has not come to it yet' : 'never reached it'}.`
            : 'Not run yet.'}
      </p>
      {last && <OneLine parts={didOf(w, s)} className="text-md" />}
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
    </Part>
  )
}
