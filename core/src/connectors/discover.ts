// Connectors found in their folders: a connector is a folder with a package.json
// whose entry exports `connector` (or `connectors`, several from one helper), written against the
// SDK. The core loads two sets at start: the standard set, the packages under the repository's
// connectors/ that the release ships; and the added set, every folder under Alpha's own
// connectors/ beside the kits, each put there from a pack or a folder in Settings. A folder that
// does not load is said and left out, never fatal. `pnpm connector check` runs the same check;
// `pnpm connector pack` makes the .alphaconnector file a folder travels as.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { pathToFileURL } from 'node:url'
import { type Call, type Connector, checkConnector } from '@alpha/connector-sdk'
import { bridges } from '../bridge/hub.ts'
import { PLAIN_TAR, SIGNATURE, type Trust } from '../signing.ts'
import { Refused } from '../world/kinds.ts'
import { ConnectorProcess, type Described, isRemote, remoteConnectors } from './process.ts'

export const PACK_SUFFIX = '.alphaconnector'
// The repository's connectors, shipped with every release.
export const STANDARD_DIR = join(import.meta.dirname, '..', '..', '..', 'connectors')

export interface Loaded {
  connectors: Connector[]
  // said on Home, left out: why in the person's words with what to do, detail for the core's log
  failed: { folder: string; why: string; detail: string }[]
}

// The packages a connector folder shares with the core, so one copy of each runs: linked into an
// added folder when it is unpacked, left out of its pack.
const SHARED = ['@alpha/connector-sdk', 'zod']

export function entryOf(dir: string): string {
  const file = join(dir, 'package.json')
  if (!existsSync(file)) throw new Error('it has no package.json')
  const pkg = JSON.parse(readFileSync(file, 'utf8')) as {
    main?: string
    exports?: string | Record<string, string | Record<string, string>>
  }
  const dot = typeof pkg.exports === 'string' ? pkg.exports : pkg.exports?.['.']
  const entry =
    typeof dot === 'string'
      ? dot
      : dot && typeof dot === 'object'
        ? (dot.import ?? dot.default)
        : pkg.main
  if (!entry) throw new Error('its package.json names no entry (exports["."] or main)')
  return join(dir, entry)
}

// The connectors one folder exports, checked; throws in plain words when it is not one. Its code
// runs in its own process: the core holds what that process says of it.
export async function loadConnector(dir: string, taken: string[] = []): Promise<Connector[]> {
  return named(await startConnector(dir), taken)
}

type Started = { proc: ConnectorProcess; described: Described[] } | { failed: unknown }

async function startConnector(dir: string): Promise<Started> {
  const entry = entryOf(dir)
  if (!existsSync(entry))
    return { failed: new Error(`its entry ${relative(dir, entry)} is not there`) }
  const proc = new ConnectorProcess(entry)
  try {
    return { proc, described: await proc.start() }
  } catch (err) {
    proc.close()
    return { failed: err }
  }
}

// A started folder's connectors, unless one's name is taken already.
function named(s: Started, taken: string[]): Connector[] {
  if ('failed' in s) throw s.failed
  const twice = s.described.find((d) => taken.includes(d.manifest.name))
  if (twice) {
    s.proc.close()
    throw new Error(`a connector called ${twice.manifest.name} is loaded already`)
  }
  // a call for a connection on a person's computer goes to the process that computer runs
  const proc = s.proc
  return remoteConnectors(proc, s.described, (call, name) => {
    const computer = (call as Call & { computer?: string | null }).computer
    return computer ? bridges.processFor(computer, name, proc.entry) : proc
  })
}

// Where an installed connector keeps the PACK.json and SIGNATURE it came with.
const KEPT = '.pack'
const NOT_ADDED =
  'It was not added from a pack, so it loads only with developer: true in alpha.yaml.'

// What of an installed connector is not as it was packed, in words; none when every file is.
function changedSince(folder: string): string | null {
  const m = JSON.parse(readFileSync(join(folder, KEPT, 'PACK.json'), 'utf8')) as PackManifest
  const there = filesOf(folder)
  for (const f of Object.keys(m.files))
    if (!there.includes(f)) return `${f} is gone since it was installed`
  for (const f of there) {
    if (!(f in m.files)) return `${f} was added since it was installed`
    if (sha(readFileSync(join(folder, f))) !== m.files[f])
      return `${f} changed since it was installed`
  }
  return null
}

