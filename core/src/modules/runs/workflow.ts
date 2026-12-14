// A workflow's run (the workflows design, step 2, 6 Dec): its steps one after another, each its own
// run under the workflow's, each handed what the steps before it added and changed, read from the
// journal's lines of their runs (rules W3, W5). A step that reads a list works its rows one by one
// in one process, a row that fails kept with why while the rest go on (W4); at the workflow's
// minutes it stops, says how far it got, and the next run carries on from there. A step that fails
// stops the run there, and Run again from that step finishes it (W6). A step that wakes an agent
// holds the run until the agent's task ends.
import { all, run as exec, json, newId, now, one, parse } from '../../world/db.ts'
import type { Table } from '../../world/shape/index.ts'
import { OPEN } from '../../world/tasks/types.ts'
import type { World } from '../../world/world.ts'
import { type Automation, type AutomationFile, automations, type StepFile } from '../automations.ts'
import { inTurn, rowDone, rowFailed } from './alone.ts'
import { actsAfter, askAbout, type GoOn, givenOn, onOf, rowsToAsk, tableOfRow } from './asks.ts'
import { becameRows, rowPressed } from './becomes.ts'
import { keepCaught } from './caught.ts'
import { keepFits } from './fit.ts'
import { judgeLines } from './judge-lines.ts'
import { lookOver } from './look-over.ts'
import { makeTabs } from './makes.ts'
import { type RowOut, rowOut, rowTold, tableNamed } from './rows.ts'
import type { AutomationRunner } from './runner.ts'
import type { RunFor, RunOutcome, RunPlace } from './types.ts'
import { ranThrough, wakeLooks } from './waits.ts'
import { wake, wakeFor } from './wake.ts'
import { keepWrote, wroteIn } from './wrote.ts'

export interface Handed {
  added: RowOut[]
  changed: RowOut[]
}
export interface RunOptions {
  asked?: boolean
  only?: string // one step alone, by name (a try of one step)
  from?: { run: string; step: number } // Run again from this step of that run
  on?: GoOn // a row the person answered about, on from the step that asked (asks.ts)
  alone?: string // the one row this run works, others side by side with it (alone.ts)
  tries?: number // how often that row's run failed before this one
}
// What a run of a workflow keeps in its own data, so the next carries on and Run again knows where.
export interface Kept {
  at?: number // the step it stopped at
  // a step's agent works on its task; more: the rows whose forms it reads after this one, a task each
  waiting?: { task: string; next: number; more?: string[] }
  left?: string[] // rows of a list not reached at its minutes: first next time
  handed?: { added: [string, string][]; changed: [string, string][] } // by record and table id
  mark?: number // where the journal stood as it started, for its start on a state
}

type Did = Map<string, string> // record → table id
const outOf = (world: World, did: Did) =>
  [...did.keys()].map((id) => rowOut(world, id)).filter((r): r is RowOut => !!r)

// What a run added and changed, from the journal's lines of that run alone (rules W5); a step's
// agent's, from the lines of its task's thread.
export function didIn(
  world: World,
  runs: string[],
  into: { added: Did; changed: Did } = { added: new Map(), changed: new Map() },
  task?: string,
) {
  const kinds = ['wrote', 'changed', 'landed']
  const lines = [
    ...runs.flatMap((id) => world.lines({ run: id, kinds })),
    ...(task ? world.lines({ turnPrefix: `task:${task}:`, kinds }) : []),
  ]
  for (const l of lines) {
    const d = l.data as {
      table?: string
      records?: string[]
      ids?: { added?: string[]; changed?: string[] }
    }
    const table = d.table ?? ''
    const added =
      l.kind === 'wrote' ? (d.records ?? []) : l.kind === 'landed' ? (d.ids?.added ?? []) : []
    const changed =
      l.kind === 'changed' ? (d.records ?? []) : l.kind === 'landed' ? (d.ids?.changed ?? []) : []
    for (const r of added) into.added.set(r, table)
    for (const r of changed) if (!into.added.has(r)) into.changed.set(r, table)
  }
  return into
}

