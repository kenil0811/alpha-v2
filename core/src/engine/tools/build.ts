// The build tool (the Module builder redesign, step 3): a build on New module is held by two cards,
// the brief before anything is built (Build it) and Ready before anything runs (Turn it on). The
// walls that hold them are in modules/builds.ts. A build that works in a draft checks the whole of
// it here, in one call (modules/draft-check.ts).
import { z } from 'zod'
import { openBrief } from '../../modules/build-brief.ts'
import { draftManifest } from '../../modules/build-draft.ts'
import { dropMend, startMend } from '../../modules/build-mend.ts'
import { openReady } from '../../modules/build-ready.ts'
import { buildOf, draftOf } from '../../modules/builds.ts'
import { checkDraft } from '../../modules/draft-check.ts'
import { keepCompared, owedLook } from '../../modules/first-look.ts'
import { keepsWords, wouldStart } from '../../modules/starts-keeping.ts'
import { Refused } from '../../world/kinds.ts'
import type { ToolEntry } from '../registry.ts'
import type { Tooling } from './common.ts'
import { guard, guardAsync, ok, tool } from './common.ts'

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
  see: Part('What they will see, and where'),
  needs: Part(
    'What it needs from them: a connection, a file, a sign-in, and whether it runs on their computer',
  ),
  asks_first: Part('What it asks them before it does'),
  found: Part(
    'What you found when you looked things up or opened their own items, and where (the addresses you read)',
  ),
  chose: Part('What you chose for them, and why'),
  leaves_out: Part(
    'What this will not do of what they asked for, or of what a file they gave says, each with why: what the file itself puts off (“not now”) among it. Always given when they gave a specification that this does not cover whole',
  ),
  workflows: z
    .array(
      z.object({
        name: z.string().describe('What it is called, as the person will see it (Find jobs)'),
        starts: z
          .string()
          .describe(
            'When it starts, in a few words (every morning at 7; when a job becomes Shortlisted; by a button on each job)',
          ),
        steps: z
          .array(
            z.object({
              name: z.string().describe('What the step is called (Source jobs)'),
              does: z
                .string()
                .describe('What it does, in one short sentence, as the person would say it'),
            }),
          )
          .describe('Its steps, in the order they run: one or many'),
        hands_on: z
          .string()
          .optional()
          .describe(
            'What it hands on and to what, in a few words (each shortlisted job starts Prepare an application)',
          ),
      }),
    )
    .optional()
    .describe(
      'What it does by itself: each workflow drawn as its steps, for the person to correct before anything is built; [] when nothing of it runs by itself. In a change, the workflows it adds or changes',
    ),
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
      'Only what you could not build or fix, and why (a test that still fails is one); never what Turn it on will do (code says that)',
    ),
  built: z.array(z.string()).describe('What was built, each as the person will meet it'),
  checks: z
    .array(
      z.object({
        check: z.string().describe('A check of the brief, as it said it'),
        test: z
          .string()
          .optional()
          .describe(
            'The test in the draft that proves it, by its name (tests/<name>.yaml): code runs it and writes passed or failed on the card',
          ),
        cannot: z
          .string()
          .optional()
          .describe(
            'Only where no test on made-up rows can show it: why, and where they will see it once it is on',
          ),
      }),
    )
    .describe('Every check of the brief the person answered, each with its test or why none can'),
  needs: z
    .string()
    .optional()
    .describe(
      'What it needs from them after it is on, and what comes in after their press (their own rows, the lines you will propose); never “press Turn it on”',
    ),
  real: z
    .array(
      z.object({
        source: z
          .string()
          .describe('A site or a connection the module reads, as module.yaml names it'),
        compared: z
          .string()
          .optional()
          .describe(
            'What you read of it for real in this build and compared, in a few words (3 jobs on its board, each with its page)',
          ),
        cannot: z
          .string()
          .optional()
          .describe('Only where you could not open it here: why (it needs their sign-in)'),
      }),
    )
    .optional()
    .describe(
      'Each source the module reads outside Alpha, read for real before Ready: a few real items compared with what your reading made of them, or why it could not be opened. Ready says which were not checked on real data',
    ),
})

const Compared = z
  .array(
    z.object({
      row: z.string().describe('The row, by the id it was given'),
      wrong: z
        .array(z.object({ field: z.string(), page_says: z.string() }))
        .optional()
        .describe('Each value that is not what its page says; none when all match'),
      cannot: z.string().optional().describe('Only where its page could not be opened: why'),
    }),
  )
  .describe('compared: each of the first real rows you were given, as its page showed it')

