import { Trigger, triggersOf } from '@alpha/kit-sdk'
import { z } from 'zod'
import {
  changeAutomation,
  makeAutomation,
  removeAutomation,
} from '../../modules/agent-automations.ts'
import {
  type Automation,
  agentName,
  automations,
  nextRun,
  scriptOfOne,
  setAutomationAgent,
  whenWords,
} from '../../modules/automations.ts'
import type { AutomationRunner } from '../../modules/runs/index.ts'
import { changeStart } from '../../modules/workflow-start.ts'
import { CHIEF } from '../../world/agents/index.ts'
import { Refused } from '../../world/kinds.ts'
import type { World } from '../../world/world.ts'
import type { AgentAutomationView } from '../agent-types.ts'
import type { Ctx } from '../ctx.ts'

// how a woken agent's task went, in the one set of state words (the UI review, row 5)
const HOW_IT_WENT: Record<string, string> = {
  todo: 'Waiting',
  doing: 'In progress',
  waiting: 'Needs you',
  done: 'Done',
  dropped: 'Done, nothing to report',
}

export function automationOut(
  world: World,
  runner: AutomationRunner | undefined,
  s: Automation,
): AgentAutomationView {
  const place = runner?.placeOf(s)
  const file = runner && place ? runner.fileOf(s.id, place) : null
  const rows = runner?.runsOf(s.id, 30) ?? []
  const list = triggersOf(s.trigger)
  const first = list[0]
  const agent = s.agent as string
  return {
    id: s.id,
    name: s.name,
    state: s.state,
    what: file?.brief ?? '',
    when: whenWords(s.trigger),
    every:
      list.length === 1 && first && 'every' in first
        ? { every: first.every, at: first.at ?? null }
        : null,
    hasCheck: !!scriptOfOne(s),
    next:
      s.state === 'on'
        ? (nextRun(s.trigger, s.lastRunAt, Date.now())?.toISOString() ?? null)
        : null,
    lastRunAt: s.lastRunAt,
    running: rows.some((r) => r.state === 'running') || !!world.tasks.openOfAutomation(s.id),
    agent: { id: agent, name: agentName(world, agent) },
    for: s.module === null && s.by ? (world.user(s.by)?.name ?? null) : null,
    runs: rows.map((r) => {
      const task = r.task ? world.tasks.get(r.task) : undefined
      return {
        id: r.id,
        at: r.startedAt,
        words: task
          ? (HOW_IT_WENT[task.state] ?? task.state)
          : r.quiet
            ? 'Nothing new'
            : (r.words ?? ''),
        task: r.task,
        usd: r.task ? world.spend.ofTask(r.task) : null,
      }
    }),
  }
}

const Def = z.object({
  name: z.string().optional(),
  what: z.string().optional(),
  when: Trigger.optional(),
})

export function registerAutomations(ctx: Ctx): void {
  const { app, world, engine, user, live, asPerson } = ctx
  const hands = () => {
    const r = engine.hands?.runner
    if (!r) throw new Refused('Automations are not set up here.')
    return r
  }
  const agentsOwn = (id: string): Automation => {
    const s = automations(world).find((x) => x.id === id && x.module === null)
    if (!s) throw new Refused('That automation is not there.', 'gone')
    return s
  }

  app.get('/api/automations/:id', async (req): Promise<AgentAutomationView> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    return automationOut(world, engine.hands?.runner, agentsOwn(id))
  })

  // How a time reads, and when it would next come, before it is saved.
  app.post('/api/automations/when', async (req) => {
    const { when } = z.object({ when: Trigger }).parse(req.body)
    return {
      words: whenWords(when),
      next: nextRun(when, new Date().toISOString(), Date.now())?.toISOString() ?? null,
    }
  })

  app.post('/api/agents/:id/automations', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    if (id !== CHIEF && !world.agents.get(id)) throw new Refused('That agent is not there.', 'gone')
    const made = await makeAutomation(world, hands(), id, Def.parse(req.body), asPerson)
    live()
    return made
  })

  // An agent's routine, changed on its page; a module's workflow, its start changed in place
  app.post('/api/automations/:id/change', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const def = Def.parse(req.body)
    const workflow = automations(world).find((x) => x.id === id && x.module !== null)
    if (workflow && (!def.when || def.name !== undefined || def.what !== undefined))
      throw new Refused(
        `${workflow.name}'s start changes here; its name and what it does, by asking Alpha.`,
      )
    const done =
      workflow && def.when
        ? await changeStart(world, workflow, def.when, asPerson)
        : await changeAutomation(world, hands(), agentsOwn(id), def, asPerson)
    live()
    return done
  })

  app.post('/api/automations/:id/remove', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    await removeAutomation(world, agentsOwn(id), asPerson)
    live()
    return { ok: true }
  })

  // Which agent a module's automation wakes.
  app.post('/api/automations/:id/agent', async (req) => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const { agent } = z.object({ agent: z.string() }).parse(req.body)
    setAutomationAgent(world, id, agent, user.id)
    live()
    return { ok: true }
  })
}
