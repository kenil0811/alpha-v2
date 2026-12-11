// A build's draft (the core plan, B1 to B4; Kenil's yes, 10 Dec): a new module is written whole, as
// a kit, in a folder of its own under the firm's data, and the firm's world changes only at the
// person's Turn it on. The builder writes its files there as a developer writes a kit; one check
// gives every problem at once (the kit check, what would clash with this Alpha, and its tests);
// a try makes the draft in a world of its own, as a module's try always has; Turn it on installs
// it the way a kit is installed and leaves it a module made here, open to change like any other.
// A build with no draft folder (a change to a module that is there, or one begun before drafts)
// goes the way builds went: through the doors, on the module itself.
import { createHash } from 'node:crypto'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { API_VERSIONS_SERVED, checkKit, type KitManifest, Manifest } from '@alpha/kit-sdk'
import { parse, stringify } from 'yaml'
import { config } from '../config.ts'
import { all, run } from '../world/db.ts'
import { Refused } from '../world/kinds.ts'
import type { Module, WriteCtx } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import { type AutomationFile, automations, parseAutomation } from './automations.ts'
import { install, textsOf } from './kits/install.ts'
import { installedKits, readKit } from './kits/read.ts'
import { landSetup } from './kits/shape.ts'
import { FIRST_VERSION } from './makekit.ts'
import { codeHash, scriptFolder } from './tried.ts'

// Where a build's draft is: a folder named for its task.
export const draftDir = (world: World, task: string): string => join(world.paths.drafts, task)

// Whether a build works in a draft: its folder is there.
export const hasDraft = (world: World, task: string): boolean => existsSync(draftDir(world, task))

// A build's draft, begun at its Build it: a kit of its name with nothing in it yet.
export function startDraft(world: World, task: string, name: string): string {
  const dir = draftDir(world, task)
  if (existsSync(dir)) return dir
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    join(dir, 'module.yaml'),
    stringify({ name, version: FIRST_VERSION, api: API_VERSIONS_SERVED.at(-1), tables: [] }),
  )
  writeFileSync(join(dir, 'NOTES.md'), `# ${name}\n`)
  return dir
}

// A build deleted, or turned on: its draft goes, and the pages its tries kept with it.
export const dropDraft = (world: World, task: string): void => {
  seen.delete(task)
  rmSync(draftDir(world, task), { recursive: true, force: true })
  // and, for a change, what its copy was made from (draft-change.ts)
  rmSync(`${draftDir(world, task)}.base.json`, { force: true })
}

// The pages a build's tries read live, kept for that build's later tries (config/limits.yaml,
// try_pages_minutes): trying a reader again, or the whole workflow after its steps, uses the page
// it already read rather than reading the site anew at a person's pace. A read that failed is
// never kept, and the first real run, at Turn it on, reads everything anew.
const seen = new Map<string, Map<string, { at: number; page: unknown }>>()

export async function readOnce<T>(
  task: string,
  key: string,
  read: () => Promise<T>,
): Promise<{ page: T; reused: boolean }> {
  const kept = seen.get(task) ?? new Map<string, { at: number; page: unknown }>()
  seen.set(task, kept)
  const was = kept.get(key)
  if (was && Date.now() - was.at < config.limits().try_pages_minutes * 60_000)
    return { page: structuredClone(was.page) as T, reused: true }
  const page = await read()
  kept.set(key, { at: Date.now(), page: structuredClone(page) })
  return { page, reused: false }
}

// The draft's module.yaml as the kit format reads it, or why it cannot be read.
export function draftManifest(dir: string): KitManifest | string {
  const file = join(dir, 'module.yaml')
  if (!existsSync(file)) return 'The draft has no module.yaml.'
  try {
    const parsed = Manifest.safeParse(parse(readFileSync(file, 'utf8')))
    return parsed.success ? parsed.data : 'Its module.yaml is not right: run the check.'
  } catch (err) {
    return `Its module.yaml is not YAML: ${err instanceof Error ? err.message : String(err)}`
  }
}

// The draft's workflows as their files say them, in the order of their files; one that cannot be
// read is left for the check to say.
export function draftFlows(dir: string): (AutomationFile & { file: string })[] {
  const at = join(dir, 'workflows')
  if (!existsSync(at)) return []
  return readdirSync(at)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .flatMap((f) => {
      try {
        const file = `workflows/${f}`
        return [{ ...parseAutomation(readFileSync(join(at, f), 'utf8'), file), file }]
      } catch {
        return []
      }
    })
}

