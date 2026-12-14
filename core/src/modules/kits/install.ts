import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { parse, stringify } from 'yaml'
import { refuseComponentClashes, takeKitComponents } from '../../pages/components.ts'
import { all, now, one, run, tx } from '../../world/db.ts'
import { Refused } from '../../world/kinds.ts'
import type { Module, WriteCtx } from '../../world/shape/index.ts'
import { setBusinessCase } from '../../world/shape/manifest.ts'
import { syncTabNeeds } from '../../world/tabs/needs.ts'
import { syncAllTabs } from '../../world/tabs/store.ts'
import type { TextSpec } from '../../world/text.ts'
import type { World } from '../../world/world.ts'
import { syncAutomations } from '../automations.ts'
import { commitAll } from '../git.ts'
import { keepFits } from '../runs/fit.ts'
import { keepShippedAgents, refuseClashes } from '../shipped.ts'
import { takeKitLines } from './lines.ts'
import { checked, readKit, sha } from './read.ts'
import { currentRowHash, landSetup, placeModule, shapeTables, shapeViews } from './shape.ts'

// A pack's signature as the kits table keeps it: none from a folder.
const signedMark = (signed: boolean | undefined) => (signed === undefined ? null : signed ? 1 : 0)

// signed: from a pack signed by Kenil's key, so its `managed: true` counts (rules M1); a folder's or
// an unsigned pack's mark counts for nothing. adopt: Alpha's own kit takes a module of its name that
// is no kit's (one a connector made for its rows: Calendar), its tables and rows kept.
export async function install(
  world: World,
  kitDir: string,
  ctx: WriteCtx,
  // kits: what its `uses` may name, when a build's draft goes in (the modules made here as well)
  options: {
    signed?: boolean
    adopt?: boolean
    kits?: { name: string; version: string }[]
  } = {},
): Promise<Module> {
  checked(kitDir, world, options.kits)
  const { manifest, setup, files } = readKit(kitDir)
  const agents = join(kitDir, 'agents')
  refuseClashes(world, agents, null, manifest.name)
  refuseComponentClashes(world, kitDir, manifest.name)
  // the kit's module by its lasting key, so a renamed one is still this kit's
  const known = world.shape.ownModule(manifest.name) ?? world.shape.module(manifest.name)
  const isKit = !!known && !!one(world.db, 'SELECT 1 FROM kits WHERE module_id = ?', known.id)
  if (known && (isKit || !options.adopt))
    throw new Refused(
      isKit
        ? `${manifest.name} is already installed: update it instead.`
        : `There is already a module called ${manifest.name}.`,
    )
  const kitName = `${manifest.name} ${manifest.version}`
  const kitCtx: WriteCtx = { ...ctx, actor: { kind: 'system', id: `kit:${manifest.name}` } }
  // a new module's folder made here goes with it when the install fails (its rows roll back)
  let made: string | null = null
  const module = sweptOnFailure(
    () => made,
    () =>
      tx(world.db, () => {
        const m = known ?? world.shape.makeModule(titleOf(world, manifest), kitCtx, manifest.name)
        if (!known) made = m.dir
        for (const f of files) {
          mkdirSync(dirname(join(m.dir, f)), { recursive: true })
          copyFileSync(join(kitDir, f), join(m.dir, f))
          run(
            world.db,
            'INSERT INTO module_files (module_id, path, installed_hash) VALUES (?, ?, ?)',
            m.id,
            f,
            sha(readFileSync(join(kitDir, f))),
          )
        }
        copyFileSync(join(kitDir, 'module.yaml'), join(m.dir, 'module.yaml'))
        // what it is for, as the kit says it
        if (manifest.business_case)
          setBusinessCase(world.shape, m, manifest.business_case, 'kit', kitCtx)
        placeModule(world, m, manifest.within, kitCtx)
        shapeTables(world, m, manifest, kitCtx)
        // adopted: a table its connector kept out of the sidebar is the kit's to show now
        if (known)
          for (const spec of manifest.tables) {
            const t = world.shape.ownTable(m.id, spec.name)
            if (t?.hidden) world.shape.setHidden(t.id, false, kitCtx)
          }
        shapeViews(world, m, manifest, kitCtx)
        const rows = landSetup(world, m.id, setup, kitName, kitCtx, () => true, textsOf(manifest))
        run(
          world.db,
          'INSERT INTO kits (module_id, kit, version, source, installed_at, updated_at, api, maintainer, managed, signed) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          m.id,
          manifest.name,
          manifest.version,
          kitDir,
          now(),
          now(),
          manifest.api as number,
          manifest.maintainer ? JSON.stringify(manifest.maintainer) : null,
          manifest.core ? 'Alpha' : manifest.managed && options.signed ? 'Kenil' : null,
          signedMark(options.signed),
        )
        const automations = syncAutomations(world, m, 'paused')
        world.line({
          actor: ctx.actor,
          kind: 'installed',
          words: `Installed ${kitName}: ${manifest.tables.length} table${manifest.tables.length === 1 ? '' : 's'}, ${rows.landed} setup row${rows.landed === 1 ? '' : 's'}${automations ? `, ${automations} automation${automations === 1 ? '' : 's'} (paused)` : ''}.`,
          data: { module: m.id, kit: manifest.name, version: manifest.version },
          user: ctx.user ?? null,
          module: m.id,
        })
        return m
      }),
  )
  world.shape.writeManifest(world.shape.module(module.id) as Module)
  await commitAll(module.dir, `Installed ${kitName}`)
  // its agents, by their keys: Alpha's own kit's start on, a client kit's automations start paused
  await keepShippedAgents(
    world,
    agents,
    { id: module.id, label: kitName, on: !!manifest.core },
    ctx,
  )
  // its own lines, now that its agents are here to hold theirs (kit API 4)
  takeKitLines(world, module, kitDir, { name: kitName, api: manifest.api as number }, kitCtx)
  // its automations again, now that the agents they name to wake are here
  syncAutomations(world, world.shape.module(module.id) as Module, 'paused')
  // its tabs, and any other module's that sit on its tables (kit API 6)
  // its components join the Alpha's shared set (step 5)
  takeKitComponents(world, kitDir)
  for (const said of syncAllTabs(world))
    world.line({ actor: ctx.actor, kind: 'tab_left_out', words: said })
  // what each tab relies on, checked now: a card on Home for a tab that lacks something
  syncTabNeeds(world)
  return module
}

