// A module's folder staged as a kit: its module.yaml completed (shape.writeManifest mirrors its
// tables, fields, choices, relations, keys, views, documents, people, where it sits, its network; the
// kit adds a version, the kit API it was written for, a description (what its business case says it
// keeps, else its notes' first paragraph) and what it uses of other kits and connectors), its notes,
// workflows, scripts, skills and pages beside it, with the Alpha's components its pages use; its rows
// never. An export (export.ts) and a builder's try (trial.ts) stage a module so; a module that came
// from a kit is staged as it is now.
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { API_VERSIONS_SERVED, triggersOf } from '@alpha/kit-sdk'
import { parse, stringify } from 'yaml'
import { componentsUsedBy } from '../pages/components.ts'
import { one } from '../world/db.ts'
import { Refused } from '../world/kinds.ts'
import type { Module } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import { parseAutomation } from './automations.ts'
import { installedKits } from './kits/index.ts'

// What of a module's folder goes with the kit: never its git history or a tool's own folder.
export const TAKEN = ['NOTES.md', 'workflows', 'scripts', 'skills', 'pages']
export const FIRST_VERSION = '0.1.0'

// A module made here that another reads, named as the kit it leaves as (an export: its name and the
// version it goes out at).
export type Reach = (m: Module) => { kit: string; min: string }

// The first paragraph of the module's notes after its title, as the kit's description.
function describedIn(notes: string): string | undefined {
  const paragraphs = notes
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p && !p.startsWith('#'))
  const first = paragraphs[0]?.replace(/\s+/g, ' ')
  return first && !first.startsWith('-') ? first : undefined
}

// A `uses` entry per module whose tables the kit reaches: a kit by name with the version there,
// a connector by name. A module that is neither cannot be used by a kit, and the action says so,
// unless an export takes it along (reach). For a try (trial.ts), every module reached is staged
// beside it as a kit of its own instead: it is named by the name its folder gives, and handed to
// `beside` to stage.
function usesOf(
  world: World,
  module: Module,
  dir: string,
  beside?: (m: Module) => string,
  reach?: Reach,
): Record<string, unknown>[] {
  const own = new Set(world.shape.tables(module.id).map((t) => t.name))
  const reached = new Map<string, Set<string>>() // other module id: its tables reached
  const add = (tableName: string, by: string) => {
    if (own.has(tableName)) return
    const t = world.shape.table(tableName)
    if (!t) throw new Refused(`${by} names ${tableName}, which is no table here.`)
    const list = reached.get(t.module.id) ?? new Set()
    list.add(t.name)
    reached.set(t.module.id, list)
  }
  for (const t of world.shape.tables(module.id))
    for (const f of t.fields) {
      if (f.kind !== 'relation' || !f.relatesTo) continue
      const target = world.shape.table(f.relatesTo)
      if (target) add(target.name, `${t.name}'s ${f.name}`)
    }
  // the tables its workflows write, need, start on and work on
  const workflowsDir = join(dir, 'workflows')
  if (existsSync(workflowsDir))
    for (const f of readdirSync(workflowsDir).filter((x) => x.endsWith('.md'))) {
      const a = parseAutomation(readFileSync(join(workflowsDir, f), 'utf8'), `workflows/${f}`)
      const starts = triggersOf(a.trigger).flatMap((t) => ('becomes' in t ? [t.in] : []))
      const steps = a.steps.flatMap((s) => (s.on ? [s.on] : []))
      for (const t of [...(a.touches ?? []), ...a.needs.tables, ...starts, ...steps]) add(t, a.name)
    }
  return [...reached].map(([id, tables]) => {
    const other = world.shape.module(id)
    if (beside && other) return { kit: beside(other), tables: [...tables] }
    return { ...sourceOf(world, id, [...tables], reach), tables: [...tables] }
  })
}

// Another module as a kit names what it reads of it: the kit it came from with the version there,
// its connector, or (an export) the module made here that goes along.
function sourceOf(
  world: World,
  id: string,
  tables: string[],
  reach?: Reach,
): { kit: string; min: string } | { connector: string } {
  const other = world.shape.module(id)
  const kit = installedKits(world).find((k) => k.module === id)
  if (kit) return { kit: kit.kit, min: kit.version }
  const madeBy = one<{ made_by: string }>(world.db, 'SELECT made_by FROM modules WHERE id = ?', id)
  const connector = /^connector:(.+)$/.exec(madeBy?.made_by ?? '')?.[1]
  if (connector) return { connector }
  if (reach && other) return reach(other)
  throw new Refused(
    `It reaches ${tables.join(', ')} in ${other?.name ?? 'another module'}, which was not installed from a pack or a connector: a pack can only use those. Pack ${other?.name ?? 'that module'} first.`,
  )
}