export const keptOf = (world: World, run: string): Kept =>
  parse<{ workflow?: Kept }>(
    one<{ data: string }>(world.db, 'SELECT data FROM runs WHERE id = ?', run)?.data ?? '{}',
    {},
  ).workflow ?? {}

export function keep(world: World, run: string, k: Kept): void {
  const was = parse<Record<string, unknown>>(
    one<{ data: string }>(world.db, 'SELECT data FROM runs WHERE id = ?', run)?.data ?? '{}',
    {},
  )
  exec(world.db, 'UPDATE runs SET data = ? WHERE id = ?', json({ ...was, workflow: k }), run)
}

// The workflow's newest run of its own (not a step's), and what it kept.
export function lastRunOf(
  world: World,
  automation: string,
): { id: string; state: string; kept: Kept } | null {
  const r = one<{ id: string; state: string }>(
    world.db,
    'SELECT id, state FROM runs WHERE automation_id = ? AND parent IS NULL ORDER BY started_at DESC LIMIT 1',
    automation,
  )
  return r ? { id: r.id, state: r.state, kept: keptOf(world, r.id) } : null
}

// The rows of the table a step reads, in order, the ones the last run did not reach first and any
// switched off on its row passed by (Kenil's call 5).
function listOf(runner: AutomationRunner, table: Table, before: string[]): RowOut[] {
  const off = new Set(
    all<{ record_id: string }>(runner.world.db, 'SELECT record_id FROM row_switches').map(
      (r) => r.record_id,
    ),
  )
  const left = new Set(before)
  const rows = runner.world.records
    .list(table.id)
    .filter((r) => !off.has(r.id) && !r.goneAt)
    .map((r) => rowOut(runner.world, r.id))
    .filter((r): r is RowOut => !!r)
  return [...rows.filter((r) => left.has(r.id)), ...rows.filter((r) => !left.has(r.id))]
}

interface StepDone extends RunOutcome {
  waiting?: string // the task its agent works on
  more?: string[] // the rows its agent is woken for after this one
  asked?: RowOut[] // the rows it put to the person
  left?: string[]
}

