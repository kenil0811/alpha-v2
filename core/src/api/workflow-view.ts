// A workflow as the window shows it (the workflows design, step 4): what each step uses, from its
// file and its tables, and how each step went in the run shown, from that step's own run: its
// rows, the journal's lines of the run and the versions they wrote (rules W10). The Workflows tab,
// the step panel, Settings › Workflows and the workflow's own page all draw from this one view.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { triggersOf } from '@alpha/kit-sdk'
import {
  type Automation,
  type AutomationFile,
  agentName,
  automations,
  isWorkflowFile,
  nextRun,
  onSchedule,
  readAutomation,
  type StepFile,
  type StepRow,
  whenWords,
} from '../modules/automations.ts'
import { waitingOn } from '../modules/runs/asks.ts'
import { caughtIn } from '../modules/runs/caught.ts'
import { countOf } from '../modules/runs/progress.ts'
import { tableNamed } from '../modules/runs/rows.ts'
import type { RunRowDb } from '../modules/runs/types.ts'
import { waitsOf } from '../modules/runs/waits.ts'
import { unmetNeeds } from '../modules/runs/walls.ts'
import { keptOf } from '../modules/runs/workflow.ts'
import { type Wrote, wroteOf } from '../modules/runs/wrote.ts'
import { all, one, parse } from '../world/db.ts'
import { quote } from '../world/ddl.ts'
import { Refused } from '../world/kinds.ts'
import type { Table } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import type {
  EarlierRun,
  ShownRun,
  StepRunView,
  StepView,
  TableRef,
  WorkflowView,
} from './workflow-types.ts'

const EARLIER = 10 // earlier runs shown before More (Kenil's call 11)

// A row's result in a list a step worked, as its run keeps it.
interface RowResult {
  id: string
  name: string
  ok: boolean | null
  words?: string | null
  error?: string
}
interface RunData {
  rows?: unknown
  task?: string
  from?: { run: string; step: number }
  wrote?: Wrote // kept as a step's run ends
}

const ref = (t: Table): TableRef => ({ id: t.id, name: t.name })
const dataOf = (r: RunRowDb) => parse<RunData>(r.data, {})

// The rows a run's list step worked. A script may give back a result of its own called rows (a
// count, say), which is no list: read as one, it took every page the workflow is on down with it.
export const rowsWorked = (d: { rows?: unknown }): RowResult[] | null =>
  Array.isArray(d.rows) ? (d.rows as RowResult[]) : null

// The workflow's file as it is now, or its steps as the world last read them.
export function fileOfWorkflow(world: World, a: Automation): AutomationFile | null {
  const dir = a.module
    ? world.shape.module(a.module)?.dir
    : a.agent
      ? world.agents.dirOf(a.agent)
      : undefined
  const path = dir ? join(dir, a.file) : null
  try {
    return path && existsSync(path) ? readAutomation(path) : null
  } catch {
    return null // a file that does not read: its steps as last kept
  }
}

const stepOfRow = (s: StepRow): StepFile => ({
  name: s.name,
  does: [],
  runs: s.runs,
  makes: null,
  wakes: s.wakes,
  readsForm: false,
  asks: null,
  reads: s.reads ?? null,
  on: null,
  lines: null,
  outcomes: [],
  onlyFor: null,
})

export const stepsOf = (a: Automation, file: AutomationFile | null): StepFile[] =>
  file?.steps ?? a.steps.map(stepOfRow)

// Each step's own run in a run of the workflow: the run itself for a workflow of one step or a
// run of one step alone, else the runs under it; a run again from a step takes the steps before
// that one from the run it went on from.
export function stepRunsOf(
  world: World,
  steps: StepFile[],
  run: RunRowDb,
  depth = 0,
): Map<string, RunRowDb> {
  if (steps.length === 1 || run.step) {
    const name = run.step ?? steps[0]?.name
    return new Map(name ? [[name, run]] : [])
  }
  const out = new Map<string, RunRowDb>()
  for (const r of all<RunRowDb>(
    world.db,
    'SELECT * FROM runs WHERE parent = ? ORDER BY started_at DESC, rowid DESC',
    run.id,
  ))
    if (r.step && !out.has(r.step)) out.set(r.step, r)
  const from = dataOf(run).from
  const earlier = from && one<RunRowDb>(world.db, 'SELECT * FROM runs WHERE id = ?', from.run)
  if (from && earlier && depth < 20)
    for (const [name, r] of stepRunsOf(world, steps, earlier, depth + 1))
      if (!out.has(name) && steps.findIndex((s) => s.name === name) < from.step) out.set(name, r)
  return out
}

