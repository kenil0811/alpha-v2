// The build tool (the Module builder redesign, step 3): a build on New module is held by two cards,
// the brief before anything is built (Build it) and Ready before anything runs (Turn it on). The
// walls that hold them are in modules/builds.ts.
import { z } from 'zod'
import { buildModules, openBrief, openReady } from '../../modules/builds.ts'
import { doesBehind } from '../../modules/does.ts'
import { automationTried } from '../../modules/tried.ts'
import { Refused } from '../../world/kinds.ts'
import type { ToolEntry } from '../registry.ts'
import type { Tooling } from './common.ts'
import { guard, ok, tool } from './common.ts'

// one short line, read at a glance, and at most a few short points more for whoever opens it
const Part = (what: string) =>
  z
    .object({
      line: z.string().describe(`${what}, in one short line`),
      more: z
        .array(z.string())
        .optional()
        .describe('A few short points more, only where they help'),
    })
    .optional()

const Brief = z.object({
  name: z.string().describe('What the module will be called, as the person will see it'),
  job: z.string().describe('The job, in the person’s own words, one short line'),
  checks: z
    .array(z.string())
    .describe(
      'How we’ll know it works: a few short lines, each one the build will prove, by a test the module keeps, a run on real data or a look at a page',
    ),
  steps: z
    .array(z.string())
    .describe(
      'What will be built, in order, each as the person will meet it (“a Report tab on each supplier”, “every morning at 7, read new invoices from your mail”)',
    ),
  keeps: Part('What it keeps'),
  does: Part('What it does by itself, and when'),
  see: Part('What they will see, and where'),
  needs: Part(
    'What it needs from them: a connection, a file, a sign-in, and whether it runs on their computer',
  ),
  asks_first: Part('What it asks them before it does'),
  found: Part(
    'What you found when you looked things up or opened their own items, and where (the addresses you read)',
  ),
  chose: Part('What you chose for them, and why'),
  know: z
    .array(
      z.object({
        what: z
          .string()
          .describe('What it is about, in a few words: who uses it, how it is done today…'),
        answer: z.string().describe('What you know, short'),
        from: z.enum(['you', 'found', 'assumed']).describe('Where it came from'),
      }),
    )
    .optional()
    .describe(
      'What you know before the brief: who uses it, how the work is done today, where the data is, how often, what they decide from it, what working looks like; each from the person (you), what you found, or assumed',
    ),
})

const Ready = z.object({
  not_done: z
    .string()
    .optional()
    .describe(
      'Only what you could not build or fix, and why; never what Turn it on will do (code says that)',
    ),
  built: z.array(z.string()).describe('What was built, each as the person will meet it'),
  checks: z
    .array(
      z.object({
        check: z.string().describe('A check of the brief, as it said it'),
        result: z
          .enum(['passed', 'failed', 'cannot prove'])
          .describe(
            'passed: proven (a test on made-up rows proves what the module does); cannot prove: only the real rows show it, once it is on (Turn it on runs it once at once); failed: fix it first, and only when you cannot, say why in not_done',
          ),
        how: z.string().describe('How it was proven, or why it could not be'),
      }),
    )
    .describe('Every check of the brief the person answered, each with its result'),
  needs: z
    .string()
    .optional()
    .describe('What it needs from them after it is on (never “press Turn it on”)'),
})

export function buildTools({ world, here, ctx }: Tooling): ToolEntry[] {
  return [
    tool(
      'build',
      [
        'A build on New module, in its own thread, is held by two cards. brief: before anything is built, what will be made, fitted to this module and read at a glance: always its name, the job in the person’s words, checks (how we’ll know it works, a few short lines) and steps (what will be built, as they will meet it); keeps, does, see, needs, asks_first, found and chose only where this module has something to say in them, each one short line with at most a few short points. Nothing of the module is made until the person answers it Build it; their own words change it, and the changed brief goes on a new card.',
        'ready: once it is built and proven, read at a glance, a short line each: what was not done and why, what was built, every check of the brief with its result (passed, failed or cannot prove) and how, and what it needs from them. Its automations stay paused until the person presses Turn it on.',
      ].join('\n'),
      {
        action: z.enum(['brief', 'ready']),
        brief: Brief.optional(),
        ready: Ready.optional(),
      },
      async (a) => {
        const c = ctx()
        // a step's words older than its script hold Ready (rules W9), read from the modules' history
        const behind =
          a.action === 'ready' ? await doesBehind(world, buildModules(world, c.turn)) : []
        return guard(() => {
          const by = { actor: c.actor, user: here.current.user.id }
          if (a.action === 'brief') {
            if (!a.brief) throw new Refused('Give the brief.')
            return ok(openBrief(world, c.turn, a.brief, by))
          }
          if (!a.ready) throw new Refused('Give what Ready says.')
          return ok(
            openReady(world, c.turn, a.ready, by, (id) => automationTried(world, id), behind),
          )
        })
      },
    ),
  ]
}
