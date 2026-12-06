// An automation that makes a tab (tabs on every row, step 3, call 26): its file names the tab, which
// rows (every row the tab shows on, or those whose fields hold what `where` gives) and the pick
// (`last`: the newest its chooser offers). One run makes them row by row; a row whose maker read
// nothing that changed since its kept result is skipped (call 27). At its minutes it stops, says how
// far it got, and carries on from that row next time (G6, kept in the run's own data): no cap on
// rows. Each row's make is its own
// run under the automation's name, so Logs and Usage show it with the tab (call 29). The person is
// told how it went in one line.
import type { AutomationFrontMatter } from '@alpha/kit-sdk'
import { run as exec, json, newId, now } from '../../world/db.ts'
import { matching } from '../../world/tabs/reads.ts'
import { tabsOn } from '../../world/tabs/store.ts'
import type { Automation } from '../automations.ts'
import { choosersFor, type MadeOutcome, makeTab, tabDef } from '../tabs.ts'
import type { AutomationRunner } from './runner.ts'
import type { RunFor, RunOutcome, RunPlace } from './types.ts'

type Makes = NonNullable<AutomationFrontMatter['makes']>

export async function makeTabs(
  runner: AutomationRunner,
  automation: Automation,
  module: RunPlace,
  makes: Makes,
  minutes: number,
  who: RunFor = { user: null, turn: null },
  // a workflow's step: the run it belongs to, its name, and when the workflow's minutes end
  step: { parent?: string | null; name?: string | null; until?: number } = {},
): Promise<RunOutcome> {
  const world = runner.world
  const runId = newId('n')
  const until = step.until ?? Date.now() + minutes * 60_000
  exec(
    world.db,
    "INSERT INTO runs (id, automation_id, module_id, started_at, state, parent, step) VALUES (?, ?, ?, ?, 'running', ?, ?)",
    runId,
    automation.id,
    module.id,
    now(),
    step.parent ?? null,
    step.name ?? null,
  )
  const finish = (state: RunOutcome['state'], words: string, data: object): RunOutcome => {
    exec(
      world.db,
      'UPDATE runs SET ended_at = ?, state = ?, words = ?, data = ? WHERE id = ?',
      now(),
      state,
      words,
      json(data),
      runId,
    )
    if (state === 'ok' && !step.parent)
      exec(world.db, 'UPDATE automations SET last_run_at = ? WHERE id = ?', now(), automation.id)
    world.line({
      actor: { kind: 'automation', id: automation.name },
      kind: 'run_ended',
      words,
      data: { automation: automation.id, state },
      run: runId,
      module: module.id,
      user: who.user ?? null,
    })
    runner.notify()
    return { id: runId, state, words, result: data }
  }
  const tab = world.db
    .prepare('SELECT id FROM tabs WHERE module_id = ? AND key = ?')
    .get(module.id, makes.tab) as { id: string } | undefined
  const def = tab ? tabDef(world, tab.id) : null
  if (!def?.maker)
    return finish(
      'failed',
      `${automation.name} did not run: ${module.name} has no tab ${makes.tab} with a maker.`,
      {},
    )
  // the rows the tab shows on, in the table's order, from where the last run stopped
  const rows = (
    makes.where
      ? matching(world, { table: def.table_id, match: makes.where })
      : world.records.list(def.table_id)
  )
    .map((r) => r.id)
    .filter((id) => tabsOn(world, id).some((t) => t.id === def.id))
  // where its last run stopped, kept in that run (an automation's own cursor is its journal place)
  const last = world.db
    .prepare(
      "SELECT data FROM runs WHERE automation_id = ? AND id != ? AND ended_at IS NOT NULL AND coalesce(step, '') = ? ORDER BY started_at DESC LIMIT 1",
    )
    .get(automation.id, runId, step.name ?? '') as { data: string | null } | undefined
  const stopped = last?.data
    ? (JSON.parse(last.data) as { stoppedAt?: string | null }).stoppedAt
    : null
  const from = stopped ? rows.indexOf(stopped) + 1 : 0
  const todo = [...rows.slice(from), ...rows.slice(0, from)]
  const counts: Record<MadeOutcome, number> = { made: 0, unchanged: 0, failed: 0, cannot: 0 }
  let stoppedAt: string | null = null
  for (const [i, row] of todo.entries()) {
    if (Date.now() > until) {
      stoppedAt = todo[i - 1] ?? null
      break
    }
    // the chooser's pick: `last` is the newest it offers this row
    const offered = choosersFor(world, def, row, {})
    const asked = Object.fromEntries(
      Object.entries(makes.choice ?? {}).map(([k, v]) => [
        k,
        v === 'last' ? (offered.choosers.find((c) => c.key === k)?.options[0] ?? '') : v,
      ]),
    )
    counts[
      await makeTab(
        world,
        runner,
        def,
        row,
        asked,
        { user: who.user, automation: automation.name },
        {
          skipUnchanged: true,
        },
      )
    ]++
  }
  const done = counts.made + counts.unchanged + counts.failed + counts.cannot
  const words = [
    `made ${counts.made} of ${rows.length} ${def.title} tab${rows.length === 1 ? '' : 's'}`,
    counts.unchanged ? `${counts.unchanged} had not changed` : '',
    counts.failed ? `${counts.failed} could not be made` : '',
    counts.cannot ? `${counts.cannot} do not apply` : '',
    stoppedAt
      ? `stopped at ${minutes} minute${minutes === 1 ? '' : 's'} after ${done}; the rest next time`
      : '',
  ]
    .filter(Boolean)
    .join('; ')
  world.line({
    actor: { kind: 'automation', id: automation.name },
    kind: 'told',
    words: `${automation.name}: ${words[0]?.toUpperCase()}${words.slice(1)}.`,
    data: { automation: automation.name },
    run: runId,
    module: module.id,
    user: who.user ?? runner.owner,
  })
  return finish(counts.failed && !counts.made ? 'failed' : 'ok', `${automation.name}: ${words}.`, {
    ...counts,
    rows: rows.length,
    stoppedAt,
  })
}
