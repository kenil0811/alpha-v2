// The automation tools: an agent's standing work, on a clock or when something changes, and the way
// a scheduled run says it has nothing to tell.
import { Trigger } from '@alpha/kit-sdk'
import { z } from 'zod'
import {
  changeAutomation,
  makeAutomation,
  removeAutomation,
} from '../../modules/agent-automations.ts'
import {
  type Automation,
  agentAutomations,
  nextRun,
  scriptOfOne,
  setAutomationState,
  whenWords,
} from '../../modules/automations.ts'
import { CHIEF } from '../../world/agents/index.ts'
import { Refused } from '../../world/kinds.ts'
import { taskOfTurn } from '../../world/tasks/index.ts'
import type { ToolEntry } from '../registry.ts'
import type { Tooling } from './common.ts'
import { guard, guardAsync, ok, tool } from './common.ts'

export function automationTools({ world, here, hands, ctx }: Tooling): ToolEntry[] {
  const agentOf = (name?: string): string => {
    if (!name?.trim()) return here.current.agent ?? CHIEF
    if (/^chief( of staff)?$/i.test(name.trim())) return CHIEF
    const a = world.agents.byName(name.trim())
    if (!a) throw new Refused(`There is no agent called ${name}.`)
    return a.id
  }
  const scheduledRun = () => {
    const task = taskOfTurn(here.current.turn)
    return task && world.tasks.get(task)?.automation ? task : null
  }
  const shown = (s: Automation) => ({
    name: s.name,
    state: s.state,
    when: whenWords(s.trigger),
    next: nextRun(s.trigger, s.lastRunAt, Date.now())?.toISOString() ?? null,
    last_ran: s.lastRunAt,
    has_check: !!scriptOfOne(s),
  })
  return [
    tool(
      'automation',
      [
        'Standing work for an agent: it runs by itself on a clock or when something changes. A task is one piece of work someone will want to see on the board, even if it repeats; an automation is for watching and routines.',
        'Actions: make (name, when, what, and check when the job is watching something), change (name, then what changes), pause, resume, remove, list. It is your own unless you name another agent. A module’s standing work is a workflow instead, a file: write workflows/<name>.md with keep.',
        "when: one of the triggers its input gives, each with its words (on a clock, on a pattern, when a row changes, when a document is filed), in the person's own time; guide (about: agents) says more.",
        'what: what to do at each run, written for yourself with no memory of this conversation.',
        "check: plain JavaScript that looks first, so you wake only when there is something to do. It costs nothing to run: `export default async function (alpha) { ...; return { wake: false } }`, or `return { wake: true, found: ... }` with what you will need. alpha.input.lastRun is when it last ran. It can read (alpha.rows.list, alpha.documents.list, alpha.people.list, alpha.journal.list, alpha.browser.open, alpha.browser.extract) and keep files in its own folder to remember what it saw, and it cannot write, draft, send or use the model. A new site waits on the person's yes. It is tried once when you make it, and you see what it returned. A job with no check wakes you every time, which suits a daily briefing and not a frequent watch.",
      ].join('\n'),
      {
        action: z.enum(['make', 'change', 'pause', 'resume', 'remove', 'list']),
        name: z.string().optional(),
        new_name: z.string().optional(),
        agent: z.string().optional(),
        when: Trigger.optional(),
        what: z.string().optional(),
        check: z.string().nullable().optional(),
      },
      async (a) =>
        guardAsync(async () => {
          const runner = hands?.runner
          if (!runner) throw new Refused('Automations are not set up here.')
          if (a.action === 'list') {
            const list = agentAutomations(world, agentOf(a.agent))
            return ok(list.length ? list.map(shown) : 'No automations yet.')
          }
          if (scheduledRun())
            throw new Refused(
              'A scheduled run cannot make or change automations. Say in your report what you would change.',
            )
          const agent = agentOf(a.agent)
          if (here.current.agent && agent !== here.current.agent)
            throw new Refused('Only the Chief of staff keeps automations for another agent.')
          if (a.action === 'make')
            return ok(
              await makeAutomation(
                world,
                runner,
                agent,
                { name: a.name, when: a.when, what: a.what, check: a.check },
                ctx(),
              ),
            )
          const s = agentAutomations(world, agent).find(
            (x) => x.name.toLowerCase() === a.name?.trim().toLowerCase(),
          )
          if (!s) throw new Refused(`There is no automation called ${a.name}.`)
          if (a.action === 'pause' || a.action === 'resume') {
            setAutomationState(
              world,
              s.id,
              a.action === 'pause' ? 'paused' : 'on',
              here.current.user.id,
            )
            return ok(`${s.name} is ${a.action === 'pause' ? 'paused' : 'on'}.`)
          }
          if (a.action === 'remove') {
            await removeAutomation(world, s, ctx())
            return ok(`${s.name} is removed.`)
          }
          return ok(
            await changeAutomation(
              world,
              runner,
              s,
              { name: a.new_name, when: a.when, what: a.what, check: a.check },
              ctx(),
            ),
          )
        }),
    ),
    tool(
      'nothing_to_report',
      'Only in a scheduled run: there is nothing worth telling the person this time. The run closes without a notice, and its history keeps it.',
      {},
      async () =>
        guard(() => {
          const task = scheduledRun()
          if (!task) throw new Refused('Only a scheduled run can have nothing to report.')
          here.bus?.quietTask?.(task)
          return ok('Noted. That finishes this run: end your turn now and write nothing more.')
        }),
      { alwaysLoad: true },
    ),
  ]
}