// An added connector loads as its pack brought it, unchanged since, or while the developer switch
// is on. Signing is not enforced (Kenil, 8 Dec): a pack signed or not is added the same way.
function vouched(folder: string, trust: Trust | undefined): void {
  if (!trust || trust.developer) return
  if (!existsSync(join(folder, KEPT, 'PACK.json'))) throw new Refused(NOT_ADDED)
  const changed = changedSince(folder)
  if (changed) throw new Refused(`${changed}: it loads only as its pack brought it.`)
}

// Every folder directly under dir that is a connector, in name order. The added set is given its
// trust: a folder loads as its pack brought it, or while the developer switch is on; the standard set
// ships with the app and is given none.
export async function loadSet(dir: string, taken: string[] = [], trust?: Trust): Promise<Loaded> {
  const out: Loaded = { connectors: [], failed: [] }
  if (!existsSync(dir)) return out
  const names = () => [...taken, ...out.connectors.map((c) => c.manifest.name)]
  const folders = readdirSync(dir)
    .sort()
    .map((name) => ({ name, folder: join(dir, name) }))
    .filter(
      ({ name, folder }) =>
        !name.startsWith('.') &&
        lstatSync(folder).isDirectory() &&
        existsSync(join(folder, 'package.json')),
    )
  // their processes start together; a name is judged in folder order, as before
  const started = folders.map(({ folder }) => ({
    folder,
    s: (async () => {
      vouched(folder, trust)
      // an added one runs with the SDK of the Alpha that starts it, whatever version added it
      if (trust) linkShared(folder)
      return startConnector(folder)
    })(),
  }))
  for (const { folder, s } of started) {
    try {
      out.connectors.push(...named(await s, names()))
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err)
      // the person reads what is wrong and what to do, never the system's own error (ENOENT):
      // a check's own words (a changed file, a manifest's missing part) are said as they are
      const code = (err as { code?: unknown } | null)?.code
      const system = typeof code === 'string' && /^E[A-Z]+$/.test(code)
      out.failed.push({
        folder,
        why: !system
          ? detail
          : code === 'ENOENT'
            ? 'its folder is not there any more. Add it again from where it is now'
            : 'it did not start. Whoever made it can look at what is wrong in it',
        detail,
      })
    }
  }
  return out
}

// Whether this Alpha offers a connector: one that comes with a plugin, only where that plugin is on
// (rules P1); and on a server, or a PC's Linux, none that reads the machine's own apps or folders,
// since there are none there to read: those are lent from a person's computer (the Bridge). One
// read as its person in Chrome (LinkedIn) is offered there too: its sign-in and its reads go to
// their computer.
export const offeredHere = (c: Connector, here: { plugins: string[]; hosted: boolean }): boolean =>
  (!c.manifest.plugin || here.plugins.includes(c.manifest.plugin)) &&
  (!here.hosted ||
    (c.manifest.runs ?? 'server') !== 'server' ||
    !['system', 'path'].includes(c.manifest.auth))

// What is wrong with a folder, for `pnpm connector check`: none means it loads.
export async function checkFolder(dir: string): Promise<string[]> {
  try {
    const entry = entryOf(dir)
    if (!existsSync(entry)) return [`Its entry ${relative(dir, entry)} is not there.`]
    const mod = (await import(pathToFileURL(entry).href)) as Record<string, unknown>
    const found = Array.isArray(mod.connectors)
      ? mod.connectors
      : mod.connector !== undefined
        ? [mod.connector]
        : []
    if (!found.length) return ['Its entry exports no connector (export const connector).']
    const taken: string[] = []
    const out: string[] = []
    for (const x of found) {
      out.push(...checkConnector(x, taken))
      const name = (x as { manifest?: { name?: unknown } })?.manifest?.name
      if (typeof name === 'string') taken.push(name)
    }
    return out
  } catch (err) {
    return [err instanceof Error ? err.message : String(err)]
  }
}