export interface UpdateReport {
  replaced: string[]
  kept: string[]
  added: string[]
  removed: string[] // what the kit shipped before and no longer does, unchanged here
  rowsLanded: number
  rowsKept: number
  tasks: string[] // given to the Chief of staff: a kit agent's earlier instructions to keep (call 7)
}

export async function update(
  world: World,
  moduleName: string,
  kitDir: string,
  ctx: WriteCtx,
  options: { signed?: boolean } = {},
): Promise<UpdateReport> {
  checked(kitDir, world)
  const { manifest, setup, files } = readKit(kitDir)
  refuseComponentClashes(world, kitDir, manifest.name)
  // by the kit's name (its lasting key) or the module's name as it is now
  const module = world.shape.ownModule(moduleName) ?? world.shape.module(moduleName)
  if (!module) throw new Refused(`There is no module called ${moduleName}.`)
  const kit = one<{ kit: string; version: string; managed: string | null }>(
    world.db,
    'SELECT kit, version, managed FROM kits WHERE module_id = ?',
    module.id,
  )
  if (!kit) throw new Refused(`${module.name} was not installed from a kit.`)
  // a managed kit changes only by a newer pack signed by Kenil's key (rules M3)
  if (kit.managed === 'Kenil' && !options.signed)
    throw new Refused(
      `${module.name} is managed by Kenil: only a newer pack signed by his key changes it.`,
    )
  if (kit.kit !== manifest.name)
    throw new Refused(`That folder holds the kit ${manifest.name}, not ${kit.kit}.`)
  const agents = join(kitDir, 'agents')
  refuseClashes(world, agents, module.id, manifest.name)
  // What is in the folder now, committed first, so the update itself is one change in history.
  await commitAll(module.dir, 'Before the kit update')
  const kitName = `${manifest.name} ${manifest.version}`
  const kitCtx: WriteCtx = { ...ctx, actor: { kind: 'system', id: `kit:${manifest.name}` } }
  // the files are copied only once the tables and setup rows have gone in, so an update that
  // fails there (a table name another module has) leaves the folder as it was, and the next try
  // sees no change of the person's where there is none
  const copies: string[] = []
  const report: UpdateReport = tx(world.db, () => {
    const out: UpdateReport = {
      replaced: [],
      kept: [],
      added: [],
      removed: [],
      rowsLanded: 0,
      rowsKept: 0,
      tasks: [],
    }
    for (const f of files) {
      const target = join(module.dir, f)
      const installed = one<{ installed_hash: string }>(
        world.db,
        'SELECT installed_hash FROM module_files WHERE module_id = ? AND path = ?',
        module.id,
        f,
      )
      const fresh = sha(readFileSync(join(kitDir, f)))
      if (!installed) {
        if (existsSync(target)) {
          out.kept.push(f) // someone made a file of that name: theirs
          continue
        }
        out.added.push(f)
      } else {
        if (!existsSync(target)) {
          out.kept.push(f) // removed by the person: their change stands
          continue
        }
        if (sha(readFileSync(target)) !== installed.installed_hash) {
          out.kept.push(f)
          continue
        }
        if (fresh === installed.installed_hash) continue
        out.replaced.push(f)
      }
      copies.push(f)
      run(
        world.db,
        'INSERT OR REPLACE INTO module_files (module_id, path, installed_hash) VALUES (?, ?, ?)',
        module.id,
        f,
        fresh,
      )
    }
    // what the kit shipped before and no longer does goes, as it came, unless the person changed
    // it, which keeps it theirs (clean removal)
    const shipping = new Set(files)
    for (const was of all<{ path: string; installed_hash: string }>(
      world.db,
      'SELECT path, installed_hash FROM module_files WHERE module_id = ?',
      module.id,
    )) {
      if (shipping.has(was.path)) continue
      const target = join(module.dir, was.path)
      if (existsSync(target) && sha(readFileSync(target)) !== was.installed_hash) {
        out.kept.push(was.path)
        continue
      }
      if (existsSync(target)) out.removed.push(was.path)
      run(
        world.db,
        'DELETE FROM module_files WHERE module_id = ? AND path = ?',
        module.id,
        was.path,
      )
    }
    placeModule(world, module, manifest.within, kitCtx)
    shapeTables(world, module, manifest, kitCtx)
    shapeViews(world, module, manifest, kitCtx)
    const rows = landSetup(
      world,
      module.id,
      setup,
      kitName,
      kitCtx,
      (recordId) => {
        const installed = one<{ installed_hash: string }>(
          world.db,
          'SELECT installed_hash FROM kit_rows WHERE record_id = ?',
          recordId,
        )
        if (!installed) return false
        if (installed.installed_hash === currentRowHash(world, recordId)) return true
        // what a script worked out on a kit's row never makes it the person's: it stays the
        // kit's to replace while no value on it is one the person stated (29 Nov)
        const got = world.records.get(recordId)
        return !!got && !Object.values(got.record.provenance).some((p) => p.kind === 'stated')
      },
      textsOf(manifest),
    )
    out.rowsLanded = rows.landed
    out.rowsKept = rows.kept
    run(
      world.db,
      'UPDATE kits SET version = ?, source = ?, updated_at = ?, api = ?, maintainer = ?, signed = ? WHERE module_id = ?',
      manifest.version,
      kitDir,
      now(),
      manifest.api as number,
      manifest.maintainer ? JSON.stringify(manifest.maintainer) : null,
      signedMark(options.signed),
      module.id,
    )
    if (options.signed)
      run(
        world.db,
        'UPDATE kits SET managed = ? WHERE module_id = ?',
        manifest.managed ? 'Kenil' : null,
        module.id,
      )
    for (const f of copies) {
      mkdirSync(dirname(join(module.dir, f)), { recursive: true })
      copyFileSync(join(kitDir, f), join(module.dir, f))
    }
    for (const f of out.removed) rmSync(join(module.dir, f), { force: true })
    syncAutomations(world, module, 'paused')
    world.line({
      actor: ctx.actor,
      kind: 'installed',
      words: `Updated ${module.name} from ${kit.version} to ${manifest.version}: ${out.replaced.length + out.added.length} file${out.replaced.length + out.added.length === 1 ? '' : 's'} new or replaced${out.removed.length ? `, ${out.removed.length} it no longer ships removed` : ''}${out.kept.length ? `, ${out.kept.length} of your changes kept` : ''}${out.rowsKept ? `, ${out.rowsKept} changed setup row${out.rowsKept === 1 ? '' : 's'} kept` : ''}.`,
      data: { module: module.id, ...out, from: kit.version, to: manifest.version },
      user: ctx.user ?? null,
      module: module.id,
    })
    return out
  })
  updateSites(world, module, manifest.network, kitCtx, manifest.people === true)
  takeUses(module, manifest)
  // the kit's newer business case, unless the person wrote their own
  if (manifest.business_case)
    setBusinessCase(world.shape, module, manifest.business_case, 'kit', kitCtx)
  world.shape.writeManifest(world.shape.module(module.id) as Module)
  await commitAll(module.dir, `Updated ${kitName}`)
  // its agents follow the kit; what is the firm's (memories, conversations, its own files, the
  // model picked) stays (docs/rules.md G2)
  await keepShippedAgents(
    world,
    agents,
    { id: module.id, label: kitName, on: !!manifest.core, api: manifest.api as number },
    ctx,
    report.tasks,
  )
  // its own lines by their keys: the firm's untouched, one switched off kept off (kit API 4)
  takeKitLines(world, module, kitDir, { name: kitName, api: manifest.api as number }, kitCtx)
  syncAutomations(world, world.shape.module(module.id) as Module, 'paused')
  // how well each row fits, by what was judged already: its fields may be new with this version
  for (const t of world.shape.tables(module.id)) keepFits(world, t, kitCtx)
  // its components join the Alpha's shared set (step 5)
  takeKitComponents(world, kitDir)
  for (const said of syncAllTabs(world))
    world.line({ actor: ctx.actor, kind: 'tab_left_out', words: said })
  // what each tab relies on, checked now: a card on Home for a tab that lacks something
  syncTabNeeds(world)
  return report
}

