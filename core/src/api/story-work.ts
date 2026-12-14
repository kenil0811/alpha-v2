// What a module's workflows are doing at this moment, by the step they are at, for its story on Setup
// (ui-rules M11): read from the runs under way, the step's own or the one whose agent is at work. A run
// whose agent waits for the person is not at work: that is theirs.
import type { Automation } from '../modules/automations.ts'
import { countOf } from '../modules/runs/progress.ts'
import type { RunRowDb } from '../modules/runs/types.ts'
import { keptOf } from '../modules/runs/workflow.ts'
import { all, one, parse } from '../world/db.ts'
import type { World } from '../world/world.ts'
import type { StoryWork } from './module-story-types.ts'

export interface AtWork extends StoryWork {
  automation: string
  step: string | null // none: the run has not come to one yet
}

export function atWork(world: World, a: Automation): AtWork[] {
  const by = new Map<string, AtWork>()
  for (const run of all<RunRowDb>(
    world.db,
    "SELECT * FROM runs WHERE automation_id = ? AND parent IS NULL AND state = 'running' ORDER BY started_at",
    a.id,
  )) {
    const own = one<RunRowDb>(
      world.db,
      "SELECT * FROM runs WHERE parent = ? AND state = 'running' ORDER BY started_at DESC LIMIT 1",
      run.id,
    )
    const kept = keptOf(world, run.id)
    const task = own ? null : (kept.waiting?.task ?? null)
    if (task && world.tasks.get(task)?.state === 'waiting') continue
    const lone = a.steps.length === 1 ? (a.steps[0]?.name ?? null) : null
    const step =
      own?.step ?? run.step ?? lone ?? (task ? (a.steps[kept.at ?? 0]?.name ?? null) : null)
    const d = parse<{ alone?: string; on?: { row?: string } }>(run.data, {})
    const got = world.records.get(d.alone ?? d.on?.row ?? '')
    const at = by.get(step ?? '') ?? {
      automation: a.id,
      step,
      rows: [],
      done: null,
      next: 0,
      task: null,
    }
    if (got) at.rows.push(world.rowName(got.table, got.record.values) || 'a row')
    at.done ??= countOf(own?.id ?? run.id)
    at.task ??= task
    by.set(step ?? '', at)
  }
  const out = [...by.values()]
  // those that wait their turn come to its first step (rules W22)
  const next = Number(
    one<{ n: number }>(
      world.db,
      'SELECT count(*) AS n FROM rows_waiting WHERE automation_id = ?',
      a.id,
    )?.n ?? 0,
  )
  if (out[0] && next) out[0].next = next
  return out
}
