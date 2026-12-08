// Export a module (the 8 Dec plan, step 1, calls 1 to 14): a module leaves as one file the browser
// saves, <name>-<version>.alphakit, made here and sent, nothing left behind on this Alpha. It
// carries its shape, notes, workflows, scripts, skills, pages and components, its checks with their
// made-up rows, the files its scripts read, and its agents (the ones its kit brought and any its
// workflows wake): their instructions, skills, files and model, never their memory or chats. Its
// rows never go. Its setup rows and its own lines go only when the person ticks Include my setup
// (export-setup.ts). A module made here that it reads leaves with it, a file of its own (call 8).
// Each export that differs from the last takes the next version, so the other Alpha takes it as an
// update (call 9); nothing leaves that holds the shape of a key or a token (call 11). Anyone signed
// in may export, each one a line in Logs (call 10).
import { createHash } from 'node:crypto'
import {
  cpSync,
  type Dirent,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, relative } from 'node:path'
import { checkKit } from '@alpha/kit-sdk'
import { isMap, isSeq, parse, parseDocument, stringify } from 'yaml'
import { config } from '../config.ts'
import { type Agent, CHIEF } from '../world/agents/index.ts'
import { one } from '../world/db.ts'
import { Refused } from '../world/kinds.ts'
import type { Module, WriteCtx } from '../world/shape/index.ts'
import type { World } from '../world/world.ts'
import { instructionsOf } from './agents.ts'
import { agentAutomations, automations } from './automations.ts'
import { newer } from './defaults.ts'
import { lineCount, linesOf, setupRows } from './export-setup.ts'
import { installedKits, yours } from './kits/index.ts'
import { FIRST_VERSION, madeHereReached, type Reach, stage } from './makekit.ts'
import { pack } from './packs.ts'
import { ALPHA } from './shipped.ts'

export const EXPORTED = 'exported'

// One module staged to leave: its folder, the kit name and version it leaves as, and what it holds.
interface Leaving {
  module: Module
  name: string
  version: string
  file: string // <name>-<version>.alphakit
  dir: string
  digest: string
  about: string | null // what it is: the kit's description
  travels: string[] // what goes, in words, for the line in Logs
  setup: { rows: number; lines: number } // what Include my setup adds, ticked or not
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const fileOf = (name: string, version: string) =>
  `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${version}.alphakit`

// Why a module cannot leave as a file at all: Alpha's own, a plugin's and a connection's come with
// those on the other Alpha.
function refusal(world: World, m: Module): string | null {
  if (installedKits(world).find((k) => k.module === m.id)?.core)
    return `${m.name} is Alpha’s own: every Alpha has it already.`
  const kit = one<{ plugin: string | null }>(
    world.db,
    'SELECT plugin FROM kits WHERE module_id = ?',
    m.id,
  )
  if (kit?.plugin) return `${m.name} comes with a plugin: switch it on there instead.`
  const by = one<{ made_by: string }>(world.db, 'SELECT made_by FROM modules WHERE id = ?', m.id)
  if (by?.made_by.startsWith('connector:'))
    return `${m.name} comes with its connection: connect it on the other Alpha instead.`
  return null
}

// The module and every module made here it reads, the ones read first, it last.
function chainOf(world: World, m: Module): Module[] {
  const order: Module[] = []
  const seen = new Set<string>()
  const visit = (x: Module) => {
    if (seen.has(x.id)) return
    seen.add(x.id)
    for (const other of madeHereReached(world, x)) visit(other)
    order.push(x)
  }
  visit(m)
  return order
}

// What the last export of a module left as, from its Logs line.
function lastExport(world: World, module: string): { version: string; digest: string } | null {
  const l = one<{ data: string }>(
    world.db,
    'SELECT data FROM journal WHERE kind = ? AND module_id = ? ORDER BY id DESC LIMIT 1',
    EXPORTED,
    module,
  )
  const d = l ? (JSON.parse(l.data) as { version?: string; digest?: string }) : null
  return d?.version && d.digest ? { version: d.version, digest: d.digest } : null
}

// Every file of a staged folder but those a tool keeps for itself.
function filesIn(root: string, dir = root, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules') continue
    const p = join(dir, e.name)
    if (e.isDirectory()) filesIn(root, p, out)
    else if (e.isFile()) out.push(relative(root, p))
  }
  return out.sort()
}