// The kit's version, the other kits' tables it uses, the tabs it puts on rows and what it tells of
// itself (its story), on update:
// module.yaml is not one of a kit's files on update, so without this a kit that came to use
// another's tables was refused reading them (a run's walls read its uses from module.yaml), the
// version stayed the first, and a tab the update added or changed (a chooser) never came.
export function takeUses(
  module: Module,
  manifest: { version: string; uses: unknown[]; tabs?: unknown[] | undefined; story?: unknown },
): void {
  const file = join(module.dir, 'module.yaml')
  const m = (existsSync(file) ? parse(readFileSync(file, 'utf8')) : {}) as Record<string, unknown>
  const { uses: _uses, tabs: _tabs, story: _story, ...rest } = m
  writeFileSync(
    file,
    stringify({
      ...rest,
      version: manifest.version,
      ...(manifest.uses.length ? { uses: manifest.uses } : {}),
      ...(manifest.tabs?.length ? { tabs: manifest.tabs } : {}),
      ...(manifest.story ? { story: manifest.story } : {}),
    }),
  )
}

// The sites a module's readers may read, on update: the kit's list as it is now, and every site
// the person let a reader reach on a card (its journal line), so a site the kit drops goes and
// one the person allowed stays. module.yaml is not one of a kit's files on update, so without
// this its list never changed.
export function updateSites(
  world: World,
  module: Module,
  kit: string[],
  ctx: WriteCtx,
  people: boolean,
): void {
  const file = join(module.dir, 'module.yaml')
  const m = (existsSync(file) ? parse(readFileSync(file, 'utf8')) : {}) as Record<string, unknown>
  // where People lives is the kit's to say: module.yaml is not one of a kit's files on update
  if (people !== (m.people === true)) {
    if (people) m.people = true
    else delete m.people
    writeFileSync(file, stringify(m))
  }
  const was = Array.isArray(m.network) ? m.network.map(String) : []
  const allowed = all<{ host: string }>(
    world.db,
    `SELECT DISTINCT json_extract(data, '$.host') AS host FROM journal
     WHERE kind = 'shaped' AND module_id = ? AND json_extract(data, '$.host') IS NOT NULL`,
    module.id,
  ).map((r) => r.host)
  const sites = [...new Set([...kit, ...allowed])]
  const gone = was.filter((h) => !sites.includes(h))
  if (!gone.length && sites.length === was.length) return
  writeFileSync(file, stringify({ ...m, network: sites }))
  if (gone.length)
    world.line({
      actor: ctx.actor,
      kind: 'shaped',
      words: `${module.name}'s readers no longer read ${gone.join(', ')}: the kit's update took ${gone.length === 1 ? 'it' : 'them'} off its sites.`,
      data: { module: module.id, gone },
      user: ctx.user ?? null,
      module: module.id,
    })
}

// The name a kit's module goes in under: its title, unless another module answers to it, then the
// kit's own name.
export const titleOf = (world: World, manifest: { name: string; title?: string | undefined }) =>
  manifest.title && !world.shape.module(manifest.title) ? manifest.title : manifest.name

// The kit's tables written as text, by name, with how each is (step 3).
export const textsOf = (m: { tables: { name: string; text?: TextSpec | undefined }[] }) =>
  Object.fromEntries(m.tables.flatMap((t) => (t.text ? [[t.name, t.text]] : [])))

// A new module's folder, gone again when what made it fails: the world's rows roll back, the files do not.
function sweptOnFailure<T>(folder: () => string | null, f: () => T): T {
  try {
    return f()
  } catch (err) {
    const dir = folder()
    if (dir) rmSync(dir, { recursive: true, force: true })
    throw err
  }
}