// The setup table a step reads: its rows on and those switched off on their row.
function readsOf(world: World, t: Table): TableRef & { on: number; off: number } {
  const c = one<{ n: number; off: number }>(
    world.db,
    `SELECT count(*) AS n, count(s.record_id) AS off FROM ${quote(t.slug)} AS t
     JOIN records AS r ON r.id = t.id LEFT JOIN row_switches AS s ON s.record_id = t.id
     WHERE r.gone_at IS NULL`,
  )
  const n = Number(c?.n ?? 0)
  const off = Number(c?.off ?? 0)
  return { ...ref(t), on: n - off, off }
}

// A line's own key from its row's: the row of a line is kept as text:<key>.
function lineKeys(world: World, t: Table): Map<string, string> {
  const out = new Map<string, string>()
  for (const [id, key] of world.records.itemKeys(t.id))
    if (key?.startsWith('text:')) out.set(id, key.slice('text:'.length))
  return out
}

function stepRunView(
  world: World,
  a: Automation,
  step: StepFile,
  r: RunRowDb,
  again: boolean,
): StepRunView {
  const d = dataOf(r)
  const results = rowsWorked(d)
  const wrote = wroteOf(world, r.id, d.task ?? null, step)
  const linesTable = step.lines ? tableNamed(world, a, step.lines.table) : undefined
  const keys = linesTable ? lineKeys(world, linesTable) : new Map<string, string>()
  const task = d.task ? world.tasks.get(d.task) : undefined
  return {
    run: r.id,
    state: r.state,
    at: r.started_at,
    ended: r.ended_at,
    words: r.words,
    live: r.state === 'running' ? countOf(r.id) : null,
    list: results
      ? {
          of: results.length,
          done: results.filter((x) => x.ok === true).length,
          failed: results.filter((x) => x.ok === false).length,
          left: results.filter((x) => x.ok === null).length,
        }
      : null,
    wrote: Object.entries(wrote.tables).flatMap(([id, w]) => {
      const t = world.shape.table(id)
      return t
        ? [
            {
              ...ref(t),
              added: w.added,
              changed: w.changed,
              fields: Object.entries(w.fields)
                .map(([name, rows]) => ({ name, rows }))
                .sort((x, y) => y.rows - x.rows),
            },
          ]
        : []
    }),
    outcomes: Object.fromEntries(Object.entries(wrote.outcomes).map(([o, ids]) => [o, ids.length])),
    caught: Object.fromEntries(
      Object.entries(caughtIn(world, r.id)).flatMap(([line, ids]) => {
        const key = keys.get(line)
        return key ? [[key, ids.length]] : []
      }),
    ),
    task: task ? { id: task.id, state: task.state } : null,
    again,
  }
}

// What a step changes, as its newest run that wrote anything wrote it (rules W10), among its last
// twenty: the tables it added rows to or wrote on, and the fields it wrote. A lone step's runs are
// the workflow's own.
const CHANGES_FROM = 20
function changesOf(
  world: World,
  a: Automation,
  step: StepFile,
  lone: boolean,
): StepView['changes'] {
  const runs = all<RunRowDb>(
    world.db,
    `SELECT * FROM runs WHERE automation_id = ? AND state != 'running'
       AND (step = ? OR (? AND step IS NULL AND parent IS NULL))
     ORDER BY started_at DESC, rowid DESC LIMIT ?`,
    a.id,
    step.name,
    lone ? 1 : 0,
    CHANGES_FROM,
  )
  const wrote = (r: RunRowDb) => {
    const t = Object.entries(dataOf(r).wrote?.tables ?? {})
    return t.some(([, x]) => x.added || x.changed) ? t : null
  }
  // kept as each run ended; one run before that was kept is read once
  const newest = runs[0]
  const tables =
    runs.map(wrote).find(Boolean) ??
    (newest
      ? Object.entries(wroteOf(world, newest.id, dataOf(newest).task ?? null, step).tables)
      : [])
  return tables.flatMap(([id, x]) => {
    const t = world.shape.table(id)
    if (!t || !(x.added || x.changed)) return []
    return [{ table: ref(t), adds: x.added > 0, fields: x.changed ? Object.keys(x.fields) : [] }]
  })
}

