// Waiting for the person's turn to end: true once the engine says this person's turn is idle,
// false when a journey's step has waited its full time; and for an automation's Run now.
import { config } from '../config.ts'
import type { Engine } from '../engine/engine.ts'
import { agentAutomations, automations } from '../modules/automations.ts'
import type { AutomationRunner } from '../modules/runs/index.ts'
import { CHIEF } from '../world/agents/index.ts'
import type { User, World } from '../world/world.ts'

export function idleOf(
  engine: Engine,
  owner: string,
  limit: number,
): (user?: string) => Promise<boolean> {
  // the owner's turns unless a member's are named (a step said as them)
  return (user = owner) =>
    new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => {
        engine.events.off('event', on)
        resolve(false)
      }, limit)
      const on = (e: { type: string; user: string }) => {
        if (e.type === 'idle' && e.user === user) {
          clearTimeout(timer)
          engine.events.off('event', on)
          resolve(true)
        }
      }
      engine.events.on('event', on)
    })
}

// A task an agent was given ends: done, waiting on the person, or dropped, with what the agent
// said last; not ended when it waited the step's full minutes.
export async function taskEnds(
  world: World,
  id: string,
  minutes: number,
): Promise<{ ended: boolean; said: string }> {
  const until = Date.now() + minutes * 60_000
  while (Date.now() < until) {
    const t = world.tasks.get(id)
    if (!t || (t.state !== 'todo' && t.state !== 'doing')) {
      const line = world.lines({ turnPrefix: `task:${id}:`, kinds: ['replied'], limit: 400 }).at(-1)
      return { ended: true, said: line?.words ?? 'nothing' }
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  return { ended: false, said: '' }
}

// Run now on an agent's automation: its own routines, then the modules' automations that wake it. A
// automation that woke the agent ends the step when the task it gave has ended. What it did, in words.
export async function runNow(
  world: World,
  runner: AutomationRunner,
  user: User,
  n: { agent: string; name?: string | undefined },
  i: number,
): Promise<string> {
  const agent = world.agents.byName(n.agent)?.id ?? CHIEF
  const s = [
    ...agentAutomations(world, agent),
    ...automations(world).filter((x) => x.module && x.agent === agent),
  ].find((x) => !n.name || x.name === n.name)
  if (!s) throw new Error(`Step ${i + 1}: ${n.agent} has no automation ${n.name ?? ''}.`)
  const out = await runner.runAutomation(s, { user: user.id, turn: null }, {}, { asked: true })
  const what = `Pressed Run now on ${s.name}: ${out.words}`
  const task = (out.result as { task?: string } | null)?.task
  if (!task) return what
  const end = await taskEnds(world, task, config.limits().journey_step_minutes)
  return end.ended ? `${what} ${n.agent} said: “${end.said}”` : `${what}: **its task did not end.**`
}

// A boundary's words rewritten on its line, through the window's route, as the person types them:
// the Chief of staff is told, and the step waits for its turn to end.
export async function rewrite(
  world: World,
  app: { inject: (o: object) => Promise<{ statusCode: number; body: string }> },
  headers: Record<string, string>,
  r: { line: string; to: string },
  idle: () => Promise<boolean>,
): Promise<{ ok: boolean; what: string }> {
  const line = world.rules.list().find((x) => !x.offAt && new RegExp(r.line, 'i').test(x.words))
  if (!line) return { ok: false, what: `**No boundary reads /${r.line}/ to rewrite.**` }
  const turn = idle() // listening before the turn starts
  const out = await app.inject({
    method: 'POST',
    url: `/api/rules/${line.id}/words`,
    headers,
    payload: { words: r.to },
  })
  const what = `Rewrote “${line.words}” on its line as “${r.to}”`
  if (out.statusCode !== 200)
    return { ok: false, what: `${what}: **the window's route answered ${out.statusCode}.**` }
  return (await turn)
    ? { ok: true, what }
    : { ok: false, what: `${what}: **the turn did not end.**` }
}

// A line of a table written as text changed through the window's route, as the person does it on
// Setup: kept as it is read. What it did, with how it was read.
export async function rulesText(
  world: World,
  app: { inject: (o: object) => Promise<{ statusCode: number; body: string }> },
  headers: Record<string, string>,
  r: { table: string; line?: string | undefined; under?: string | undefined; to: string },
): Promise<{ ok: boolean; what: string }> {
  const t = world.shape.table(r.table)
  if (!t) return { ok: false, what: `**No table ${r.table}.**` }
  const line = r.line
    ? world.text.list(t.id).find((l) => new RegExp(r.line as string, 'i').test(l.words))
    : undefined
  if (r.line && !line) return { ok: false, what: `**No line of ${r.table} reads /${r.line}/.**` }
  const kept = await app.inject({
    method: 'POST',
    url: `/api/text/${t.id}/keep`,
    headers,
    payload: { key: line?.key ?? null, under: line?.under ?? r.under ?? null, words: r.to },
  })
  if (kept.statusCode !== 200)
    return {
      ok: false,
      what: `**Keeping “${r.to}” answered ${kept.statusCode}: ${kept.body.slice(0, 200)}**`,
    }
  const l = JSON.parse(kept.body) as { reading?: string | null; why?: string | null }
  return { ok: true, what: `Wrote “${r.to}” in ${r.table}: ${l.reading ?? l.why ?? 'kept'}` }
}

// A boundary switched off or on from its line, through the window's route, as the person does.
export async function switchLine(
  world: World,
  app: { inject: (o: object) => Promise<{ statusCode: number; body: string }> },
  headers: Record<string, string>,
  s: { line: string; on: boolean },
): Promise<{ ok: boolean; what: string }> {
  const r = world.rules.list().find((x) => new RegExp(s.line, 'i').test(x.words))
  if (!r) return { ok: false, what: `**No boundary reads /${s.line}/.**` }
  const out = await app.inject({
    method: 'POST',
    url: `/api/rules/${r.id}/${s.on ? 'on' : 'off'}`,
    headers,
  })
  if (out.statusCode !== 200)
    return {
      ok: false,
      what: `**Switching “${r.words}” answered ${out.statusCode}: ${out.body.slice(0, 200)}**`,
    }
  return { ok: true, what: `Switched ${s.on ? 'on' : 'off'}: ${r.words}` }
}

// Whether a run is under way: one that waits on its agent's task is not, as it goes on at a tick.
export const stillRunning = (world: World): boolean =>
  !!world.db
    .prepare(
      "SELECT 1 FROM runs WHERE state = 'running' AND (parent IS NOT NULL OR json_extract(coalesce(data, '{}'), '$.workflow.waiting') IS NULL)",
    )
    .get()
