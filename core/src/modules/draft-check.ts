// The one check of a build's draft (the core plan, B2): every problem the kit check finds and what
// would clash with this Alpha, then its own tests, each in a world of its own on its made-up rows,
// made the way a try makes the draft. A developer runs the same two things on a kit's folder
// (`pnpm kit check`, `pnpm kit test`). A draft with problems is not tested: it cannot be made.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Ask } from '../files/reading.ts'
import { World } from '../world/world.ts'
import { draftFlows, draftFlowTried, draftProblems, usableKits } from './build-draft.ts'
import { changeBase, flowAsBefore } from './draft-change.ts'
import { install } from './kits/install.ts'
import { kitTest } from './kittest.ts'
import { buildTogether, stageDraft } from './trial.ts'

// What putting the draft in would refuse that reading its files does not show (a list named as
// the table's own, a setup row for a field that is not there): the draft installed in a world of
// its own, the modules it reads made there first. Every problem the files show comes first.
export async function draftFaults(
  world: World,
  dir: string,
  changing?: string | null, // the module the draft is a changed copy of
): Promise<string[]> {
  const problems = draftProblems(world, dir, changing)
  if (problems.length) return problems
  const root = mkdtempSync(join(tmpdir(), 'alpha-draft-in-'))
  let dry: World | null = null
  try {
    const staged = stageDraft(world, dir, root)
    dry = await World.open(join(root, 'home', 'tenants', 't_dry'))
    const read = staged.order.slice(0, -1)
    if (read.length) await buildTogether(dry, read, read.at(-1) as string)
    await install(dry, staged.dir, { actor: { kind: 'alpha' } }, { kits: usableKits(world) })
    return []
  } catch (err) {
    return [`It could not be put in as it is: ${err instanceof Error ? err.message : String(err)}`]
  } finally {
    dry?.close()
    rmSync(root, { recursive: true, force: true })
  }
}

export interface DraftCheck {
  problems: string[]
  tests: { passed: string[]; failed: { name: string; why: string }[] } | null // none: not run
  untried: string[] // its workflows no try has run from start to end as their code is now
}

export async function checkDraft(
  world: World,
  task: string,
  dir: string,
  // the model a case's unrecorded answers are asked of once, then kept in the draft's case
  ask: Ask | null,
  only?: string,
): Promise<DraftCheck> {
  const problems = await draftFaults(world, dir, changeBase(world, task)?.module)
  // a workflow a change did not touch needs no new try
  const untried = draftFlows(dir)
    .filter((a) => !draftFlowTried(world, task, dir, a) && !flowAsBefore(world, task, a))
    .map((a) => a.name)
  if (problems.length || !existsSync(join(dir, 'tests'))) return { problems, tests: null, untried }
  const root = mkdtempSync(join(tmpdir(), 'alpha-draft-test-'))
  try {
    const staged = stageDraft(world, dir, root)
    const tests = await kitTest(staged.dir, {
      ...(ask ? { record: true, ask } : {}),
      ...(only ? { only } : {}),
      build: (w) => buildTogether(w, staged.order, staged.dir),
    }).catch((err) => ({
      passed: [],
      failed: [{ name: 'every test', why: err instanceof Error ? err.message : String(err) }],
    }))
    // a case whose answers were recorded now is kept so in the draft, to be replayed from then on
    for (const f of readdirSync(join(staged.dir, 'tests'))) {
      const now = readFileSync(join(staged.dir, 'tests', f), 'utf8')
      const own = join(dir, 'tests', f)
      if (existsSync(own) && readFileSync(own, 'utf8') !== now) writeFileSync(own, now)
    }
    return { problems, tests, untried }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}