// One step, run as its own run under the workflow's (or as the run itself, for a workflow of one
// step), handed what the steps before it did.
async function runStep(
  runner: AutomationRunner,
  a: Automation,
  module: RunPlace,
  file: AutomationFile,
  step: StepFile,
  first: boolean,
  ctx: {
    parent: string | null
    who: RunFor | undefined
    given: Record<string, unknown>
    handed: Handed
    options: RunOptions
    until: number
    left: string[] // the rows of a list the last run did not reach
  },
): Promise<StepDone> {
  const world = runner.world
  const at = { parent: ctx.parent, name: step.name, until: ctx.until }
  if (step.asks) {
    const rows = rowsToAsk(world, a, step, ctx.parent, ctx.given, ctx.handed)
    const acts = actsAfter(file, file.steps.indexOf(step))
    const asked = askAbout(runner, a, step, rows, ctx.parent, acts)
    return { id: asked.run, state: 'ok', words: asked.words, result: null, asked: rows }
  }
  if (step.makes) return makeTabs(runner, a, module, step.makes, file.budget.minutes, ctx.who, at)
  if (step.wakes) {
    const given = { ...ctx.given, ...handedIn(ctx) }
    if (step.readsForm) {
      const rows = rowsToAsk(world, a, step, ctx.parent, ctx.given, ctx.handed)
      return wakeFor(
        runner,
        a,
        module,
        step,
        rows.map((r) => r.id),
        { ...ctx, given },
      )
    }
    // on rows the person approved, it is told which, so it works on those and no other
    const approved = Array.isArray(ctx.given.approved) ? (ctx.given.approved as RowOut[]) : []
    const told = approved.flatMap((r): Record<string, unknown>[] => {
      const t = rowTold(world, r.id)
      return t ? [t] : []
    })
    const out = await wake(runner, a, module, ctx.who, given, ctx.options, {
      ...at,
      runs: step.runs,
      does: step.does,
      rows: told,
    })
    const task = (out.result as { task?: string } | null)?.task
    return task && ctx.parent ? { ...out, waiting: task } : out
  }
  const runs = step.runs
  if (!runs)
    return { id: '', state: 'failed', words: `${step.name} has nothing to run.`, result: null }
  // what became of its drafts since the workflow's last run
  const decided = runner.drafts?.outcomes(a.name, module.id as string, a.lastRunAt) ?? []
  // the lines Alpha judges, judged first where anything changed, for the script to read; a
  // judging that fails is said, and the script runs on with the verdicts it has
  const judging = {
    actor: { kind: 'automation' as const, id: a.name },
    user: ctx.who?.user ?? null,
  }
  if (module.id) {
    await judgeLines(world, module.id, runner.linesAsk, judging).catch((err) =>
      world.line({
        actor: { kind: 'automation', id: a.name },
        kind: 'judging_failed',
        words: `Alpha could not judge ${module.name}'s judged lines: ${err instanceof Error ? err.message : String(err)}`,
        data: { module: module.id },
        user: ctx.who?.user ?? null,
      }),
    )
    // and how well each row fits by them, kept on it
    for (const t of world.shape.tables(module.id)) keepFits(world, t, judging)
  }
  const input = {
    ...(runs.input ?? {}),
    ...ctx.given,
    ...handedIn(ctx),
    ...(decided.length ? { decided } : {}),
    step: step.name,
    // when it last ran, so it can look at what is new since
    lastRun: a.lastRunAt,
  }
  // the list it works one by one: the rows of the table it reads, or those its start handed it
  const reads = step.reads ? tableNamed(world, a, step.reads) : undefined
  if (step.reads && !reads)
    return {
      id: '',
      state: 'failed',
      words: `${step.name} reads ${step.reads}, which is not there.`,
      result: null,
    }
  const rows = reads
    ? listOf(runner, reads, ctx.left)
    : first && Array.isArray(ctx.given.rows)
      ? (ctx.given.rows as RowOut[])
      : null
  const script = () =>
    runner.runScript(module, runs.script, input, a.name, a.id, ctx.who, newId('n'), {
      ...at,
      ...(rows ? { each: rows } : {}),
    })
  const out = await (aloneRun(world, ctx.parent) && module.id
    ? inTurn(module.id, script)
    : script())
  if (out.id && step.lines) noteCaught(world, a, step, out, rows, ctx.handed)
  // what it wrote, field by field, kept for its tile and its panel
  if (out.id) keepWrote(world, out.id, wroteIn(world, [out.id], null, step))
  // what it read off pages, looked over before the next step (rules D23)
  const wrong = out.id ? await looked(runner, a, out.id) : ''
  if (!rows || !out.each) {
    if (!wrong) return out
    const said = `${sentence(out.words)} ${wrong}`
    runner.noteRun(out.id, said, {})
    return { ...out, words: said }
  }
  // each row's result, kept on the step's run; the step fails only when no row could be read
  const results = rows.map((r, i) => {
    const e = out.each?.[i]
    return e
      ? e.error
        ? { id: r.id, name: r.name, ok: false, error: e.error }
        : { id: r.id, name: r.name, ok: true, words: saidOf(e.result) }
      : { id: r.id, name: r.name, ok: null }
  })
  const done = results.filter((r) => r.ok !== null)
  const failed = results.filter((r) => r.ok === false)
  const left = results.filter((r) => r.ok === null).map((r) => r.id)
  const of = reads ? `of ${reads.name}` : 'handed to it'
  const words = [
    rows.length
      ? `${done.length - failed.length} of ${rows.length} rows ${of} done.`
      : `No rows ${of} to work.`,
    ...failed.map((r) => sentence(`${r.name} failed: ${r.error}`)),
    left.length ? `${left.length} not reached in its minutes go first next run.` : '',
    wrong,
  ]
    .filter(Boolean)
    .join(' ')
  const state: RunOutcome['state'] =
    out.state !== 'ok' ? out.state : done.length && failed.length === done.length ? 'failed' : 'ok'
  runner.noteRun(out.id, words, { rows: results }, state === 'failed' ? 'failed' : undefined)
  return { ...out, state, words, left }
}