// Every module here by the name a kit would use it by: the installed kits, and each module made
// here under the name its module.yaml gives it, so a draft may read their tables.
export function usableKits(world: World): { name: string; version: string; module: string }[] {
  const kits = installedKits(world)
  return world.shape.modules().map((m) => {
    const kit = kits.find((k) => k.module === m.id)
    if (kit) return { name: kit.kit, version: kit.version, module: m.id }
    let name = m.name
    try {
      const y = parse(readFileSync(join(m.dir, 'module.yaml'), 'utf8')) as { name?: unknown } | null
      name = String(y?.name ?? m.name)
    } catch {
      // a module with no file yet goes by its name
    }
    return { name, version: FIRST_VERSION, module: m.id }
  })
}

// What is wrong with the draft, every problem at once: the kit check a developer runs, then what
// would stop it going into this Alpha (a module or a table of a name that is taken here).
// `changing`: the module the draft is a changed copy of, whose own name and tables are its to keep.
export function draftProblems(world: World, dir: string, changing?: string | null): string[] {
  if (!existsSync(join(dir, 'module.yaml'))) return ['The draft has no module.yaml yet.']
  let problems: string[]
  try {
    problems = checkKit(dir, { kits: usableKits(world), models: config.models().agents })
  } catch (err) {
    return [err instanceof Error ? err.message : String(err)]
  }
  // a Never or an Ask first line holds only on the person's own Save (rules-and-boundaries)
  if (existsSync(join(dir, 'rules.yaml')))
    problems.push(
      'A build ships no rules.yaml: a Never or Ask first line is the person’s to Save. Say on Ready which you will propose, and put each on its Save card once the module is in.',
    )
  const m = draftManifest(dir)
  if (typeof m === 'string') return problems.length ? problems : [m]
  const named = world.shape.ownModule(m.name) ?? world.shape.module(m.title ?? m.name)
  if (named && named.id !== changing)
    problems.push(
      `There is already a module called ${m.title ?? m.name} here: give this one another name.`,
    )
  for (const t of m.tables) {
    const taken = world.shape.table(t.name)
    if (taken && taken.module.id !== changing)
      problems.push(
        `There is already a table called ${t.name} here, in ${taken.module.name}: a table's name is one module's. Name this one for what it holds here, or read that table (uses) if it is the same thing.`,
      )
  }
  return problems
}

// What the draft ships (its sources, its lines), landed in a try's world, so a try with no rows of
// its own for a table runs on what the module will start with: the run that will happen. A table
// the try gives rows for holds those alone. A test's case always gives every row it needs.
export function landShipped(world: World, module: Module, dir: string, given: string[]): void {
  const { manifest, setup } = readKit(dir)
  const but = new Set(given.map((t) => t.toLowerCase()))
  const ships = Object.fromEntries(
    Object.entries(setup).filter(([table]) => !but.has(table.toLowerCase())),
  )
  landSetup(world, module.id, ships, 'the draft', { actor: { kind: 'alpha' } }, () => true, {
    ...textsOf(manifest),
  })
}

// A copy of the draft to make a world from, so a try or a test never writes in the draft itself.
export function copyDraft(dir: string, into: string): string {
  mkdirSync(into, { recursive: true })
  cpSync(dir, into, {
    recursive: true,
    filter: (src) => !/(^|\/)(\.git|\.claude|\.DS_Store|node_modules)(\/|$)/.test(src),
  })
  return into
}

// A try of the draft's code that passed (rules D15, D17), noted on the firm's journal by its build:
// one script's folder, or a whole workflow from its first step to its last, as the code was then.
const asModule = (dir: string) => ({ dir }) as Module

// The scripts a workflow's steps run, in order, as its file names them.
export const scriptsOf = (a: AutomationFile): string[] =>
  a.steps.flatMap((s) => (s.runs ? [s.runs.script] : []))

export function flowHash(dir: string, a: AutomationFile): string {
  return createHash('sha256')
    .update(
      JSON.stringify(
        a.steps.map((s) => [
          s.name,
          s.runs ? codeHash(asModule(dir), s.runs.script) : null,
          s.wakes ?? null,
          s.makes ?? null,
        ]),
      ),
    )
    .digest('hex')
    .slice(0, 16)
}

export function noteDraftTried(
  world: World,
  task: string,
  dir: string,
  tried: { scripts: string[]; workflow?: string | undefined; whole: boolean },
): void {
  for (const script of tried.scripts) {
    const hash = codeHash(asModule(dir), script)
    if (hash)
      world.line({
        actor: { kind: 'alpha' },
        kind: 'tried',
        words: `Tried ${tried.workflow ?? script} from its draft, in a world of its own, on made-up rows: it worked.`,
        data: { build: task, script: scriptFolder(script), hash },
      })
  }
  const a = tried.workflow
    ? draftFlows(dir).find((x) => x.name.toLowerCase() === tried.workflow?.toLowerCase())
    : undefined
  if (a && tried.whole)
    world.line({
      actor: { kind: 'alpha' },
      kind: 'tried',
      words: `Tried ${a.name} from start to end from its draft, in a world of its own, on made-up rows: it worked.`,
      data: { build: task, workflow: a.file, hash: flowHash(dir, a) },
    })
}