// The modules made here that a module reads, by its fields, its workflows and its module.yaml: the
// ones no kit can name, so an export takes them along (call 8).
export function madeHereReached(world: World, module: Module): Module[] {
  const found = new Map<string, Module>()
  const note: Reach = (m) => {
    found.set(m.id, m)
    return { kit: m.name, min: FIRST_VERSION }
  }
  usesOf(world, module, module.dir, undefined, note)
  for (const u of declaredUses(module)) {
    const other = typeof u.module === 'string' ? world.shape.module(u.module) : undefined
    if (other && other.id !== module.id) sourceOf(world, other.id, [], note)
  }
  return [...found.values()]
}

// What its module.yaml names it uses, as written.
function declaredUses(module: Module): Record<string, unknown>[] {
  const file = join(module.dir, 'module.yaml')
  if (!existsSync(file)) return []
  const uses = (parse(readFileSync(file, 'utf8')) as { uses?: unknown } | null)?.uses
  return Array.isArray(uses) ? (uses as Record<string, unknown>[]) : []
}

// The module's folder as a kit: module.yaml completed, the taken files beside it, nothing else.
// For a try: into a folder given, with the files its scripts read, every module it reaches named
// as a kit staged beside it (forTry.beside). For an export: with its checks and the files its
// scripts read too, a module made here that it reads named as the kit it leaves as (reach).
export function stage(
  world: World,
  module: Module,
  fromKit: boolean,
  forTry?: { into: string; beside: (m: Module) => string },
  reach?: Reach,
): string {
  world.shape.writeManifest(module)
  const dir = forTry?.into ?? mkdtempSync(join(tmpdir(), 'alpha-stage-'))
  mkdirSync(dir, { recursive: true })
  for (const name of forTry || reach ? [...TAKEN, 'files', 'tests'] : TAKEN) {
    const from = join(module.dir, name)
    if (!existsSync(from)) continue
    cpSync(from, join(dir, name), {
      recursive: true,
      filter: (src) => !/(^|\/)(\.git|\.claude|\.DS_Store|node_modules)(\/|$)/.test(src),
    })
  }
  // the Alpha's components its pages use go along, so the kit draws the same on another Alpha
  const pagesDir = join(dir, 'pages')
  const pages = existsSync(pagesDir)
    ? readdirSync(pagesDir).map((f) => readFileSync(join(pagesDir, f), 'utf8'))
    : []
  for (const c of componentsUsedBy(world, pages)) {
    mkdirSync(join(dir, 'components'), { recursive: true })
    writeFileSync(join(dir, 'components', `${c.name}.js`), c.code)
  }
  const kept = (parse(readFileSync(join(module.dir, 'module.yaml'), 'utf8')) ?? {}) as Record<
    string,
    unknown
  >
  if (fromKit && !forTry) {
    writeFileSync(join(dir, 'module.yaml'), stringify(kept))
    return dir
  }
  const { name, version, api, description, within, uses, tables, network, ...rest } = kept
  const notes = join(module.dir, 'NOTES.md')
  // a try's world holds the module on its own: not inside another, not Alpha's own or People, and
  // a tab on another module's table names that module as the kit staged beside it
  const { core: _core, people: _people, managed: _managed, tabs, ...plain } = rest
  const manifest = {
    name,
    version: version ?? FIRST_VERSION,
    api: api ?? API_VERSIONS_SERVED.at(-1),
    ...(description ? { description } : {}),
    ...(within && !forTry ? { within } : {}),
    ...(forTry ? plain : rest),
    ...(forTry && Array.isArray(tabs)
      ? {
          tabs: tabs.map((t: { on?: { module?: string; kit?: string; table: string } }) =>
            t.on?.module ? { ...t, on: { kit: t.on.module, table: t.on.table } } : t,
          ),
        }
      : {}),
    // an export's tab on another module's table names that module's kit
    ...(reach && Array.isArray(tabs)
      ? {
          tabs: tabs.map((t: { on?: { module?: string; kit?: string; table: string } }) => {
            const other = t.on?.module ? world.shape.module(t.on.module) : undefined
            const as = other && sourceOf(world, other.id, [t.on?.table ?? ''], reach)
            return t.on && as && 'kit' in as ? { ...t, on: { kit: as.kit, table: t.on.table } } : t
          }),
        }
      : {}),
    tables: tables ?? [],
    network: network ?? [],
  }
  // what it is, for the export and import pop-ups: its own words, else what its business case
  // says it keeps, else its notes' first paragraph
  const keeps = (rest.business_case as { keeps?: unknown } | undefined)?.keeps
  const said =
    description ??
    (typeof keeps === 'string' && keeps.trim()
      ? keeps.trim().replace(/\s+/g, ' ')
      : existsSync(notes)
        ? describedIn(readFileSync(notes, 'utf8'))
        : undefined)
  if (said) manifest.description = said
  const used = forTry
    ? triedUses(world, uses, usesOf(world, module, dir, forTry.beside), forTry.beside)
    : reach
      ? exportedUses(world, uses, usesOf(world, module, dir, undefined, reach), reach)
      : Array.isArray(uses) && uses.length
        ? uses
        : usesOf(world, module, dir)
  const out = { ...manifest, ...(used.length ? { uses: used } : {}) }
  writeFileSync(join(dir, 'module.yaml'), stringify(out))
  return dir
}

