// A change to a module that is there, made in a draft (the core plan, B1 and B4; Kenil's yes to
// the week 2 design, 10 Dec). At Build it the module is copied into the build's draft as a kit:
// its tables, lists and tabs as module.yaml says them now, and its files, never its rows. The
// builder changes the copy; the module runs as it is. Turn it on brings the change in: a file goes
// in only where the module's own is as it was when the copy was made (one changed meanwhile stays,
// and is named), tables and lists only where the draft changed them, the rows the change ships
// only where there is none of that key. Nothing of the person's is deleted: a field or a table the
// draft dropped stays with its rows.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { API_VERSIONS_SERVED, type KitManifest, Manifest } from '@alpha/kit-sdk'
import { parse, stringify } from 'yaml'
import { componentsUsedBy, takeKitComponents } from '../pages/components.ts'
import { tx } from '../world/db.ts'
import { Refused } from '../world/kinds.ts'
import { countChange, maintainerOf, refuseManaged } from '../world/maintained.ts'
import type { Module, WriteCtx } from '../world/shape/index.ts'
import { setBusinessCase } from '../world/shape/manifest.ts'
import { syncTabNeeds } from '../world/tabs/needs.ts'
import { syncAllTabs } from '../world/tabs/store.ts'
import type { World } from '../world/world.ts'
import { type AutomationFile, automations, syncAutomations } from './automations.ts'
import { draftDir, draftFlows, flowHash, scriptsOf, usableKits } from './build-draft.ts'
import { commitAll } from './git.ts'
import { takeUses, textsOf, updateSites } from './kits/install.ts'
import { readKit, sha, walk } from './kits/read.ts'
import { landSetup, placeModule, shapeTables, shapeViews } from './kits/shape.ts'
import { FIRST_VERSION, TAKEN } from './makekit.ts'
import { scriptFolder } from './tried.ts'

// What of a module's folder its copy takes: what a kit takes, its checks and the files its scripts
// read, and the standing work of a module from before workflows, so a rebuild can take it out.
const COPIED = [...TAKEN, 'automations', 'files', 'tests']
const skipped = (src: string) => /(^|\/)(\.git|\.claude|\.DS_Store|node_modules)(\/|$)/.test(src)

// The module as it was when its copy was made: what Turn it on compares with.
interface Base {
  module: string
  manifest: string // its module.yaml, as the copy began with it
  files: Record<string, string> // each file of the copy, by its hash
  flows: Record<string, string> // each workflow, by the hash of its steps and their code
}

const baseFile = (world: World, task: string) => `${draftDir(world, task)}.base.json`

export function changeBase(world: World, task: string): Base | null {
  const file = baseFile(world, task)
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Base) : null
}

// A change's draft and what it was copied from go together.
export const dropChange = (world: World, task: string): void =>
  rmSync(baseFile(world, task), { force: true })

const flowsOf = (dir: string) =>
  Object.fromEntries(draftFlows(dir).map((a) => [a.file, flowHash(dir, a)]))

