// The run tool: a try of a module's workflow or script, in a world of its own on made-up rows
// (modules/trial.ts), so building or changing a module never writes the person's rows (Kenil,
// 1 Dec); or, only on the person's own words asking for it now, a run in their world, waited for a
// short while (config/limits.yaml run_wait_seconds) and otherwise left to go on by itself.
import { z } from 'zod'
import { config } from '../../config.ts'
import { automations } from '../../modules/automations.ts'
import { draftManifest } from '../../modules/build-draft.ts'
import { draftOf } from '../../modules/builds.ts'
import type { AutomationRunner } from '../../modules/runs/index.ts'
import { tryDraft, tryModule } from '../../modules/trial.ts'
import { CHIEF } from '../../world/agents/index.ts'
import { Refused } from '../../world/kinds.ts'
import type { Module } from '../../world/shape/index.ts'
import type { ToolEntry } from '../registry.ts'
import type { Tooling } from './common.ts'
import { guardAsync, ok, tool } from './common.ts'
import { within } from './waiting.ts'

// The person's words, as they typed them this turn: a quote of three letters or more found in
// their message, however its spaces and quotes are written.
export function quoted(words: string | undefined, message: string | null): boolean {
  if (!words || !message) return false
  const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim()
  const w = norm(words)
  return w.length >= 3 && norm(message).includes(w)
}

const Rows = z.record(z.string(), z.array(z.record(z.string(), z.unknown())))

// Whether a name the builder gives is the draft's module: its kit name or the title it shows.
const sameName = (said: string, m: { name: string; title?: string | undefined }) =>
  [m.name, m.title ?? ''].some((n) => n.toLowerCase() === said.toLowerCase())