// What a try's staged module uses: what it names in its module.yaml (a module made here or a kit,
// each as the kit staged beside it; a connector as it is) and what it reaches, each kit once with
// every table either gives.
function triedUses(
  world: World,
  declared: unknown,
  reached: Record<string, unknown>[],
  beside: (m: Module) => string,
): Record<string, unknown>[] {
  const kits = installedKits(world)
  const out = new Map<string, { kit?: string; connector?: string; tables: string[] }>()
  const add = (u: { kit?: string; connector?: string; tables?: unknown }) => {
    const id = u.kit ? `kit:${u.kit}` : `connector:${u.connector}`
    const was = out.get(id)
    const tables = Array.isArray(u.tables) ? u.tables.map(String) : []
    out.set(id, {
      ...(u.kit ? { kit: u.kit } : { connector: u.connector as string }),
      tables: [...new Set([...(was?.tables ?? []), ...tables])],
    })
  }
  for (const u of Array.isArray(declared) ? (declared as Record<string, unknown>[]) : []) {
    if (typeof u.connector === 'string') add({ connector: u.connector, tables: u.tables })
    const other =
      typeof u.kit === 'string'
        ? world.shape.module(kits.find((k) => k.kit === u.kit)?.module ?? '')
        : typeof u.module === 'string'
          ? world.shape.module(u.module)
          : undefined
    if (other) add({ kit: beside(other), tables: u.tables })
  }
  for (const u of reached) add(u as { kit?: string; connector?: string; tables?: unknown })
  return [...out.values()]
}

// What an exported module uses: what its module.yaml names (a kit as it is; a module here as its
// kit, its connector or the module made here that goes along) and what it reaches, each source once
// with every table either gives.
function exportedUses(
  world: World,
  declared: unknown,
  reached: Record<string, unknown>[],
  reach: Reach,
): Record<string, unknown>[] {
  const out = new Map<string, Record<string, unknown> & { tables: string[] }>()
  const add = (u: Record<string, unknown>) => {
    const id = u.kit ? `kit:${u.kit}` : `connector:${u.connector}`
    const was = out.get(id)
    const tables = Array.isArray(u.tables) ? u.tables.map(String) : []
    out.set(id, { ...was, ...u, tables: [...new Set([...(was?.tables ?? []), ...tables])] })
  }
  for (const u of Array.isArray(declared) ? (declared as Record<string, unknown>[]) : []) {
    const other = typeof u.module === 'string' ? world.shape.module(u.module) : undefined
    if (other) {
      const tables = Array.isArray(u.tables) ? u.tables.map(String) : []
      add({ ...sourceOf(world, other.id, tables, reach), tables })
    } else if (typeof u.kit === 'string' || typeof u.connector === 'string') add(u)
  }
  for (const u of reached) add(u)
  return [...out.values()]
}