// The module copied into its build's draft, at Build it. A managed module is refused: only a
// newer pack signed by Kenil's key changes it (rules M2).
export function stageChange(world: World, task: string, module: Module): string {
  const dir = draftDir(world, task)
  if (existsSync(dir)) return dir
  refuseManaged(world, module.id, 'be changed by a build', { actor: { kind: 'alpha' } })
  world.shape.writeManifest(module)
  mkdirSync(dir, { recursive: true })
  for (const name of COPIED) {
    const from = join(module.dir, name)
    if (existsSync(from))
      cpSync(from, join(dir, name), { recursive: true, filter: (src) => !skipped(src) })
  }
  // the Alpha's components its pages draw with, so the copy is whole where it is tried
  const pagesDir = join(dir, 'pages')
  const pages = existsSync(pagesDir)
    ? walk(pagesDir).map((f) => readFileSync(join(pagesDir, f), 'utf8'))
    : []
  for (const c of componentsUsedBy(world, pages)) {
    mkdirSync(join(dir, 'components'), { recursive: true })
    writeFileSync(join(dir, 'components', `${c.name}.js`), c.code)
  }
  // its module.yaml as a kit reads it: the newest format, so the check holds the change to how
  // modules are written today, and each module it reads named as a kit by its name
  const kept = (parse(readFileSync(join(module.dir, 'module.yaml'), 'utf8')) ?? {}) as Record<
    string,
    unknown
  >
  const kits = usableKits(world)
  const kitOf = (name: string) => {
    const m = world.shape.module(name)
    return kits.find((k) => k.module === m?.id)?.name ?? name
  }
  type Use = { module?: string; kit?: string }
  const uses = (Array.isArray(kept.uses) ? (kept.uses as Use[]) : []).map(
    ({ module: used, ...u }) => (used ? { kit: kitOf(used), ...u } : u),
  )
  type Tab = { on?: { module?: string; kit?: string; table: string } }
  const tabs = (Array.isArray(kept.tabs) ? (kept.tabs as Tab[]) : []).map((t) =>
    t.on?.module ? { ...t, on: { kit: kitOf(t.on.module), table: t.on.table } } : t,
  )
  const { core: _core, managed: _managed, uses: _uses, tabs: _tabs, ...rest } = kept
  const manifest = stringify({
    ...rest,
    name: kept.name ?? module.name,
    version: kept.version ?? FIRST_VERSION,
    api: API_VERSIONS_SERVED.at(-1),
    tables: kept.tables ?? [],
    ...(uses.length ? { uses } : {}),
    ...(tabs.length ? { tabs } : {}),
  })
  writeFileSync(join(dir, 'module.yaml'), manifest)
  const base: Base = {
    module: module.id,
    manifest,
    files: Object.fromEntries(walk(dir).map((f) => [f, sha(readFileSync(join(dir, f)))])),
    flows: flowsOf(dir),
  }
  writeFileSync(baseFile(world, task), JSON.stringify(base))
  return dir
}

