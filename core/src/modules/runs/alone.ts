// A workflow that wakes an agent for rows that became a state works each row on its own (docs/rules.md,
// W22): a run a row, a few side by side, each on to its next step as soon as it is ready, so a slow
// form, a puzzle or a failure on one holds up no other. The rows that wait their turn are kept beside
// them (rows_waiting), taken oldest first as a run ends. Scripts of one module never run side by side:
// they read what is there and add to it, and need not think of one another; what takes time is the
// agent's, and that is what runs together.
import { triggersOf } from '@alpha/kit-sdk'
import { config } from '../../config.ts'
import { all, run as exec, now, one, tx } from '../../world/db.ts'
import { Refused } from '../../world/kinds.ts'
import type { Table } from '../../world/shape/index.ts'
import type { World } from '../../world/world.ts'
import {
  type Automation,
  type AutomationFile,
  automations,
  isWorkflowFile,
} from '../automations.ts'
import { becameRows } from './becomes.ts'
import { inDoubt } from './look-over.ts'
import { rowOut, tableNamed } from './rows.ts'
import type { AutomationRunner } from './runner.ts'
import { RUN_AGAIN, type RunFor, type RunOutcome, type RunPlace } from './types.ts'
import { keptOf, type RunOptions, runWorkflow } from './workflow.ts'

// The table whose rows a workflow works each on its own; null for any other: one that has no start on a
// state, wakes no agent, or has a step on another table's rows.
export function aloneOn(world: World, a: Automation, file: AutomationFile | null): Table | null {
  if (!file || file.steps.length < 2 || !file.steps.some((s) => s.wakes)) return null
  const starts = triggersOf(a.trigger)
  const first = starts[0]
  if (starts.length !== 1 || !first || !('becomes' in first)) return null
  const table = tableNamed(world, a, first.in)
  const all = file.steps.every((s) => s.on?.toLowerCase() === table?.name.toLowerCase())
  return table && all ? table : null
}

// The file of a workflow that works each of its rows on its own; none for any other, or in a try, which
// goes through its steps once with all of them.
export function aloneIn(runner: AutomationRunner, a: Automation): AutomationFile | null {
  if (runner.wakesNobody || !a.module || !isWorkflowFile(a.file)) return null
  const place = runner.placeOf(a)
  const file = place ? runner.fileOf(a.id, place) : null
  return aloneOn(runner.world, a, file) ? file : null
}

// The one row a run was asked for: pressed on it, answered about, or a run of it to go on from. One
// worked on already is refused.
export function rowGiven(
  world: World,
  a: Automation,
  given: object,
  options: RunOptions,
): string | null {
  const row =
    options.alone ??
    options.on?.row ??
    (given as { row?: { id?: string } }).row?.id ??
    (options.from ? rowOf(world, options.from.run) : null)
  if (row && onRow(world, a.id, row))
    throw new Refused(`${a.name} is on that row already; it runs again when it is done.`)
  return row
}

const rowOfRun = "coalesce(json_extract(data, '$.alone'), json_extract(data, '$.on.row'))"

const rowOf = (world: World, run: string): string | null =>
  one<{ row: string | null }>(world.db, `SELECT ${rowOfRun} AS row FROM runs WHERE id = ?`, run)
    ?.row ?? null

// Whether a workflow works on this row now.
export const onRow = (world: World, automation: string, row: string): boolean =>
  !!one(
    world.db,
    `SELECT 1 FROM runs WHERE automation_id = ? AND parent IS NULL AND state = 'running' AND ${rowOfRun} = ?`,
    automation,
    row,
  )

// How many more rows may start now: one that waits for the person on their card takes no place.
function places(world: World, automation: string): number {
  const at = all<{ task: string | null }>(
    world.db,
    "SELECT json_extract(data, '$.workflow.waiting.task') AS task FROM runs WHERE automation_id = ? AND parent IS NULL AND state = 'running'",
    automation,
  ).filter((r) => !r.task || world.tasks.get(r.task)?.state !== 'waiting')
  return config.limits().rows_at_once - at.length
}

interface Waiting {
  record_id: string
  run_id: string | null // a run of it that failed, to go on from where it stopped
  tries: number
}
const waitingRows = (world: World, automation: string): Waiting[] =>
  all<Waiting>(
    world.db,
    'SELECT record_id, run_id, tries FROM rows_waiting WHERE automation_id = ? ORDER BY at, rowid',
    automation,
  )
const forget = (world: World, automation: string, row: string) =>
  exec(
    world.db,
    'DELETE FROM rows_waiting WHERE automation_id = ? AND record_id = ?',
    automation,
    row,
  )

// The rows that became the state since it last looked join those that wait, and its place in the
// journal moves on with them, in one go: two looks at once never take a row twice.
function joinWaiting(world: World, a: Automation): void {
  tx(world.db, () => {
    const cursor = one<{ cursor: string | null }>(
      world.db,
      'SELECT cursor FROM automations WHERE id = ?',
      a.id,
    )?.cursor
    const mark = world.lastLineId()
    const became = becameRows(world, { ...a, cursor: cursor ?? null }, [])
    for (const id of [...(became?.rows.map((r) => r.id) ?? []), ...(became?.held ?? [])])
      exec(
        world.db,
        'INSERT OR IGNORE INTO rows_waiting (automation_id, record_id, at) VALUES (?, ?, ?)',
        a.id,
        id,
        now(),
      )
    exec(world.db, 'UPDATE automations SET cursor = ? WHERE id = ?', String(mark), a.id)
  })
}