export function runTools({ world, here, hands }: Tooling): ToolEntry[] {
  return [
    tool(
      'run',
      [
        'Try a module’s workflow or script before saying it works. A try runs in a world of its own: the module’s tables and files with the made-up rows you give (rows: by table, values by field name, a relation by the name of a made-up row there), shaped like the person’s and never copies of them; on: the made-up row whose button to press, for a row’s button. It reads sites as the person’s site rules allow, or the pages you give (pages: by address), reads a connection only from answers you give (connections: connector, account, reads), sends nothing and asks the person nothing; it says what it left, what it would draft and what it would ask, and is thrown away. Nothing of a try is in the person’s rows, so there is never anything to tidy after it.',
        'A run in the person’s world happens only when they ask for it now in their own words (run it now, read them now): real: true, with asked_in quoting them. Its steps go to Logs and its outcome comes back when it ends within a short while; a longer one goes on by itself, and this says so.',
        "workflow: a workflow's name, run from its first step to its last and handed only what its own runs are (its steps' runs.input, a filed document, a row for a button, the made-up rows in the state it starts on), so the try proves the run that will happen; step: one step of it alone, by name, handed in input what the steps before it would hand it (rows, handed); script: its name (scripts/<name>/) or its path; input: what a script tried by name is handed.",
      ].join('\n'),
      {
        module: z.string(),
        workflow: z.string().optional(),
        step: z.string().optional(),
        script: z.string().optional(),
        input: z.record(z.string(), z.unknown()).optional(),
        rows: Rows.optional(),
        on: z.string().optional(),
        pages: z.record(z.string(), z.unknown()).optional(),
        connections: z
          .array(
            z.object({
              connector: z.string(),
              account: z.string(),
              reads: z.array(
                z.object({
                  read: z.string(),
                  input: z.record(z.string(), z.unknown()).optional(),
                  answer: z.unknown(),
                }),
              ),
            }),
          )
          .optional(),
        real: z.boolean().optional(),
        asked_in: z.string().optional(),
      },
      async (a) =>
        guardAsync(async () => {
          if (!hands) throw new Refused('Runs are not set up in this core.')
          const who = { user: here.current.user.id, turn: here.current.turn }
          // a build in its draft tries the draft: its module is not in the world yet
          const draft = draftOf(world, here.current.turn)
          const drafted = draft ? draftManifest(draft.dir) : null
          const module = world.shape.module(a.module)
          const ofDraft =
            draft &&
            (!module || (drafted && typeof drafted !== 'string' && sameName(a.module, drafted)))
          if (ofDraft && a.real)
            throw new Refused(
              'A build in its draft has nothing in the person’s world to run: try it (no real), on made-up rows. Its first real run is the one their Turn it on starts.',
            )
          if (!module && !ofDraft) throw new Refused(`There is no module called ${a.module}.`)
          if (!a.real) {
            const ask = {
              ...(a.workflow ? { automation: a.workflow } : {}),
              ...(a.step ? { step: a.step } : {}),
              ...(a.script ? { script: a.script } : {}),
              ...(a.input ? { input: a.input } : {}),
              ...(a.rows ? { rows: a.rows } : {}),
              ...(a.on ? { on: a.on } : {}),
              ...(a.pages ? { pages: a.pages } : {}),
              ...(a.connections ? { connections: a.connections } : {}),
            }
            const live = { browser: hands.browser, runner: hands.runner }
            const out =
              ofDraft && draft
                ? await tryDraft(
                    world,
                    {
                      task: draft.task,
                      dir: draft.dir,
                      name: a.module,
                      // its sites: those the person named or allowed its builder in this build
                      sites: {
                        id: null,
                        name: a.module,
                        dir: world.agents.dirOf(here.current.agent ?? CHIEF),
                      },
                    },
                    ask,
                    live,
                    who,
                  )
                : await tryModule(world, module as Module, ask, live, who)
            const result = JSON.stringify(out.result ?? null)
            return ok({
              tried:
                'in a world of its own, on made-up rows: nothing of it is in the person’s rows',
              ...out,
              result: result.length > 8000 ? `${result.slice(0, 8000)}…` : JSON.parse(result),
            })
          }
          if (!module) throw new Refused(`There is no module called ${a.module}.`)
          // a wall: the person's world is run in only on their own words, asking for it now
          if (here.fromSubagent || !quoted(a.asked_in, here.current.message))
            throw new Refused(
              'A run in the person’s world takes their own words asking for it now, quoted in asked_in. To see that it works, try it instead (no real), on made-up rows.',
            )
          // waited for a short while only: a long run goes on by itself and the turn is told so
          const wait = config.limits().run_wait_seconds
          let run: ReturnType<AutomationRunner['runScript']>
          let what: string
          let seconds: number
          if (a.workflow) {
            const automation = automations(world, module.id).find(
              (x) => x.name.toLowerCase() === a.workflow?.toLowerCase(),
            )
            if (!automation)
              throw new Refused(`${module.name} has no workflow called ${a.workflow}.`)
            run = hands.runner.runAutomation(automation, who, a.input ?? {}, { asked: true })
            what = automation.name
            seconds = wait.automation
          } else if (a.script) {
            const path = /^scripts\//.test(a.script)
              ? a.script
              : `scripts/${a.script.replace(/\/?(run\.js)?$/, '')}/run.js`
            run = hands.runner.runScript(
              module,
              path,
              a.input ?? {},
              `A run of ${a.script}`,
              null,
              who,
            )
            what = a.script
            seconds = wait.script
          } else throw new Refused('Give the workflow or the script to run.')
          const ended = await within(run, seconds)
          if (!ended.done)
            return ok({
              state: 'running',
              words: `${what} is still running and goes on by itself; this turn does not wait for it. Its steps are in Logs. Tell the person it is running, and do not run it again. When they ask how it went, read the newest run_ended line in the journal.`,
            })
          const out = ended.out
          const result = JSON.stringify(out.result ?? null)
          return ok({
            state: out.state,
            words: out.words,
            result: result.length > 8000 ? `${result.slice(0, 8000)}…` : JSON.parse(result),
          })
        }),
    ),
  ]
}