interface PackManifest {
  name: string // the first connector's, the folder's name under Alpha's connectors/
  title: string
  version: string
  names: string[] // every connector in it
  files: Record<string, string> // path in the folder: its SHA-256
}

const sha = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')

// The files a connector folder travels with: its own, and its packages as real files; not the
// shared ones, not pnpm's store (a folder installed with pnpm is asked for npm's flat layout).
function filesOf(root: string, dir = root, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    // nothing hidden travels (.git, .tsbuild, .DS_Store), nor a build folder
    if (e.name.startsWith('.') || e.name === 'build') continue
    // what only the repository's checks use: Node loads the folder as it is
    if (e.name.endsWith('.tsbuildinfo') || /^tsconfig(\..+)?\.json$/.test(e.name)) continue
    if (e.name.endsWith('.test.ts') || e.name.endsWith('.test.js')) continue
    const p = join(dir, e.name)
    const rel = relative(root, p)
    if (rel.startsWith('node_modules')) {
      if (rel === 'node_modules/.pnpm')
        throw new Refused(
          'Its packages are installed with pnpm, as links into a store: install them with npm first, so they are real folders that can travel.',
        )
      if (rel === 'node_modules/.bin' || SHARED.some((s) => rel === `node_modules/${s}`)) continue
      if (rel === 'node_modules/@alpha' || rel === 'node_modules/@types') continue // not at run time
    }
    const st = lstatSync(p)
    if (st.isSymbolicLink() && !rel.startsWith('node_modules'))
      throw new Refused(`${rel} is a link; a connector folder holds its files themselves.`)
    if (st.isSymbolicLink() && !existsSync(p)) continue // a link to nothing
    const target = st.isSymbolicLink() ? statSync(p) : st
    if (target.isDirectory()) filesOf(root, p, out)
    else if (target.isFile()) out.push(rel)
  }
  return out.sort()
}

