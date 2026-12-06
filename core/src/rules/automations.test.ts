// An agent's automations (docs/rules.md, R7): a check only looks, and a scheduled run cannot grow its
// own work.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { automationTools } from '../engine/tools/automation.ts'
import type { Tooling } from '../engine/tools/common.ts'
import { makeAutomation } from '../modules/agent-automations.ts'
import { agentAutomations, automations, syncAutomations } from '../modules/automations.ts'
import { AutomationRunner } from '../modules/runs/index.ts'
import { rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

const DAILY = { every: 'day', at: '08:00' } as const

function agentIn(w: RuleWorld): string {
  return w.world.agents.add({
    id: 'ag_rule',
    name: 'Scout',
    title: 'Finds things',
    description: 'Looks things up.',
    model: null,
    madeBy: w.user.id,
  }).id
}

const runnerIn = (w: RuleWorld) =>
  new AutomationRunner(w.world, () => ({}) as unknown as BrowserEngine, { owner: w.user.id })

const person = (w: RuleWorld) => ({
  actor: { kind: 'person' as const, id: w.user.id },
  user: w.user.id,
})

rule('R7', 'an agent’s check only looks, and a scheduled run cannot make or change an automation', {
  cases: {
    'a check cannot write to a table': async (w) => {
      const said = await makeAutomation(
        w.world,
        runnerIn(w),
        agentIn(w),
        {
          name: 'Writes',
          when: DAILY,
          what: 'x',
          check: `export default async function (alpha) {
            await alpha.rows.land('Orders', [])
            return { wake: false }
          }`,
        },
        person(w),
      ).then(
        () => 'kept',
        (err: Error) => err.message,
      )
      return said.includes('A check only looks')
    },
    'a module’s automation that wakes an agent runs a check that cannot write either': async (
      w,
    ) => {
      const m = w.world.shape.module('Bakery')
      if (!m) return false
      mkdirSync(join(m.dir, 'scripts', 'watch'), { recursive: true })
      writeFileSync(
        join(m.dir, 'scripts', 'watch', 'check.js'),
        "export default async (alpha) => { await alpha.rows.land('Orders', []); return { wake: false } }\n",
      )
      writeFileSync(
        join(m.dir, 'workflows', 'watch.md'),
        '---\nname: Watch\ntrigger: { changes: Orders }\nsteps:\n  - name: Watch\n    does: Looks.\n    runs: { script: scripts/watch/check.js }\n    wakes: true\n---\nLooks.\n',
      )
      syncAutomations(w.world, m, 'on')
      const s = automations(w.world, m.id).find((x) => x.name === 'Watch')
      if (!s) return false
      const out = await runnerIn(w).runAutomation(
        s,
        { user: w.user.id, turn: null },
        {},
        { asked: true },
      )
      return out.state === 'failed' && /A check only looks/.test(out.words ?? '')
    },
    'a scheduled run cannot make an automation': async (w) => {
      const agent = agentIn(w)
      const task = w.world.tasks.add(
        { title: 'A run', owner: { kind: 'alpha', id: agent } },
        person(w),
      )
      w.world.tasks.markScheduled(task.id, 'sch_1', 'do it')
      const tool = automationTools({
        world: w.world,
        hands: { runner: runnerIn(w) },
        here: {
          current: { user: w.user, turn: `task:${task.id}:1`, said: null, message: '', agent },
          fromSubagent: false,
          touched: new Set<string>(),
          afterTurn: [],
        },
        ctx: () => ({
          actor: { kind: 'alpha', id: agent },
          user: w.user.id,
          turn: '1',
          said: null,
        }),
      } as unknown as Tooling).find((t) => t.name === 'automation')
      await tool?.handler({ action: 'make', name: 'More', when: DAILY, what: 'x' })
      return agentAutomations(w.world, agent).length === 0
    },
  },
})