// Whether a workflow of the draft is as the module had it when the copy was made: its file, its
// steps and their code. One the change did not touch needs no new try (rules D17).
export function flowAsBefore(world: World, task: string, a: AutomationFile & { file: string }) {
  const base = changeBase(world, task)
  return !!base && base.flows[a.file] === flowHash(draftDir(world, task), a)
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

// The files of the draft against the copy's beginning and the module now: what goes in, what goes
// out, and what stays as the module has it because it changed since the copy was made.
function fileChanges(module: Module, dir: string, base: Base) {
  const files = walk(dir).filter((f) => !f.startsWith('components/') && !f.startsWith('agents/'))
  const out = { added: [] as string[], replaced: [] as string[], removed: [] as string[] }
  const kept: string[] = []
  const hashAt = (root: string, f: string) =>
    existsSync(join(root, f)) ? sha(readFileSync(join(root, f))) : null
  for (const f of files) {
    const was = base.files[f]
    const now = hashAt(module.dir, f)
    const drafted = hashAt(dir, f)
    if (was === undefined) {
      if (now === null) out.added.push(f)
      else if (now !== drafted) kept.push(f) // a file of that name was made meanwhile: theirs
    } else if (drafted !== was) {
      if (now === was) out.replaced.push(f)
      else kept.push(f)
    }
  }
  for (const f of Object.keys(base.files)) {
    if (files.includes(f) || f.startsWith('components/')) continue
    const now = hashAt(module.dir, f)
    if (now === null) continue
    if (now === base.files[f]) out.removed.push(f)
    else kept.push(f)
  }
  return { ...out, kept }
}

const manifestOf = (text: string): KitManifest => Manifest.parse(parse(text))

// What of the module's tables the draft changed: each table that is new or not as it was.
function tableChanges(draft: KitManifest, was: KitManifest) {
  const before = new Map(was.tables.map((t) => [t.name.toLowerCase(), t]))
  return draft.tables.filter((t) => !same(t, before.get(t.name.toLowerCase())))
}

// The workflows the change adds or changes: its file, or the code of one of its steps.
function flowChanges(dir: string, base: Base, touched: Set<string>) {
  return draftFlows(dir).filter(
    (a) =>
      touched.has(a.file) ||
      base.flows[a.file] !== flowHash(dir, a) ||
      scriptsOf(a).some((s) => [...touched].some((f) => f.startsWith(`${scriptFolder(s)}/`))),
  )
}

// What Turn it on will change, in the person's words, for Ready: worked out by code from the draft,
// the copy's beginning and the module as it is now.
export function changeSummary(
  world: World,
  task: string,
): { changes: string[]; kept: string[] } | null {
  const base = changeBase(world, task)
  const module = base ? world.shape.module(base.module) : undefined
  const dir = draftDir(world, task)
  if (!base || !module || !existsSync(join(dir, 'module.yaml'))) return null
  let draft: KitManifest
  let setup: ReturnType<typeof readKit>['setup']
  try {
    ;({ manifest: draft, setup } = readKit(dir))
  } catch {
    return null
  }
  const was = manifestOf(base.manifest)
  const f = fileChanges(module, dir, base)
  const touched = new Set([...f.added, ...f.replaced])
  const changes: string[] = []
  for (const a of flowChanges(dir, base, touched))
    changes.push(
      f.added.includes(a.file)
        ? `A new workflow, ${a.name}: ${a.steps.map((s) => s.name).join(', ')}`
        : `${a.name} changes: ${a.steps.map((s) => s.name).join(', ')}`,
    )
  // a file's name as words: service-history.html is Service history
  const named = (file: string) => {
    const words = file
      .replace(/^[^/]+\//, '')
      .replace(/\.(md|html)$/, '')
      .replaceAll('-', ' ')
    return words.charAt(0).toUpperCase() + words.slice(1)
  }
  for (const file of f.removed.filter((x) => /^(workflows|automations)\//.test(x)))
    changes.push(`${named(file)} goes`)
  const before = new Map(was.tables.map((t) => [t.name.toLowerCase(), t]))
  for (const t of tableChanges(draft, was)) {
    const old = before.get(t.name.toLowerCase())
    if (!old) {
      changes.push(`A new table, ${t.name}`)
      continue
    }
    const fields = t.fields.filter((x) => !old.fields.some((o) => o.name === x.name))
    const lists = t.views.filter((x) => !old.views.some((o) => o.name === x.name))
    if (fields.length) changes.push(`${t.name} gains ${fields.map((x) => x.name).join(', ')}`)
    if (lists.length)
      changes.push(
        `${t.name} gains the list${lists.length > 1 ? 's' : ''} ${lists.map((x) => x.name).join(', ')}`,
      )
    if (!fields.length && !lists.length) changes.push(`${t.name} changes how it is kept or shown`)
  }
  for (const file of [...f.added, ...f.replaced].filter((x) => x.startsWith('pages/')))
    changes.push(`${f.added.includes(file) ? 'A new page' : 'The page changes'}: ${named(file)}`)
  for (const [table, rows] of Object.entries(setup))
    if (rows.length)
      changes.push(`${rows.length} new row${rows.length === 1 ? '' : 's'} in ${table}`)
  if (!same(draft.tabs, was.tabs)) changes.push('Its tabs change')
  if (!same(draft.network, was.network)) {
    const sites = draft.network.filter((h) => !was.network.includes(h))
    if (sites.length) changes.push(`It may read ${sites.join(', ')}`)
  }
  return { changes, kept: [...new Set(f.kept.map(placeWords))] }
}

// A file of the module as the person would name it: its notes, a workflow, a page, a step's code.
function placeWords(file: string): string {
  const name = (file.split('/')[1] ?? file).replace(/\.(md|html|yaml|js)$/, '').replaceAll('-', ' ')
  if (file === 'NOTES.md') return 'its notes'
  if (/^(workflows|automations)\//.test(file)) return `the workflow ${name}`
  if (file.startsWith('pages/')) return `the page ${name}`
  if (file.startsWith('scripts/')) return `the code of ${name}`
  if (file.startsWith('tests/')) return `the test ${name}`
  return file
}

// Turn it on, for a change: the draft brought into the module. What it changed, and the workflows
// it added or changed, which are the ones Turn it on then switches on and runs once.
export async function applyChange(
  world: World,
  task: string,
  by: WriteCtx,
): Promise<{ module: Module; flows: string[]; fresh: string[]; kept: string[] }> {
  const base = changeBase(world, task)
  const module = base ? world.shape.module(base.module) : undefined
  if (!base || !module) throw new Refused('The module this build changes is no longer there.')
  refuseManaged(world, module.id, 'be changed by a build', { actor: { kind: 'alpha' } })
  // the person's Turn it on is their yes for all of it, where the kit is someone else's to keep
  // too: they are told at the end, once, as of a change made now (rules M4)
  const ctx: WriteCtx = { ...by, anyway: true }
  const dir = draftDir(world, task)
  const { manifest, setup } = readKit(dir)
  const was = manifestOf(base.manifest)
  const f = fileChanges(module, dir, base)
  const touched = new Set([...f.added, ...f.replaced])
  const flows = flowChanges(dir, base, touched)
  // what is in the folder now, committed first, so the change itself is one step in its history
  await commitAll(module.dir, 'Before its build’s change')
  const tables = tableChanges(manifest, was)
  tx(world.db, () => {
    if (!same(manifest.within, was.within)) placeModule(world, module, manifest.within, ctx)
    if (tables.length || manifest.history) {
      shapeTables(world, module, { ...manifest, tables }, ctx)
      shapeViews(world, module, { ...manifest, tables }, ctx)
    }
    // the rows the change ships: never over one that is there, whoever made it
    landSetup(world, module.id, setup, 'its build', ctx, () => false, textsOf(manifest))
  })
  for (const file of [...f.added, ...f.replaced]) {
    mkdirSync(dirname(join(module.dir, file)), { recursive: true })
    cpSync(join(dir, file), join(module.dir, file))
  }
  for (const file of f.removed) rmSync(join(module.dir, file), { force: true })
  // the parts of module.yaml the core does not work out from the tables, where the change has them
  if (
    !same(manifest.uses, was.uses) ||
    !same(manifest.tabs, was.tabs) ||
    !same(manifest.story, was.story)
  ) {
    const now = (parse(readFileSync(join(module.dir, 'module.yaml'), 'utf8')) ?? {}) as {
      version?: string
    }
    takeUses(module, { ...manifest, version: now.version ?? manifest.version })
  }
  if (!same(manifest.network, was.network))
    updateSites(world, module, manifest.network, ctx, manifest.people === true)
  if (manifest.business_case && !same(manifest.business_case, was.business_case))
    setBusinessCase(world.shape, module, manifest.business_case, 'alpha', ctx)
  world.shape.writeManifest(world.shape.module(module.id) as Module)
  await commitAll(module.dir, 'Changed by its build')
  const known = new Set(automations(world, module.id).map((a) => a.file))
  syncAutomations(world, world.shape.module(module.id) as Module, 'paused')
  if (existsSync(join(dir, 'components'))) takeKitComponents(world, dir)
  for (const said of syncAllTabs(world))
    world.line({ actor: ctx.actor, kind: 'tab_left_out', words: said })
  syncTabNeeds(world)
  // a kit someone else keeps hears of it, as of any change the firm makes to it (rules M4)
  const n = f.added.length + f.replaced.length + f.removed.length
  if (maintainerOf(world, module.id) && ctx.user)
    countChange(
      world,
      module.id,
      `A build changed ${n} file${n === 1 ? '' : 's'}`,
      undefined,
      ctx.user,
    )
  const made = world.shape.module(module.id) as Module
  world.line({
    actor: ctx.actor,
    kind: 'built',
    words: `${made.name} changed by its build: ${n} file${n === 1 ? '' : 's'} new, changed or gone${tables.length ? `, ${tables.length} table${tables.length === 1 ? '' : 's'} changed` : ''}${f.kept.length ? `; ${f.kept.length} left as ${f.kept.length === 1 ? 'it is' : 'they are'}, changed since the build began (${f.kept.join(', ')})` : ''}.`,
    data: { module: made.id, build: task, flows: flows.map((a) => a.file), ...f },
    user: ctx.user ?? null,
    module: made.id,
    turn: ctx.turn ?? null,
  })
  return {
    module: made,
    flows: flows.map((a) => a.file),
    fresh: flows.filter((a) => !known.has(a.file)).map((a) => a.file),
    kept: f.kept,
  }
}