// Those that may start now, the oldest first: still in the state, nothing in doubt on them (rules D23),
// and not worked on already. One that left the state meanwhile waits no more.
function ready(world: World, a: Automation): Waiting[] {
  return waitingRows(world, a.id).filter((w) => {
    const still = becameRows(world, { ...a, cursor: String(world.lastLineId()) }, [w.record_id])
    if (!still?.rows.length && !still?.held.length) {
      forget(world, a.id, w.record_id)
      return false
    }
    return !inDoubt(world, w.record_id) && !onRow(world, a.id, w.record_id)
  })
}

// Whether a row could start now.
export function anyReady(runner: AutomationRunner, a: Automation): boolean {
  joinWaiting(runner.world, a)
  return places(runner.world, a.id) > 0 && ready(runner.world, a).length > 0
}

// As many rows as there is room for, each a run of its own.
export async function startRows(
  runner: AutomationRunner,
  a: Automation,
  module: RunPlace,
  file: AutomationFile,
  who: RunFor | undefined,
): Promise<RunOutcome> {
  const { world } = runner
  joinWaiting(world, a)
  const take = ready(world, a).slice(0, Math.max(0, places(world, a.id)))
  for (const w of take) forget(world, a.id, w.record_id)
  const outs = await Promise.all(
    take.map((w) => {
      const step = w.run_id ? keptOf(world, w.run_id).at : undefined
      const row = rowOut(world, w.record_id)
      if (!row) return null
      return runWorkflow(
        runner,
        a,
        module,
        file,
        who,
        { rows: [row] },
        {
          alone: w.record_id,
          tries: w.tries,
          ...(w.run_id && step !== undefined ? { from: { run: w.run_id, step } } : {}),
        },
      )
    }),
  )
  const left = waitingRows(world, a.id).length
  return {
    id: outs.find((o) => o)?.id ?? '',
    state: 'ok',
    words: `${take.length} ${take.length === 1 ? 'row' : 'rows'} started${left ? `, ${left} waiting their turn` : ''}.`,
    result: null,
  }
}

// A row's run that failed goes again from where it stopped, by itself at first; after run_retries in a
// row the person decides on a card about that row, and the others go on. One on their own yes is said at
// once: what was sent on it is never tried a second time by itself.
export function rowFailed(
  runner: AutomationRunner,
  a: Automation,
  run: string,
  words: string,
): void {
  const { world } = runner
  const d = one<{ row: string | null; tries: number | null; theirs: string | null }>(
    world.db,
    "SELECT json_extract(data, '$.alone') AS row, json_extract(data, '$.tries') AS tries, json_extract(data, '$.on.row') AS theirs FROM runs WHERE id = ?",
    run,
  )
  if (!d?.row) return
  const tries = (d.tries ?? 0) + 1
  if (!d.theirs && tries < config.limits().run_retries) {
    exec(
      world.db,
      'INSERT OR REPLACE INTO rows_waiting (automation_id, record_id, at, run_id, tries) VALUES (?, ?, ?, ?, ?)',
      a.id,
      d.row,
      now(),
      run,
      tries,
    )
    return
  }
  const name = rowOut(world, d.row)?.name ?? 'a row'
  const step = a.steps[keptOf(world, run).at ?? -1]?.name
  world.cards.open({
    kind: 'suggestion',
    words: `${a.name} did not finish on ${name}: ${words}`,
    restsOn: [`its run on ${name}`],
    options: [step ? `Run again from ${step}` : 'Try again', 'Leave it'],
    call: { tool: RUN_AGAIN, input: { automation: a.id, cursor: null, row: d.row, run } },
    actor: { kind: 'automation', id: a.name },
    user: runner.owner,
    module: a.module,
  })
}

// A row's run that went to the end answers what its Run again card asked.
export function rowDone(runner: AutomationRunner, a: Automation, run: string): void {
  const { world } = runner
  const row = rowOf(world, run)
  if (!row) return
  for (const c of world.cards.waiting()) {
    const i = c.call?.input as { automation?: string; row?: string } | undefined
    if (c.call?.tool === RUN_AGAIN && i?.automation === a.id && i.row === row)
      world.cards.withdraw(c.id, { kind: 'automation', id: a.name }, 'It ran to the end since.')
  }
}

// The person's Try again on a row's card: that row once more, from the step it stopped at.
export async function againOn(
  runner: AutomationRunner,
  automation: string,
  row: string,
  run: string,
  who: RunFor,
): Promise<void> {
  const a = automations(runner.world).find((x) => x.id === automation)
  if (!a) throw new Refused('That workflow is not there any more.')
  const step = keptOf(runner.world, run).at
  await runner.runAutomation(
    a,
    who,
    { rows: [rowOut(runner.world, row)] },
    { asked: true, alone: row, ...(step !== undefined ? { from: { run, step } } : {}) },
  )
}

// One script at a time in a module, among the rows worked on their own.
const turns = new Map<string, Promise<unknown>>()
export function inTurn<T>(module: string, work: () => Promise<T>): Promise<T> {
  const mine = (turns.get(module) ?? Promise.resolve()).catch(() => undefined).then(work)
  turns.set(
    module,
    mine.catch(() => undefined),
  )
  return mine
}