// What a staged module holds, its version aside: the same digest is the same export.
function digestOf(dir: string): string {
  const h = createHash('sha256')
  for (const f of filesIn(dir)) {
    let bytes: Buffer | string = readFileSync(join(dir, f))
    if (f === 'module.yaml') {
      const { version: _v, ...rest } = (parse(bytes.toString('utf8')) ?? {}) as Record<
        string,
        unknown
      >
      bytes = stringify(rest)
    }
    h.update(`${f}\n`).update(bytes).update('\n')
  }
  return h.digest('hex').slice(0, 16)
}

const nextPatch = (v: string) => {
  const [a, b, c] = v.split('.').map((x) => Number.parseInt(x, 10) || 0)
  return `${a}.${b}.${(c ?? 0) + 1}`
}

// The version it leaves at: the last export's, when nothing differs from it; a module from a kit
// that nobody changed, the kit's own; else the next after the newest of those; 0.1.0 the first time.
function versionOf(world: World, m: Module, digest: string): string {
  const last = lastExport(world, m.id)
  if (last?.digest === digest) return last.version
  const kit = installedKits(world).find((k) => k.module === m.id)
  if (!last && kit) {
    const y = yours(world, m.id)
    const untouched = !y.files.length && !y.rows.length && !y.views.length && !y.fields.length
    return untouched ? kit.version : nextPatch(kit.version)
  }
  if (!last) return FIRST_VERSION
  return nextPatch(kit && newer(kit.version, last.version) ? kit.version : last.version)
}

// The agents a module carries: those its kit brought, and any its workflows wake but the Chief of
// staff and Alpha's own, each by the key its folder takes.
function agentsOf(world: World, m: Module): { agent: Agent; key: string }[] {
  const picked = new Map<string, Agent>()
  for (const a of world.agents.list(true)) if (a.source === m.id) picked.set(a.id, a)
  for (const w of automations(world, m.id)) {
    const a = w.agent && w.agent !== CHIEF ? world.agents.get(w.agent) : undefined
    if (a && a.source !== ALPHA) picked.set(a.id, a)
  }
  const keys = new Set<string>()
  return [...picked.values()].map((agent) => {
    const base =
      agent.source === m.id && agent.key
        ? agent.key
        : agent.name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '') || 'agent'
    let key = base
    for (let n = 2; keys.has(key); n++) key = `${base}-${n}`
    keys.add(key)
    return { agent, key }
  })
}

const copied = (from: string, to: string) => {
  if (existsSync(from))
    cpSync(from, to, {
      recursive: true,
      filter: (src) => !/(^|\/)(\.[^/]*|node_modules)$/.test(src),
    })
}

// An agent into agents/<key>/: its head and instructions, its skills and files, and the routines
// its kit brought with it; never its memory, its chats or a person's own routines.
function writeAgent(world: World, m: Module, a: { agent: Agent; key: string }, dir: string) {
  const to = join(dir, 'agents', a.key)
  const from = world.agents.dirOf(a.agent.id)
  mkdirSync(to, { recursive: true })
  const { name, title, description, model } = a.agent
  const head = stringify({ name, title, description, ...(model ? { model } : {}) })
  writeFileSync(join(to, 'AGENT.md'), `---\n${head}---\n\n${instructionsOf(world, a.agent.id)}\n`)
  copied(join(from, 'skills'), join(to, 'skills'))
  copied(join(from, 'files'), join(to, 'files'))
  if (a.agent.source !== m.id) return
  const routines = agentAutomations(world, a.agent.id).filter((r) => r.by === null)
  for (const r of routines) {
    mkdirSync(join(to, 'automations'), { recursive: true })
    if (existsSync(join(from, r.file))) cpSync(join(from, r.file), join(to, r.file))
  }
  if (routines.length) copied(join(from, 'checks'), join(to, 'checks'))
}

