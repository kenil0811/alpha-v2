// Who may change an agent (docs/rules.md G1, G2): a shipped agent, a kit's (the made-up kit in
// journeys/fixtures/kits/sourcing) or Alpha's own, tried through every way an agent is changed:
// the Chief of staff or a person, another agent, the agent itself, an automation kept for it, Undo in
// the window, a proposal from the window, and its source's update. What the firm wants of a kit's
// agent is its own How to work (rules build step 4, call 6). The ways are listed here; doors.ts
// lists ways into rows.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { config } from '../config.ts'
import { makeAutomation } from '../modules/agent-automations.ts'
import { instructionsOf, keepAgent, keepAgentFile, removeAgent } from '../modules/agents.ts'
import { install, update } from '../modules/kits/index.ts'
import { AutomationRunner } from '../modules/runs/runner.ts'
import {
  ALPHA,
  BUILDER_KEY,
  firmInstructions,
  keepAlphaAgents,
  kitInstructions,
  takeInstructions,
} from '../modules/shipped.ts'
import { Refused } from '../world/kinds.ts'
import { rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

const KITS = join(import.meta.dirname, '..', '..', '..', 'journeys', 'fixtures', 'kits')

const person = (w: RuleWorld) => ({
  actor: { kind: 'person' as const, id: w.user.id },
  user: w.user.id,
})

async function sourcing(w: RuleWorld): Promise<string> {
  await install(w.world, join(KITS, 'sourcing'), person(w))
  return w.world.agents.byName('Sourcer')?.id as string
}

// refused in words that name where it comes from
async function refused(go: () => Promise<unknown>, source: RegExp): Promise<boolean> {
  try {
    await go()
    return false
  } catch (err) {
    return err instanceof Refused && source.test(err.message)
  }
}

rule(
  'G1',
  'an agent that shipped changes only with its source; what the firm wants of a kit’s agent is its own How to work',
  {
    cases: {
      'the Chief of staff or a person: a kit agent’s instructions and title are refused, its own How to work kept':
        async (w) => {
          const id = await sourcing(w)
          const was = instructionsOf(w.world, id)
          const line = w.world.how.keep('Look in Ohio first.', { agent: id }, person(w))
          return (
            (await refused(
              () =>
                keepAgent(w.world, 'Sourcer', { instructions: 'Look in Ohio.' }, person(w), null),
              /Sourcing.*How to work/s,
            )) &&
            (await refused(
              () => keepAgent(w.world, 'Sourcer', { title: 'Finds farms' }, person(w), null),
              /Sourcing/,
            )) &&
            instructionsOf(w.world, id) === was &&
            w.world.how.list({ agent: id }).some((l) => l.id === line.id)
          )
        },
      'the agent itself: its instructions, its title and its skills are refused': async (w) => {
        const id = await sourcing(w)
        const skill = '---\nname: x\ndescription: y\n---\nDo it.'
        return (
          (await refused(
            () => keepAgent(w.world, 'Sourcer', { instructions: 'Look anywhere.' }, person(w), id),
            /Sourcing/,
          )) &&
          (await refused(
            () => keepAgent(w.world, 'Sourcer', { title: 'Something else' }, person(w), id),
            /Sourcing/,
          )) &&
          (await refused(
            () => keepAgentFile(w.world, 'Sourcer', 'skills/x/SKILL.md', skill, person(w), id),
            /Sourcing/,
          ))
        )
      },
      'another agent: refused': async (w) => {
        await sourcing(w)
        await keepAgent(
          w.world,
          'Scout',
          { title: 'Scouts', description: 'Looks around.', instructions: 'Look around.' },
          person(w),
          null,
        )
        const scout = w.world.agents.byName('Scout')?.id as string
        return refused(
          () => keepAgent(w.world, 'Sourcer', { instructions: 'x' }, person(w), scout),
          /Sourcing/,
        )
      },
      'an automation kept for it: refused': async (w) => {
        const id = await sourcing(w)
        const runner = new AutomationRunner(w.world, () => ({}) as BrowserEngine)
        return refused(
          () =>
            makeAutomation(
              w.world,
              runner,
              id,
              { name: 'Daily', when: { every: 'day', at: '09:00' }, what: 'Look.' },
              person(w),
            ),
          /Sourcing/,
        )
      },
      'Undo in the window: a skill refused, naming the kit': async (w) => {
        const id = await sourcing(w)
        const r = await w.post(`/api/agents/${id}/undo`, {
          commit: 'HEAD',
          path: 'skills/x/SKILL.md',
        })
        return r.status === 409 && /Sourcing/.test(String(r.body.problem))
      },
      'Alpha’s own agent’s instructions proposed in the window: refused before anything is sent':
        async (w) => {
          await keepAlphaAgents(w.world, person(w))
          const builder = w.world.agents.shipped(ALPHA, BUILDER_KEY)
          if (!builder) return false
          const r = await w.post(`/api/agents/${builder.id}/propose`, { instructions: 'x' })
          return (
            r.status === 409 &&
            /Alpha/.test(String(r.body.problem)) &&
            w.world.lines({ kinds: ['said'] }).length === 0
          )
        },
      'its source: the kit’s update changes it': async (w) => {
        const id = await sourcing(w)
        await update(w.world, 'Sourcing', join(KITS, 'sourcing-2'), person(w))
        return /Texas/.test(instructionsOf(w.world, id))
      },
      'Alpha’s own Module builder: refused for everyone but Alpha': async (w) => {
        await keepAlphaAgents(w.world, person(w))
        const builder = w.world.agents.shipped(ALPHA, BUILDER_KEY)
        return (
          !!builder &&
          refused(
            () => keepAgent(w.world, builder.name, { instructions: 'x' }, person(w), null),
            /Alpha/,
          )
        )
      },
    },
  },
)

rule('G2', 'an update keeps what is the firm’s, and a deleted shipped agent stays deleted', {
  cases: {
    'its memories, its own files, its own How to work and the model picked stay through an update':
      async (w) => {
        const id = await sourcing(w)
        w.world.memories.save({
          learnedBy: id,
          user: null,
          text: 'We never contact firms under 2 million.',
          essential: true,
          origin: 'person',
          saidBy: w.user.id,
          turn: null,
        })
        const model = config.models().agents.at(-1) as string
        await w.post(`/api/agents/${id}/model`, { model })
        await keepAgentFile(w.world, 'Sourcer', 'files/leads.md', '# Leads\n', person(w), id)
        w.world.how.keep('Write to brokers in a short paragraph.', { agent: id }, person(w))
        await update(w.world, 'Sourcing', join(KITS, 'sourcing-2'), person(w))
        await update(w.world, 'Sourcing', join(KITS, 'sourcing-3'), person(w))
        const files = (await w.get(`/api/agents/${id}`)).body.files as string[]
        return (
          w.world.memories
            .list({ agent: id, user: w.user.id })
            .some((m) => /2 million/.test(m.text)) &&
          w.world.agents.get(id)?.model === model &&
          files.includes('leads.md') &&
          w.world.how.list({ agent: id }).some((l) => /short paragraph/.test(l.words)) &&
          /Florida/.test(instructionsOf(w.world, id))
        )
      },
    'instructions the firm changed before stay on a kit before api 4, and go back to the kit on api 4, the firm’s beside':
      async (w) => {
        const id = await sourcing(w)
        // the firm's own, as they were made before step 4 (G1 of 25 Nov)
        const agent = w.world.agents.get(id)
        if (!agent) return false
        takeInstructions(w.world, agent)
        writeFileSync(join(w.world.agents.dirOf(id), 'AGENT.md'), 'Look in Ohio.\n')
        await update(w.world, 'Sourcing', join(KITS, 'sourcing-2'), person(w))
        const stayed =
          instructionsOf(w.world, id) === 'Look in Ohio.' &&
          /Texas/.test(kitInstructions(w.world, id) ?? '')
        const r = await update(w.world, 'Sourcing', join(KITS, 'sourcing-3'), person(w))
        const task = r.tasks[0] ? w.world.tasks.get(r.tasks[0]) : undefined
        return (
          stayed &&
          /Florida/.test(instructionsOf(w.world, id)) &&
          kitInstructions(w.world, id) === null &&
          firmInstructions(w.world, id) === 'Look in Ohio.' &&
          task?.owner?.id === 'chief' &&
          /How to work/.test(task.title) &&
          /Look in Ohio/.test(task.notes ?? '')
        )
      },
    'a kit’s agent the firm deleted does not come back with its update': async (w) => {
      const id = await sourcing(w)
      removeAgent(w.world, id, person(w))
      await update(w.world, 'Sourcing', join(KITS, 'sourcing-2'), person(w))
      return !w.world.agents.byName('Sourcer')
    },
    'Alpha’s own agent the firm deleted does not come back at the next start': async (w) => {
      await keepAlphaAgents(w.world, person(w))
      const builder = w.world.agents.shipped(ALPHA, BUILDER_KEY)
      if (!builder) return false
      removeAgent(w.world, builder.id, person(w))
      await keepAlphaAgents(w.world, person(w))
      return !w.world.agents.shipped(ALPHA, BUILDER_KEY)
    },
  },
})