function stepView(
  world: World,
  a: Automation,
  step: StepFile,
  lone: boolean,
): Omit<StepView, 'last'> {
  const reads = step.reads ? tableNamed(world, a, step.reads) : undefined
  const works = step.on ? tableNamed(world, a, step.on) : undefined
  const lines = step.lines ? tableNamed(world, a, step.lines.table) : undefined
  const heads = new Set((step.lines?.headings ?? []).map((h) => h.toLowerCase()))
  return {
    name: step.name,
    does: step.does,
    kind: step.asks ? 'asks' : step.makes ? 'makes' : step.wakes ? 'wakes' : 'runs',
    asks: step.asks
      ? { waiting: waitingOn(world, a.id, step.name).map((c) => ({ card: c.id, name: c.words })) }
      : null,
    makes: step.makes?.tab ?? null,
    reads: reads ? readsOf(world, reads) : null,
    works: works ? ref(works) : null,
    lines:
      lines && step.lines
        ? {
            ...ref(lines),
            headings: step.lines.headings,
            count: world.text.list(lines.id).filter((l) => heads.has(l.under.toLowerCase())).length,
          }
        : null,
    outcomes: step.outcomes,
    onlyFor: step.onlyFor,
    changes: changesOf(world, a, step, lone),
  }
}

const isBecomes = (a: Automation) => triggersOf(a.trigger).some((t) => 'becomes' in t)

// How a module's workflows hand rows on: a step's outcome setting a choice another workflow of the
// module starts on, a row of the table the step works on becoming it.
export interface Link {
  from: { id: string; name: string; step: string; outcome: string }
  to: { id: string; name: string }
}
export function linksOf(world: World, module: string): Link[] {
  const all = automations(world, module)
  return all.flatMap((a) =>
    stepsOf(a, fileOfWorkflow(world, a)).flatMap((s) =>
      s.outcomes.flatMap((o) =>
        Object.values(o.sets ?? {}).flatMap((choice) =>
          all
            .filter(
              (x) =>
                x.id !== a.id &&
                triggersOf(x.trigger).some(
                  (t) =>
                    'becomes' in t &&
                    t.becomes.toLowerCase() === choice.toLowerCase() &&
                    (!s.on || t.in.toLowerCase() === s.on.toLowerCase()),
                ),
            )
            .map((x) => ({
              from: { id: a.id, name: a.name, step: s.name, outcome: o.name },
              to: { id: x.id, name: x.name },
            })),
        ),
      ),
    ),
  )
}

function earlierRun(world: World, steps: StepFile[], r: RunRowDb, took: boolean): EarlierRun {
  const many = steps.length > 1 && !r.step
  const stopped = many && (r.state === 'failed' || r.state === 'stopped')
  const at = stopped ? keptOf(world, r.id).at : undefined
  const ran = stepRunsOf(world, steps, r)
  const first = took && steps[0] ? ran.get(steps[0].name) : undefined
  const did: EarlierRun['did'] = { added: 0, failed: 0, marked: {} }
  for (const step of steps) {
    // its own steps alone: a run again's earlier steps are the run it went on from's
    const sr = ran.get(step.name)
    if (!sr || (sr.id !== r.id && sr.parent !== r.id)) continue
    const d = dataOf(sr)
    did.failed += (rowsWorked(d) ?? []).filter((x) => x.ok === false).length
    const wrote = wroteOf(world, sr.id, d.task ?? null, step)
    for (const t of Object.values(wrote.tables)) did.added += t.added
    for (const o of step.outcomes) {
      const n = wrote.outcomes[o.name]?.length ?? 0
      const choice = Object.values(o.sets ?? {}).join(', ')
      if (n && choice) did.marked[choice] = (did.marked[choice] ?? 0) + n
    }
  }
  return {
    id: r.id,
    state: r.state,
    at: r.started_at,
    ended: r.ended_at,
    words: r.words,
    stoppedAt: at !== undefined ? (steps[at]?.name ?? null) : null,
    did,
    took: first
      ? (rowsWorked(dataOf(first)) ?? []).map((x) => ({
          id: x.id,
          name: x.name,
          ok: x.ok,
          words: x.words ?? x.error ?? null,
        }))
      : [],
  }
}