// A connector's folder packed into one file: connector/ with its files, and PACK.json with their
// hashes. It loads first, so a folder that is not a connector is refused in words.
export async function pack(dir: string, outDir: string): Promise<string> {
  const problems = await checkFolder(dir)
  if (problems.length) throw new Refused(`That folder is not a connector: ${problems.join('; ')}`)
  const loaded = await loadConnector(dir)
  const first = loaded[0] as Connector
  if (isRemote(first)) first.remote.process.close()
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { version?: string }
  const version = pkg.version ?? '0.0.0'
  const stage = mkdtempSync(join(tmpdir(), 'alpha-cpack-'))
  try {
    const files: Record<string, string> = {}
    for (const f of filesOf(dir)) {
      const bytes = readFileSync(join(dir, f))
      files[f] = sha(bytes)
      mkdirSync(dirname(join(stage, 'connector', f)), { recursive: true })
      writeFileSync(join(stage, 'connector', f), bytes)
    }
    const m: PackManifest = {
      name: first.manifest.name,
      title: first.manifest.title,
      version,
      names: loaded.map((c) => c.manifest.name),
      files,
    }
    writeFileSync(join(stage, 'PACK.json'), `${JSON.stringify(m, null, 2)}\n`)
    mkdirSync(outDir, { recursive: true })
    const out = join(outDir, `${m.name}-${version}${PACK_SUFFIX}`)
    execFileSync('tar', ['-czf', out, '-C', stage, 'PACK.json', 'connector'], PLAIN_TAR)
    return out
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}

// What a pack says of itself, without opening it fully.
export function peek(file: string): { name: string; title: string; version: string } {
  const stage = mkdtempSync(join(tmpdir(), 'alpha-cpeek-'))
  try {
    try {
      execFileSync('tar', ['-xzf', file, '-C', stage, 'PACK.json'], { stdio: 'pipe' })
    } catch {
      throw new Refused('That file is not a connector pack.')
    }
    const m = JSON.parse(readFileSync(join(stage, 'PACK.json'), 'utf8')) as PackManifest
    return { name: m.name, title: m.title, version: m.version }
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}

// A pack opened and checked into Alpha's connectors/<name>: every file there with the hash it
// was packed with, nothing more; then the shared packages linked to the core's own copies. One of
// that name there already is kept aside (was), for whoever loads the new one to bring back or drop.
export interface Added {
  name: string
  dir: string
  was: string | null
}
export function unpack(file: string, connectorsDir: string): Added {
  // unpacked beside where it goes: a server's temporary folder is a disk of its own
  mkdirSync(connectorsDir, { recursive: true })
  const stage = mkdtempSync(join(connectorsDir, '.unpack-'))
  try {
    try {
      execFileSync('tar', ['-xzf', file, '-C', stage], { stdio: 'pipe' })
    } catch {
      throw new Refused('That file is not a connector pack.')
    }
    const mf = join(stage, 'PACK.json')
    if (!existsSync(mf))
      throw new Refused('That file is not a connector pack: it has no PACK.json.')
    const m = JSON.parse(readFileSync(mf, 'utf8')) as PackManifest
    const folder = join(stage, 'connector')
    const there = existsSync(folder) ? filesOf(folder) : []
    const listed = Object.keys(m.files).sort()
    if (JSON.stringify(there) !== JSON.stringify(listed))
      throw new Refused('That pack holds other files than it lists: it was changed after packing.')
    for (const f of listed)
      if (sha(readFileSync(join(folder, f))) !== m.files[f])
        throw new Refused(`That pack's ${f} is not as it was packed.`)
    if (!/^[a-z][a-z0-9-]{0,39}$/.test(m.name)) throw new Refused('That pack names no connector.')
    // signed or not, it goes in (Kenil, 8 Dec); it loads from then on only as it came
    const dir = join(connectorsDir, m.name)
    const aside = join(connectorsDir, `.was-${m.name}`)
    rmSync(aside, { recursive: true, force: true })
    const was = existsSync(dir) ? aside : null
    if (was) renameSync(dir, was)
    renameSync(folder, dir)
    // what it came with, kept beside it: each start checks it is still as it came
    mkdirSync(join(dir, KEPT))
    for (const f of ['PACK.json', SIGNATURE])
      if (existsSync(join(stage, f))) copyFileSync(join(stage, f), join(dir, KEPT, f))
    linkShared(dir)
    return { name: m.name, dir, was }
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}

// A folder added from Settings travels the same way: packed, then unpacked into Alpha's
// connectors/, so what is loaded is always a copy Alpha keeps.
export async function addFolder(dir: string, connectorsDir: string): Promise<Added> {
  const stage = mkdtempSync(join(tmpdir(), 'alpha-cadd-'))
  try {
    // a folder is the developer's own: the switch is asked for before this
    return unpack(await pack(dir, stage), connectorsDir)
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}

// The shared packages, linked to the core's own copies, so one SDK and one zod run (a second copy
// would be another Problem class, and the gates would not know its failures).
export function linkShared(dir: string): void {
  const require = createRequire(import.meta.url)
  for (const name of SHARED) {
    const at = join(dir, 'node_modules', name)
    rmSync(at, { recursive: true, force: true })
    mkdirSync(dirname(at), { recursive: true })
    symlinkSync(packageDir(require.resolve(name), name), at)
  }
}

// The real folder of a package, from a file it resolves to: Node keeps one module per real
// path, so a link to it runs the core's own copy.
function packageDir(file: string, name: string): string {
  let dir = dirname(realpathSync(file))
  for (;;) {
    const pkg = join(dir, 'package.json')
    if (existsSync(pkg) && JSON.parse(readFileSync(pkg, 'utf8')).name === name) return dir
    const up = dirname(dir)
    if (up === dir) throw new Error(`The package ${name} was not found beside ${file}.`)
    dir = up
  }
}

// A folder of Alpha's connectors/ removed for good, when nothing is connected through it.
export function removeFolder(connectorsDir: string, name: string): void {
  const dir = join(connectorsDir, name)
  if (!existsSync(dir)) throw new Refused(`There is no added connector called ${name}.`)
  rmSync(dir, { recursive: true, force: true })
}