const triedLines = (world: World, task: string) =>
  all<{ data: string }>(
    world.db,
    "SELECT data FROM journal WHERE kind = 'tried' AND json_extract(data, '$.build') = ? ORDER BY id DESC LIMIT 400",
    task,
  ).map((l) => JSON.parse(l.data) as { script?: string; workflow?: string; hash?: string })

// Whether a workflow of the draft, as its code is now, was tried from its first step to its last:
// one of a single step by its script's try, one that runs no script with nothing to try.
export function draftFlowTried(
  world: World,
  task: string,
  dir: string,
  a: AutomationFile & { file: string },
): boolean {
  const scripts = scriptsOf(a)
  if (!scripts.length) return true
  const lines = triedLines(world, task)
  if (a.steps.length > 1) {
    const hash = flowHash(dir, a)
    return lines.some((d) => d.workflow === a.file && d.hash === hash)
  }
  return scripts.every((s) => {
    const hash = codeHash(asModule(dir), s)
    return !!hash && lines.some((d) => d.script === scriptFolder(s) && d.hash === hash)
  })
}

// Turn it on: the draft goes in the way a kit is installed, and is then the firm's own module,
// made here: no kit's, so nothing of it waits on a maintainer or an update, and its lines are the
// firm's to change. Its workflows come in paused; the caller switches on those that were tried.
export async function installDraft(
  world: World,
  task: string,
  ctx: WriteCtx,
): Promise<{ module: Module; workflows: string[] }> {
  const dir = draftDir(world, task)
  const problems = draftProblems(world, dir)
  if (problems.length) throw new Refused(`The draft cannot go in yet: ${problems.join(' ')}`)
  const module = await install(world, dir, ctx, { kits: usableKits(world) })
  // made here, not a kit's: what an install keeps to tell a kit's files and rows from the firm's
  run(world.db, 'DELETE FROM kits WHERE module_id = ?', module.id)
  run(world.db, 'DELETE FROM module_files WHERE module_id = ?', module.id)
  run(
    world.db,
    'DELETE FROM kit_rows WHERE record_id IN (SELECT id FROM records WHERE table_id IN (SELECT id FROM tables WHERE module_id = ?))',
    module.id,
  )
  run(
    world.db,
    'UPDATE rules SET kit_module = NULL, kit_key = NULL WHERE kit_module = ?',
    module.id,
  )
  const made = world.shape.module(module.id) as Module
  // its own kind: the module's making is already journaled, by the build's turn (build-view.ts)
  world.line({
    actor: ctx.actor,
    kind: 'built',
    words: `${made.name} is in, made from its build: it is yours to change like any module made here.`,
    data: { module: made.id, build: task },
    user: ctx.user ?? null,
    module: made.id,
    turn: ctx.turn ?? null,
  })
  return { module: made, workflows: automations(world, made.id).map((a) => a.id) }
}

// The module a build's draft became at its Turn it on, while it is there.
export function builtFrom(world: World, task: string): string | null {
  const line = all<{ data: string }>(
    world.db,
    "SELECT data FROM journal WHERE kind = 'built' AND json_extract(data, '$.build') = ? ORDER BY id DESC LIMIT 1",
    task,
  )[0]
  const id = line ? (JSON.parse(line.data) as { module?: string }).module : undefined
  return id && world.shape.module(id) ? id : null
}

// A fix under way once the build is on (build-mend.ts): its draft is there again, a copy of the
// module it made; what was wrong, as the builder said it when it began the fix.
export function mendOf(world: World, task: string): { wrong: string } | null {
  if (!hasDraft(world, task) || !builtFrom(world, task)) return null
  const line = all<{ data: string }>(
    world.db,
    "SELECT data FROM journal WHERE kind = 'noted' AND json_extract(data, '$.build') = ? AND json_extract(data, '$.mend') IS NOT NULL ORDER BY id DESC LIMIT 1",
    task,
  )[0]
  const wrong = line ? (JSON.parse(line.data) as { mend?: string }).mend : undefined
  return { wrong: wrong || 'a fix' }
}

// The workflows a change added or changed, by their files, as its Turn it on noted them; none for
// a new module, whose workflows are all its build's.
export function builtFlows(world: World, task: string): string[] | null {
  const line = all<{ data: string }>(
    world.db,
    "SELECT data FROM journal WHERE kind = 'built' AND json_extract(data, '$.build') = ? ORDER BY id DESC LIMIT 1",
    task,
  )[0]
  return line ? ((JSON.parse(line.data) as { flows?: string[] }).flows ?? null) : null
}