export function buildTools({ world, here, hands, connectors, ctx }: Tooling): ToolEntry[] {
  return [
    tool(
      'build',
      [
        'A build on New module, in its own thread, is held by two cards. brief: before anything is built, what will be made, fitted to this module and read at a glance: always its name, the job in the person’s words, checks (how we’ll know it works, a few short lines) and steps (what will be built, as they will meet it); workflows (what it does by itself, each workflow as its steps in order, or [] when nothing runs by itself); keeps, see, needs, asks_first, found, chose and leaves_out only where this module has something to say in them, each one short line with at most a few short points. Nothing of the module is made until the person answers it Build it; their own words change it, and the changed brief goes on a new card.',
        'ready: once it is built and the check finds nothing: what was built, what was not done and why, and for every check of the brief the test that proves it (test: its name) or why no test can (cannot). Code runs the draft’s tests and writes each result on the card, a failing one first, with what is in the module, what arrives with it and what Turn it on does. Each workflow is tried from start to end first (run, naming the workflow).',
        'mend: once the build is on, its module changes only on a copy, as a change does: say in one line what is wrong (wrong), or what the person asked for next, and the module is copied into the build’s draft for you to fix there; check, try and Ready again, with every check of the brief, and their Turn it on brings it in. The module runs as it is until then. drop_mend: the fix is dropped on the person’s word, its copy with it.',
        'compared: once it is on, the first rows its runs read off pages, each opened beside its page: what does not match, or why its page could not be opened. The build is not done before it.',
        'check: for a build in its draft, the whole draft at once, whenever you want: every problem the kit check finds (what `pnpm kit check` says of a kit) and what would clash with this Alpha, then its own tests (tests/<name>.yaml; test: one by name), each in a world of its own on its made-up rows, and which workflows no try has run from start to end yet. A draft with problems is not tested. Ready comes once the check finds no problem.',
      ].join('\n'),
      {
        action: z.enum(['brief', 'ready', 'check', 'mend', 'drop_mend', 'compared']),
        compared: Compared.optional(),
        brief: Brief.optional(),
        ready: Ready.optional(),
        test: z.string().optional(),
        wrong: z
          .string()
          .optional()
          .describe(
            'mend: what is wrong, or what they asked for next, in one line the person will read',
          ),
      },
      async (a) => {
        const c = ctx()
        const who = { actor: c.actor, user: here.current.user.id }
        if (a.action === 'mend')
          return guard(() => ok(startMend(world, c.turn, a.wrong ?? '', who)))
        if (a.action === 'drop_mend') return guard(() => ok(dropMend(world, c.turn, who)))
        if (a.action === 'compared')
          return guard(() => {
            const task = buildOf(world, c.turn)
            const owed = task ? owedLook(world, task) : null
            if (!owed || owed === 'waiting')
              throw new Refused('No real rows of this build wait to be compared with their pages.')
            return ok(keepCompared(world, owed, a.compared ?? [], who))
          })
        if (a.action === 'check')
          return guardAsync(async () => {
            const draft = draftOf(world, c.turn)
            if (!draft)
              throw new Refused(
                'check is for a build while it works in its draft. A module that is there is checked and tested with the module tool.',
              )
            const out = await checkDraft(
              world,
              draft.task,
              draft.dir,
              hands?.runner.ask ?? null,
              a.test,
            )
            return ok({
              draft: draft.dir,
              problems: out.problems.length ? out.problems : 'none',
              tests: out.tests
                ? {
                    passed: out.tests.passed,
                    failed: out.tests.failed.length ? out.tests.failed : 'none',
                  }
                : out.problems.length
                  ? 'not run: fix the problems first'
                  : 'none kept yet (tests/<name>.yaml)',
              ...(out.untried.length ? { not_tried_from_start_to_end: out.untried } : {}),
            })
          })
        // the draft checked just now: its problems, its tests as they ran, its untried workflows
        const drafted = a.action === 'ready' ? draftOf(world, c.turn) : null
        const checked = drafted
          ? await checkDraft(world, drafted.task, drafted.dir, hands?.runner.ask ?? null)
          : null
        return guard(() => {
          const by = { actor: c.actor, user: here.current.user.id }
          if (a.action === 'brief') {
            if (!a.brief) throw new Refused('Give the brief.')
            return ok(openBrief(world, c.turn, a.brief, by))
          }
          if (!a.ready) throw new Refused('Give what Ready says.')
          const m = drafted ? draftManifest(drafted.dir) : null
          const uses = m && typeof m !== 'string' ? m.uses : []
          const starts = wouldStart(connectors, world, uses).map(keepsWords)
          return ok(openReady(world, c.turn, a.ready, by, checked, starts))
        })
      },
    ),
  ]
}