const looked = (runner: AutomationRunner, a: Automation, run: string): Promise<string> => {
  const did = didIn(runner.world, [run])
  return lookOver(runner.world, runner.lookAsk, {
    run,
    automation: a.name,
    module: a.module,
    rows: [...new Set([...did.added.keys(), ...did.changed.keys()])],
    added: new Set(did.added.keys()),
  })
}

const saidOf = (r: unknown): string | null =>
  r && typeof r === 'object' && 'words' in r ? String((r as { words: unknown }).words) : null

function handedIn(ctx: { handed: Handed }): { handed?: Handed } {
  return ctx.handed.added.length || ctx.handed.changed.length ? { handed: ctx.handed } : {}
}

// The rows each line caught, as the script answered (rules W10), kept on the step's run.
function noteCaught(
  world: World,
  a: Automation,
  step: StepFile,
  out: RunOutcome,
  rows: RowOut[] | null,
  handed: Handed,
): void {
  const table = step.lines ? tableNamed(world, a, step.lines.table) : undefined
  if (!table) return
  const did = didIn(world, [out.id])
  const touched = new Set([
    ...[...handed.added, ...handed.changed, ...(rows ?? [])].map((r) => r.id),
    ...did.added.keys(),
    ...did.changed.keys(),
  ])
  const answers = out.each ? out.each.map((e) => e?.result) : [out.result]
  const lines = new Set(world.records.list(table.id).map((r) => r.id))
  keepCaught(world, out.id, answers, lines, touched)
}

// Its words as a step: what it said, without the workflow's name the runner put before it, ended
// as a sentence so the next step's words read apart from it.
function stepWords(a: Automation, w: string): string {
  const put = [`${a.name}: `, `${a.name} did not finish: `].find((p) => w.startsWith(p))
  return sentence(put ? w.slice(put.length) : w)
}
const sentence = (w: string) => (/[.!?]$/.test(w.trim()) || !w.trim() ? w.trim() : `${w.trim()}.`)