// Each workflow's waking step names the agent it wakes now, the person's pick on Setup: one the
// module carries by its key, else the Chief of staff (true).
function wakesAsNow(
  world: World,
  m: Module,
  dir: string,
  carried: { agent: Agent; key: string }[],
) {
  const keyOf = new Map(carried.map((c) => [c.agent.id, c.key]))
  for (const w of automations(world, m.id)) {
    const file = join(dir, w.file)
    if (!w.agent || !w.file.startsWith('workflows/') || !existsSync(file)) continue
    const fm = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(readFileSync(file, 'utf8'))
    if (!fm) continue
    const doc = parseDocument(fm[1] as string)
    const steps = doc.get('steps')
    const wakes = keyOf.get(w.agent) ?? true
    let changed = false
    for (const s of isSeq(steps) ? steps.items : [])
      if (isMap(s) && s.get('wakes') && s.get('wakes') !== wakes) {
        s.set('wakes', wakes)
        changed = true
      }
    if (changed) writeFileSync(file, `---\n${String(doc).trimEnd()}\n---\n${fm[2]}`)
  }
}

// What goes, in words, for the line in Logs.
function travelsOf(dir: string, tables: number, agents: string[]): string[] {
  const count = (sub: string, test: (f: Dirent) => boolean) =>
    existsSync(join(dir, sub))
      ? readdirSync(join(dir, sub), { withFileTypes: true }).filter(test).length
      : 0
  const folder = (f: Dirent) => f.isDirectory()
  const workflows = count('workflows', (f) => f.name.endsWith('.md'))
  const scripts = count('scripts', folder)
  const skills = count('skills', folder)
  const pages = count('pages', (f) => f.name.endsWith('.html'))
  const checks = count('tests', (f) => f.name.endsWith('.yaml'))
  const files = existsSync(join(dir, 'files')) ? filesIn(join(dir, 'files')).length : 0
  return [
    plural(tables, 'table'),
    workflows ? plural(workflows, 'workflow') : '',
    scripts ? plural(scripts, 'script') : '',
    skills ? plural(skills, 'skill') : '',
    pages ? plural(pages, 'page') : '',
    checks ? plural(checks, 'check') : '',
    files ? `${plural(files, 'file')} its scripts read` : '',
    agents.length
      ? `the agent${agents.length === 1 ? '' : 's'} ${agents.join(agents.length === 2 ? ' and ' : ', ')}`
      : '',
  ].filter(Boolean)
}

// A file that holds the shape of a key or a token (the never-use list's) stops the export.
function refuseSecrets(dir: string, name: string): void {
  const shapes = config.never().flatMap((k) => k.shapes.map((s) => new RegExp(s)))
  for (const f of filesIn(dir)) {
    const text = readFileSync(join(dir, f), 'utf8')
    if (shapes.some((s) => s.test(text)))
      throw new Refused(
        `${name}’s ${f} holds what looks like a key or a token, so it does not leave: take it out first.`,
      )
  }
}

// One module staged as it leaves: a module made here it reads named as the kit it leaves as.
function leaveOne(world: World, m: Module, setup: boolean, reach: Reach): Leaving {
  const fromKit = installedKits(world).some((k) => k.module === m.id)
  const dir = stage(world, m, fromKit, undefined, reach)
  try {
    const carried = agentsOf(world, m)
    for (const a of carried) writeAgent(world, m, a, dir)
    wakesAsNow(world, m, dir, carried)
    const rows = setupRows(world, m)
    const own = linesOf(world, m, null)
    const theirs = carried.map((a) => ({ key: a.key, lines: linesOf(world, m, a.agent.id) }))
    const lines = lineCount(own) + theirs.reduce((n, t) => n + lineCount(t.lines), 0)
    if (setup) {
      if (rows.rows) writeFileSync(join(dir, 'setup.yaml'), stringify(rows.setup))
      if (lineCount(own)) writeFileSync(join(dir, 'rules.yaml'), stringify(own))
      for (const t of theirs)
        if (lineCount(t.lines))
          writeFileSync(join(dir, 'agents', t.key, 'rules.yaml'), stringify(t.lines))
    }
    const manifest = parse(readFileSync(join(dir, 'module.yaml'), 'utf8')) as {
      name: string
      version?: string
      description?: string
      tables?: unknown[]
    }
    const digest = digestOf(dir)
    const version = versionOf(world, m, digest)
    writeFileSync(join(dir, 'module.yaml'), stringify({ ...manifest, version }))
    return {
      module: m,
      name: manifest.name,
      version,
      file: fileOf(manifest.name, version),
      dir,
      digest,
      about: manifest.description ?? null,
      travels: travelsOf(
        dir,
        manifest.tables?.length ?? 0,
        carried.map((a) => a.agent.name),
      ),
      setup: { rows: rows.rows, lines },
    }
  } catch (err) {
    rmSync(dir, { recursive: true, force: true })
    throw err
  }
}