export function workflowView(
  world: World,
  a: Automation,
  options: { run?: string | undefined; runs?: number | undefined } = {},
): WorkflowView {
  const file = fileOfWorkflow(world, a)
  const steps = stepsOf(a, file)
  const limit = Math.max(EARLIER, options.runs ?? EARLIER)
  const runs = all<RunRowDb>(
    world.db,
    'SELECT * FROM runs WHERE automation_id = ? AND parent IS NULL ORDER BY started_at DESC, rowid DESC LIMIT ?',
    a.id,
    limit + 1,
  )
  const asked = options.run
    ? one<RunRowDb>(world.db, 'SELECT * FROM runs WHERE id = ?', options.run)
    : undefined
  if (options.run && (!asked || asked.automation_id !== a.id || asked.parent))
    throw new Refused(`That run is not one of ${a.name}'s.`, 'gone')
  const shown = asked ?? runs[0]
  const byStep = shown ? stepRunsOf(world, steps, shown) : new Map<string, RunRowDb>()
  const stoppedAt =
    shown &&
    steps.length > 1 &&
    !shown.step &&
    (shown.state === 'failed' || shown.state === 'stopped')
      ? keptOf(world, shown.id).at
      : undefined
  const list = triggersOf(a.trigger)
  const first = list[0]
  // a row's button is the person's own press, as Run now is
  const bySelf = list.filter((t) => !('row' in t))
  const waits = waitsOf(world, a.id)
  const running = runs.some((r) => r.state === 'running') || !!world.tasks.openOfAutomation(a.id)
  const before = !!a.module && !isWorkflowFile(a.file)
  const links = a.module ? linksOf(world, a.module) : []
  return {
    id: a.id,
    name: a.name,
    description: file?.description ?? a.description,
    module: a.module
      ? { id: a.module, name: world.shape.module(a.module)?.name ?? 'A module' }
      : null,
    agent: a.agent ? { id: a.agent, name: agentName(world, a.agent) } : null,
    copies: !!file?.copies && onSchedule(a.trigger),
    state: a.state,
    needs: file ? unmetNeeds(world, file).join(' and ') || null : null,
    when: whenWords(bySelf.length ? bySelf : list),
    every:
      list.length === 1 && first && 'every' in first
        ? { every: first.every, at: first.at ?? null }
        : null,
    // none while it waits, nor while a run is at work: the clock's next is judged once it ends;
    // none for one kept before workflows, which the runner passes by (rules W13)
    next:
      a.state === 'on' && !waits && !running && !before
        ? (nextRun(a.trigger, a.lastRunAt, Date.now())?.toISOString() ?? null)
        : null,
    before,
    waits,
    running,
    steps: steps.map((s, i) => {
      const r = byStep.get(s.name)
      return {
        ...stepView(world, a, s, steps.length === 1),
        last: r ? stepRunView(world, a, s, r, stoppedAt === i) : null,
      }
    }),
    shown: shown
      ? ({
          id: shown.id,
          state: shown.state,
          at: shown.started_at,
          ended: shown.ended_at,
          words: shown.words,
          alone: steps.length > 1 ? shown.step : null,
        } satisfies ShownRun)
      : null,
    earlier: runs.slice(0, limit).map((r) => earlierRun(world, steps, r, isBecomes(a))),
    more: runs.length > limit,
    leadsTo: links
      .filter((l) => l.from.id === a.id)
      .map((l) => ({ step: l.from.step, outcome: l.from.outcome, workflow: l.to })),
    comesFrom: links
      .filter((l) => l.to.id === a.id)
      .map((l) => ({
        step: l.from.step,
        outcome: l.from.outcome,
        workflow: { id: l.from.id, name: l.from.name },
      })),
  }
}