// A workflow's run: its steps in order (rules W3), the run itself a step's when it has one.
export async function runWorkflow(
  runner: AutomationRunner,
  a: Automation,
  module: RunPlace,
  file: AutomationFile,
  who: RunFor | undefined,
  given: Record<string, unknown>,
  options: RunOptions,
): Promise<RunOutcome> {
  const world = runner.world
  const until = Date.now() + file.budget.minutes * 60_000
  // a start on a state: the rows that became it since the last run, and those it did not reach
  const mark = world.lastLineId()
  // the last run, read before this one is the newest
  const alone = options.alone
  const before = alone ? null : lastRunOf(world, a.id)
  const left = before?.kept.left ?? []
  let held: string[] = []
  // on from a step that asked, for the row the person answered about; run again from where such a
  // run stopped, for the same row
  const on = options.on ?? (options.from ? onOf(world, options.from.run) : undefined)
  // pressed for one row of those it starts on: that row alone, the others still to come (W11)
  const pressed = on ? null : rowPressed(world, a, given)
  if (on) {
    given = { ...given, ...givenOn(world, on) }
    held = left // what its last run did not reach still goes first, next time
  } else if (pressed) {
    given = { ...given, rows: [pressed] }
    held = left
  } else if (!Array.isArray(given.rows)) {
    const became = becameRows(world, a, left)
    if (became) {
      given = { ...given, rows: became.rows }
      held = became.held
    }
  }
  const only = options.only
    ? file.steps.findIndex((s) => s.name.toLowerCase() === options.only?.toLowerCase())
    : -1
  if (file.steps.length === 1 || only >= 0) {
    const step = file.steps[Math.max(only, 0)] as StepFile
    const out = await runStep(runner, a, module, file, step, only <= 0, {
      parent: null,
      who,
      given,
      handed: (given.handed as Handed | undefined) ?? { added: [], changed: [] },
      options,
      until,
      left,
    })
    const next = [...(out.left ?? []), ...held]
    if (out.id) keep(world, out.id, { ...(next.length ? { left: next } : {}) })
    if (out.state === 'ok') {
      if (!pressed) moveOn(world, a, mark)
      wakeLooks(runner, a.module)
    }
    return out
  }
  // what the last run left for its later steps
  const carried = handedOf(world, before?.id)
  // a run of several steps is a run of its own, each step's run under it
  const id = newId('n')
  // Run again from a step keeps which run and step it went on from, for the steps before it
  exec(
    world.db,
    "INSERT INTO runs (id, automation_id, module_id, started_at, state, data) VALUES (?, ?, ?, ?, 'running', ?)",
    id,
    a.id,
    module.id,
    now(),
    json({
      ...(options.from ? { from: options.from } : {}),
      ...(on ? { on } : {}),
      ...(alone ? { alone, tries: options.tries ?? 0 } : {}),
    }),
  )
  world.line({
    actor: { kind: 'automation', id: a.name },
    kind: 'run_started',
    words: `${a.name} started${alone ? ` on ${rowOut(world, alone)?.name ?? 'a row'}` : ''}.`,
    run: id,
    module: module.id,
  })
  runner.notify()
  // Run again from a step: handed what the run that stopped had, carried in and done before it
  // (W6); a fresh run, what the last run left for its later steps
  const start = options.from?.step ?? options.on?.step ?? 0
  const did = options.from
    ? (handedOf(world, options.from.run) ??
      didIn(
        world,
        all<{ id: string; step: string }>(
          world.db,
          'SELECT id, step FROM runs WHERE parent = ?',
          options.from.run,
        )
          .filter((r) => file.steps.findIndex((s) => s.name === r.step) < start)
          .map((r) => r.id),
      ))
    : options.on
      ? { added: new Map(), changed: new Map(tableOfRow(world, options.on.row)) }
      : (carried ?? { added: new Map(), changed: new Map() })
  const at = { id, start, did, until, mark, left, held, still: !!on || !!pressed || !!alone }
  return goOn(runner, a, module, file, who, given, options, at)
}

// What a run kept for the steps it did not reach (it stopped at one, or its minutes ended): the
// rows its steps had added and changed, handed on so they are not left behind.
function handedOf(world: World, run: string | undefined): { added: Did; changed: Did } | null {
  const k = run ? keptOf(world, run).handed : undefined
  return k ? { added: new Map(k.added), changed: new Map(k.changed) } : null
}