// The module and those made here it reads, staged in the order they install, each checked as an
// install checks it. The caller removes their folders.
function leave(world: World, m: Module, setup: boolean): Leaving[] {
  const no = refusal(world, m)
  if (no) throw new Refused(no)
  const out = new Map<string, Leaving>()
  const reach: Reach = (other) => {
    const l = out.get(other.id)
    return { kit: l?.name ?? other.name, min: l?.version ?? FIRST_VERSION }
  }
  try {
    for (const x of chainOf(world, m)) {
      const l = leaveOne(world, x, setup, reach)
      out.set(x.id, l)
      const problems = checkKit(l.dir, {
        kits: [
          ...installedKits(world).map((k) => ({ name: k.kit, version: k.version })),
          ...[...out.values()].map((o) => ({ name: o.name, version: o.version })),
        ],
        models: config.models().agents,
      })
      if (problems.length)
        throw new Refused(`${x.name} is not ready to leave: ${problems.join(' ')}`)
      refuseSecrets(l.dir, x.name)
    }
    return [...out.values()]
  } catch (err) {
    for (const l of out.values()) rmSync(l.dir, { recursive: true, force: true })
    throw err
  }
}

export interface ExportLook {
  module: string
  about: string | null
  files: { module: string; name: string; version: string; file: string }[]
  setup: { rows: number; lines: number }
  refused: string | null
}

// What an export would send, for its pop-up: what the module is, the files in the order to bring
// them in, what Include my setup would add, or why it cannot leave.
export function exportLook(world: World, moduleId: string): ExportLook {
  const m = world.shape.module(moduleId)
  if (!m) throw new Refused('That module is not there.', 'gone')
  const empty = { module: m.name, about: null, files: [], setup: { rows: 0, lines: 0 } }
  let staged: Leaving[] = []
  try {
    staged = leave(world, m, false)
    return {
      module: m.name,
      about: staged.at(-1)?.about ?? null,
      files: staged.map((l) => ({
        module: l.module.id,
        name: l.module.name,
        version: l.version,
        file: l.file,
      })),
      setup: staged.reduce(
        (s, l) => ({ rows: s.rows + l.setup.rows, lines: s.lines + l.setup.lines }),
        { rows: 0, lines: 0 },
      ),
      refused: null,
    }
  } catch (err) {
    if (!(err instanceof Refused)) throw err
    return { ...empty, refused: err.message }
  } finally {
    for (const l of staged) rmSync(l.dir, { recursive: true, force: true })
  }
}

// The module as one file's bytes, for the browser to save; a line in Logs says what left.
export function exportModule(
  world: World,
  moduleId: string,
  setup: boolean,
  ctx: WriteCtx,
): { file: string; bytes: Buffer; words: string } {
  const m = world.shape.module(moduleId)
  if (!m) throw new Refused('That module is not there.', 'gone')
  const staged = leave(world, m, setup)
  const out = mkdtempSync(join(tmpdir(), 'alpha-export-'))
  try {
    const me = staged.at(-1) as Leaving
    const bytes = readFileSync(pack(me.dir, out))
    const added = setup
      ? `; with your setup: ${plural(me.setup.rows, 'row')} and ${plural(me.setup.lines, 'line')}`
      : ''
    const words = `Exported ${m.name} ${me.version}: ${me.travels.join(', ')}, no rows${added}.`
    world.line({
      actor: ctx.actor,
      kind: EXPORTED,
      words,
      data: { module: m.id, version: me.version, digest: me.digest, setup, file: me.file },
      user: ctx.user ?? null,
      module: m.id,
    })
    return { file: basename(me.file), bytes, words }
  } finally {
    rmSync(out, { recursive: true, force: true })
    for (const l of staged) rmSync(l.dir, { recursive: true, force: true })
  }
}
