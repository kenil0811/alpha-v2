// A journey's steps on a module's workflow, as the person takes them in the window, through the
// window's own routes (the workflows design, step 2): Run now on it, a source switched off or on
// on its row, and a card answered on its own page; a step that starts a run ends when that run
// does, as the person watches it end.
import { z } from 'zod'
import type { buildServer } from '../api/server.ts'
import { automations } from '../modules/automations.ts'
import { askedOf } from '../modules/runs/asks.ts'
import { RUN_AGAIN } from '../modules/runs/index.ts'
import { one } from '../world/db.ts'
import type { World } from '../world/world.ts'
import { AS_WINDOW as HEADERS } from './headers.ts'

// Run now on the workflow whose name fits
export const RunWorkflow = z.object({ name: z.string() })
// a row of a table a workflow reads row by row, switched off or on from its menu, by its name
export const SwitchRow = z.object({ table: z.string(), row: z.string(), on: z.boolean() })
// the waiting card whose words fit, answered on its own page with this choice
// asks: the card of a row a workflow's step asks about (rules W17), whatever the row's name; its
// choice `yes` is that card's own yes, in the words its workflow gave it
export const CardAnswer = z.object({
  words: z.string(),
  choice: z.string(),
  asks: z.boolean().optional(),
})

export interface WorkflowStep {
  run_workflow?: z.infer<typeof RunWorkflow> | undefined
  switch_row?: z.infer<typeof SwitchRow> | undefined
  card?: z.infer<typeof CardAnswer> | undefined
}

export const isWorkflowStep = (s: WorkflowStep) => !!(s.run_workflow || s.switch_row || s.card)

type App = ReturnType<typeof buildServer>
type Took = { ok: boolean; what: string }

// The workflow's own run (never a step's) started since, once it has ended: its state and words.
async function runEnds(world: World, automation: string, since: string) {
  const ended = () =>
    one<{ state: string; words: string | null }>(
      world.db,
      "SELECT state, words FROM runs WHERE automation_id = ? AND parent IS NULL AND started_at >= ? AND state != 'running' ORDER BY started_at DESC LIMIT 1",
      automation,
      since,
    )
  // a run waiting on its agent's task goes on at the scheduler's next tick, the journey's next step
  const agentDone = () => {
    const r = one<{ task: string | null }>(
      world.db,
      "SELECT json_extract(data, '$.workflow.waiting.task') AS task FROM runs WHERE automation_id = ? AND parent IS NULL AND started_at >= ? AND state = 'running' LIMIT 1",
      automation,
      since,
    )
    const t = r?.task ? world.tasks.get(r.task) : undefined
    return !!t && t.state !== 'todo' && t.state !== 'doing'
  }
  const until = Date.now() + 10 * 60_000
  while (!ended() && !agentDone() && Date.now() < until)
    await new Promise((done) => setTimeout(done, 300))
  const run = ended()
  if (!run && agentDone()) return 'its agent is done'
  return run ? `${run.state}, ${run.words ?? ''}` : 'still running'
}

export async function workflowStep(app: App, world: World, step: WorkflowStep): Promise<Took> {
  const post = (url: string, payload: object) =>
    app.inject({ method: 'POST', url, headers: HEADERS, payload })
  if (step.run_workflow) {
    const name = step.run_workflow.name
    const a = automations(world).find((x) => x.module && new RegExp(name, 'i').test(x.name))
    if (!a) return { ok: false, what: `**No workflow named like /${name}/ to run.**` }
    const since = new Date().toISOString()
    const r = await post(`/api/automations/${a.id}/run`, {})
    const what = `Pressed Run now on ${a.name}`
    if (r.statusCode !== 200)
      return { ok: false, what: `**${what}: the window answered ${r.statusCode}:** ${r.body}` }
    return { ok: true, what: `${what}: ${await runEnds(world, a.id, since)}` }
  }
  if (step.switch_row) {
    const s = step.switch_row
    const t = world.shape.table(s.table)
    const row = t
      ? world.records.list(t.id).find((r) => world.rowName(t, r.values) === s.row)?.id
      : undefined
    if (!t || !row) return { ok: false, what: `**No row ${s.row} in ${s.table}.**` }
    const r = await post(`/api/rows/${row}/switch`, { on: s.on })
    const what = `Switched ${s.row} ${s.on ? 'on' : 'off'} in ${t.name}`
    return r.statusCode === 200
      ? { ok: true, what }
      : { ok: false, what: `**${what}: the window answered ${r.statusCode}:** ${r.body}` }
  }
  const c = step.card as z.infer<typeof CardAnswer>
  const card = world.cards
    .waiting()
    .find((x) => new RegExp(c.words, 'i').test(x.words) && (!c.asks || askedOf(x)))
  if (!card) return { ok: false, what: `**No waiting card reads /${c.words}/.**` }
  const choice = c.asks && c.choice === 'yes' ? (card.options[0] ?? 'Approve') : c.choice
  const since = new Date().toISOString()
  const r = await post(`/api/cards/${card.id}`, { answer: choice })
  const what = `Answered “${card.words}” with ${choice}, on its own page`
  if (r.statusCode !== 200)
    return { ok: false, what: `**${what}: the window answered ${r.statusCode}:** ${r.body}` }
  // a yes that runs a workflow again ends when that run does
  const automation =
    askedOf(card)?.automation ??
    (card.call?.tool === RUN_AGAIN ? (card.call.input as { automation?: string }).automation : null)
  return {
    ok: true,
    what: automation ? `${what}: ${await runEnds(world, automation, since)}` : what,
  }
}