// From a step on: each step in turn, until one fails, an agent's task holds it, or its minutes end.
export async function goOn(
  runner: AutomationRunner,
  a: Automation,
  module: RunPlace,
  file: AutomationFile,
  who: RunFor | undefined,
  given: Record<string, unknown>,
  options: RunOptions,
  at: {
    id: string
    start: number
    did: { added: Did; changed: Did }
    until: number
    mark: number
    left: string[] // the rows of a list the last run did not reach
    held?: string[] // rows in doubt it was not handed, kept as not reached (becomes.ts)
    still?: boolean // on a row the person answered about: where its start read to stays
  },
): Promise<RunOutcome> {
  const world = runner.world
  const said: string[] = []
  let left: string[] = at.held ?? []
  let input = given // what each step is handed; after one that asked, the rows approved too
  for (let i = at.start; i < file.steps.length; i++) {
    const step = file.steps[i] as StepFile
    const handed = { added: outOf(world, at.did.added), changed: outOf(world, at.did.changed) }
    const out = await runStep(runner, a, module, file, step, i === 0, {
      parent: at.id,
      who,
      given: input,
      handed,
      options,
      until: at.until,
      left: at.left,
    })
    if (out.left?.length) left = [...out.left, ...(at.held ?? [])]
    if (out.id) didIn(world, [out.id], at.did)
    said.push(`${step.name}: ${stepWords(a, out.words)}`)
    if (out.waiting) {
      keep(world, at.id, {
        at: i,
        waiting: {
          task: out.waiting,
          next: i + 1,
          ...(out.more?.length ? { more: out.more } : {}),
        },
        left,
        handed: flat(at.did),
        mark: at.mark,
      })
      runner.noteRun(at.id, `${said.join(' ')} Waiting on its agent.`, {})
      return { id: at.id, state: 'ok', words: `${a.name} waits on its agent's task.`, result: null }
    }
    if (out.state !== 'ok') {
      const words = `${a.name} stopped at ${step.name}: ${stepWords(a, out.words)}`
      keep(world, at.id, { at: i, left, handed: flat(at.did) })
      // what it needs was not there, so nothing was done: a start like that is none of its day's runs
      if (i === at.start && out.id && neverRan(world, out.id))
        runner.noteRun(at.id, words, { skipped: true })
      return end(runner, a, at.id, out.state, words)
    }
    // the steps after one that asked run for each row on its own answer (asks.ts); a try goes on as
    // if approved
    if (step.asks && !runner.wakesNobody) break
    if (step.asks) input = { ...input, approved: out.asked ?? [] }
    if (Date.now() >= at.until && i < file.steps.length - 1) {
      // for a row the person answered about, it stops there, with Run again from the next step
      if (at.still) {
        keep(world, at.id, { at: i + 1, left, handed: flat(at.did) })
        const words = `${a.name} stopped before ${file.steps[i + 1]?.name}: its minutes ended.`
        return end(runner, a, at.id, 'failed', words)
      }
      // its minutes are spent: the next run carries on with what these steps did
      keep(world, at.id, { at: i + 1, left, handed: flat(at.did) })
      moveOn(world, a, at.mark)
      return end(
        runner,
        a,
        at.id,
        'ok',
        `${said.join(' ')} Its minutes ended before ${file.steps[i + 1]?.name}; the next run carries on.`,
      )
    }
  }
  keep(world, at.id, left.length ? { left } : {})
  if (!at.still) moveOn(world, a, at.mark)
  ranThrough(runner, a)
  wakeLooks(runner, a.module)
  return end(runner, a, at.id, 'ok', said.join(' '))
}

// Whether a step's run was left before it began (what its workflow needs is not there).
const neverRan = (world: World, run: string): boolean =>
  !!one(world.db, "SELECT 1 FROM runs WHERE id = ? AND json_extract(data, '$.skipped') = 1", run)

const flat = (d: { added: Did; changed: Did }) => ({
  added: [...d.added.entries()],
  changed: [...d.changed.entries()],
})

// A run that ended well moves the workflow on: its last run, and where its start on a state read to.
function moveOn(world: World, a: Automation, mark: number): void {
  exec(world.db, 'UPDATE automations SET last_run_at = ? WHERE id = ?', now(), a.id)
  if ((Array.isArray(a.trigger) ? a.trigger : [a.trigger]).some((t) => 'becomes' in t))
    exec(world.db, 'UPDATE automations SET cursor = ? WHERE id = ?', String(mark), a.id)
}

// Whether a run is one row's, side by side with others.
const aloneRun = (world: World, run: string | null): boolean =>
  !!run &&
  !!one(
    world.db,
    "SELECT 1 FROM runs WHERE id = ? AND json_extract(data, '$.alone') IS NOT NULL",
    run,
  )

export function end(
  runner: AutomationRunner,
  a: Automation,
  id: string,
  state: RunOutcome['state'],
  words: string,
): RunOutcome {
  exec(
    runner.world.db,
    'UPDATE runs SET ended_at = ?, state = ?, words = ? WHERE id = ?',
    now(),
    state,
    words,
    id,
  )
  runner.world.line({
    actor: { kind: 'automation', id: a.name },
    kind: 'run_ended',
    words,
    data: { state },
    run: id,
    module: a.module,
  })
  if (state === 'failed') rowFailed(runner, a, id, words)
  else rowDone(runner, a, id)
  runner.notify()
  return { id, state, words, result: null }
}
