// A try: a module's script or automation run in a world of its own, so building or changing a
// module never writes the firm's rows (Kenil, 1 Dec: testing while building "can't corrupt data,
// it needs to be clean"; on mock data). The module, and every module whose tables it reads, is
// staged as a kit (makekit.ts) and installed into a fresh world with no rows; the made-up rows the
// try is given go in, shaped like the real ones and never copies of them; the run reads sites under
// the firm's own site walls (live, or the pages the try records) and connections only from answers
// the try gives; it sends nothing, and puts nothing in front of the person. What it left there is
// said, and that world is thrown away. A `pnpm kit test` case runs the same way (kittest.ts).
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type BrowserEngine, Problem } from '@alpha/connector-sdk'
import { Manifest, triggersOf } from '@alpha/kit-sdk'
import { parse } from 'yaml'
import { refusedBy } from '../gates/gates.ts'
import { keepComponent, kitComponents } from '../pages/components.ts'
import { Refused } from '../world/kinds.ts'
import { callFacts } from '../world/rules.ts'
import type { Module, Table } from '../world/shape/index.ts'
import { setBusinessCase } from '../world/shape/manifest.ts'
import { syncTabs } from '../world/tabs/store.ts'
import { World } from '../world/world.ts'
import { automations, stepScripts, syncAutomations } from './automations.ts'
import type { Drafts } from './drafts.ts'
import { installedKits } from './kits/index.ts'
import { fieldsOf } from './kits/shape.ts'
import { stage } from './makekit.ts'
import { AutomationRunner } from './runs/index.ts'
import { asksBeforeSites, moduleNetwork, onList } from './runs/reach.ts'
import type { RunFor, RunPlace } from './runs/types.ts'
import { noteFlowTried, noteTried, releaseTried } from './tried.ts'

type Values = Record<string, unknown>

export interface TryAsk {
  automation?: string // by its name, or its file's
  step?: string // one step of that workflow, by name, handed what input gives it (rows, handed)
  script?: string // by its name (scripts/<name>/) or its path
  input?: Values
  // made-up rows by table, values by field name; a relation by the name of a made-up row there
  rows?: Record<string, Values[]>
  // a row's button pressed: on the made-up row of this name (in the button's table)
  on?: string
  pages?: Record<string, unknown> // by address: what a site shows there; any other is read live
  // connections the try reads, each read's answer given (made-up), as a kit's test gives them
  connections?: {
    connector: string
    account: string
    reads: { read: string; input?: Values | undefined; answer: unknown }[]
  }[]
}

export interface TryOutcome {
  state: string // ok, failed or stopped
  words: string
  result: unknown
  // what the run left in the try's world, by table: rows added, changed or removed
  left: { table: string; added: Values[]; changed: Values[]; removed: Values[] }[]
  drafted: { to: string; subject: string }[] // what it would have put to the person to send
  asked: string[] // what it would have asked the person on a card
  refused: string[]
  switched_on?: string[] // automations the wall paused, on now that their code's try passed
}

const CTX = { actor: { kind: 'alpha' as const } }

// The firm's own site walls, on a try's live read: a Never closes the site, and where the owner
// asks before new sites, a try reads only those on the module's list (no card is raised for a try).
function siteWall(real: World, module: Module, url: string, who: RunFor): void {
  let host: string
  try {
    host = new URL(url).host.toLowerCase()
  } catch {
    throw new Refused(`That is not a link: ${url}`)
  }
  const denied = real.rules.judge(
    callFacts({
      effect: 'outward',
      tool: 'network',
      site: host,
      modules: [module.id],
      automation: null,
      user: who.user,
      onItsOwn: true,
    }),
  ).never
  if (denied) throw new Refused(refusedBy(denied))
  if (asksBeforeSites(real) && !onList(moduleNetwork(module), host))
    throw new Refused(
      `${host} is not on ${module.name}'s list, and the person asks before new sites: a try reads only the sites on its list. Give the page in pages, or ask the person.`,
    )
}

// A runner for the try's world: a site read live passes the firm's walls first, and a site that
// wants a sign-in says so in the try, never with a card.
class TryRunner extends AutomationRunner {
  real: World
  realModule: Module
  constructor(
    world: World,
    engine: () => BrowserEngine,
    from: AutomationRunner,
    real: World,
    m: Module,
  ) {
    super(world, engine, {
      owner: from.owner,
      ask: from.ask,
      judge: from.judgeAsk,
      judgeLines: from.linesAsk,
      write: from.writeAsk,
    })
    this.real = real
    this.realModule = m
  }
  override reach(_module: RunPlace, url: string, _runId: string, who: RunFor): void {
    siteWall(this.real, this.realModule, url, who)
  }
  override wantsSignIn(): void {}
  // an agent is never woken in a try: the step says it would be, and the ones after it run on
  override readonly wakesNobody = true
}

// Each table's rows by id, by field name, to say what a run changed.
function snapshot(world: World, tables: Table[]): Map<string, Map<string, Values>> {
  return new Map(
    tables.map((t) => [
      t.name,
      new Map(world.records.list(t.id).map((r) => [r.id, byName(t, r.values)])),
    ]),
  )
}

function byName(t: Table, values: Values): Values {
  const out: Values = {}
  for (const [slug, v] of Object.entries(values)) {
    const f = t.fields.find((x) => x.slug === slug)
    if (f) out[f.name] = v
  }
  return out
}

// The made-up rows, each table's after the tables its relations point at; a relation's value by
// the name of a made-up row there (or its id), a list for a relation holding several.
function seed(world: World, rows: Record<string, Values[]>): Map<string, string> {
  const ids = new Map<string, string>() // table:name → id
  const pending = Object.entries(rows)
  for (let pass = 0; pending.length && pass <= pending.length; pass++)
    for (let i = 0; i < pending.length; i++) {
      const [name, list] = pending[i] as [string, Values[]]
      const t = world.shape.table(name)
      if (!t)
        throw new Refused(`The try gives rows for ${name}, which the module has no table called.`)
      const targets = t.fields.filter((f) => f.kind === 'relation' && f.relatesTo)
      const waits = targets.some(
        (f) =>
          f.relatesTo !== t.id &&
          pending.some(([n]) => world.shape.table(n)?.id === f.relatesTo) &&
          list.some((r) => r[f.name] != null),
      )
      if (waits && pass < pending.length) continue
      const named = (f: (typeof targets)[number], v: unknown): unknown => {
        const one = (x: unknown) => {
          const there = world.shape.table(f.relatesTo as string)
          return ids.get(`${there?.name}:${String(x).toLowerCase()}`) ?? x
        }
        return Array.isArray(v) ? v.map(one) : one(v)
      }
      const values = list.map((r) =>
        Object.fromEntries(
          Object.entries(r).map(([k, v]) => {
            const f = targets.find((x) => x.name.toLowerCase() === k.toLowerCase())
            return [k, f && v != null ? named(f, v) : v]
          }),
        ),
      )
      if (values.length) {
        const made = world.records.add(
          t.id,
          values.map((v) => ({
            values: v,
            provenance: { kind: 'estimated', basis: 'made up for a try' },
          })),
          CTX,
        )
        const now = world.shape.table(t.id) ?? t
        for (const id of made) {
          const r = world.records.get(id)
          const n = r ? world.rowName(now, r.record.values) : ''
          if (n) ids.set(`${t.name}:${n.toLowerCase()}`, id)
        }
      }
      pending.splice(i, 1)
      i--
    }
  return ids
}

// The module and every module it reads, each staged as a kit in a folder of its own under root,
// the ones read first: the folders in the order to install them, and each module's kit name.
export function stageModule(
  real: World,
  module: Module,
  root: string,
): { order: string[]; names: Map<string, string>; dir: string } {
  const kits = installedKits(real)
  const names = new Map<string, string>()
  const order: string[] = []
  const staging = (m: Module): string => {
    const known = names.get(m.id)
    if (known) return known
    let name = m.name
    try {
      const y = parse(readFileSync(join(m.dir, 'module.yaml'), 'utf8')) as { name?: unknown } | null
      name = String(y?.name ?? m.name)
    } catch {
      // a module whose file is not there yet is staged by its name
    }
    names.set(m.id, name)
    const dir = join(root, 'kits', m.id)
    stage(
      real,
      m,
      kits.some((k) => k.module === m.id),
      { into: dir, beside: staging },
    )
    order.push(dir)
    return name
  }
  staging(module)
  return { order, names, dir: join(root, 'kits', module.id) }
}

// The staged modules made in a world of their own, together: every module and its tables first,
// then every relation (two modules may each point at the other: Jobs reads Billing's invoices,
// Billing's invoices point at Jobs' jobs), then the summaries; their files, text and documents;
// their automations, paused, and their tabs. What a kit's install does, without its walls on what
// a kit may name, since these are the firm's own modules as they are. The module tried, made.
export async function buildTogether(world: World, order: string[], main: string): Promise<Module> {
  const staged = order.map((dir) => ({
    dir,
    manifest: Manifest.parse({
      version: '0.1.0',
      ...(parse(readFileSync(join(dir, 'module.yaml'), 'utf8')) as object),
    }),
  }))
  const made = new Map<string, Module>()
  for (const { dir, manifest } of staged) {
    const m = world.shape.makeModule(manifest.title ?? manifest.name, CTX, manifest.name)
    made.set(dir, m)
    for (const place of ['NOTES.md', 'pages', 'scripts', 'workflows', 'skills', 'files', 'tests'])
      if (existsSync(join(dir, place)))
        cpSync(join(dir, place), join(m.dir, place), { recursive: true })
    for (const c of kitComponents(dir)) keepComponent(world, c.name, c.code)
    if (manifest.business_case) setBusinessCase(world.shape, m, manifest.business_case, 'kit', CTX)
    for (const spec of manifest.tables)
      world.shape.makeTable(m.id, spec.name, fieldsOf(spec, 'plain'), CTX, {
        ...(spec.about ? { about: spec.about, aboutBy: 'kit' } : {}),
        ...(spec.setup ? { setup: true } : {}),
        key: spec.name,
      })
  }
  const tableOf = (name: string) => world.shape.table(name)?.id ?? name
  for (const sort of ['relation', 'summary'] as const)
    for (const { manifest } of staged)
      for (const spec of manifest.tables) {
        const fields = fieldsOf(spec, sort, tableOf)
        const t = world.shape.table(spec.name)
        if (t && fields.length) world.shape.addFields(t.id, fields, CTX)
      }
  for (const { dir, manifest } of staged) {
    const m = made.get(dir) as Module
    for (const spec of manifest.tables) {
      const t = world.shape.table(spec.name)
      if (!t) continue
      if (spec.text) world.shape.setWritten(t.id, { text: spec.text })
      if (spec.documents?.length) world.shape.setDocuments(t.id, spec.documents, CTX)
    }
    // its module.yaml as staged, its tabs and uses with it, then its automations and tabs read in
    cpSync(join(dir, 'module.yaml'), join(m.dir, 'module.yaml'))
    syncAutomations(world, m, 'paused')
  }
  for (const m of made.values()) syncTabs(world, m)
  return made.get(main) as Module
}

// The try itself: staged, made, seeded, run, said, thrown away.
export async function tryModule(
  real: World,
  module: Module,
  ask: TryAsk,
  live: { browser: () => BrowserEngine; runner: AutomationRunner },
  who: RunFor,
): Promise<TryOutcome> {
  if (!ask.automation && !ask.script) throw new Refused('Name the workflow or the script to try.')
  const root = mkdtempSync(join(tmpdir(), 'alpha-try-'))
  let world: World | null = null
  try {
    const { order, dir } = stageModule(real, module, root)
    world = await World.open(join(root, 'home', 'tenants', 't_try'))
    const own = await buildTogether(world, order, dir)
    const tables = world.shape.tables()
    const ids = seed(world, ask.rows ?? {})
    const pages = ask.pages ?? {}
    const page = (url: string) => {
      const p = pages[url] as { fail?: unknown; kind?: unknown } | null
      if (p && typeof p.fail === 'string')
        throw new Problem(
          p.fail,
          p.kind === 'blocked' || p.kind === 'sign_in' || p.kind === 'gone' ? p.kind : 'other',
        )
      return p
    }
    const engine = () =>
      ({
        as: (reader: string) => ({
          open: async (url: string) =>
            url in pages ? page(url) : live.browser().as(reader).open(url),
          extract: async (url: string, spec: unknown) =>
            url in pages
              ? page(url)
              : live
                  .browser()
                  .as(reader)
                  .extract(url, spec as Parameters<BrowserEngine['extract']>[1]),
        }),
      }) as unknown as BrowserEngine
    const runner = new TryRunner(world, engine, live.runner, real, module)
    // its connections answer only from what the try gives; a read with none fails it, in words
    const w = world
    const reads = new Map<string, NonNullable<TryAsk['connections']>[number]['reads']>()
    for (const k of ask.connections ?? []) {
      const made = w.connections.add(k.connector, k.account, null, k.connector, CTX)
      reads.set(made.id, k.reads)
    }
    runner.connections = {
      list: (connector) =>
        w.connections
          .list()
          .filter((k) => k.connector.toLowerCase() === connector.toLowerCase())
          .map((k) => ({ id: k.id, account: k.account, state: k.state, lastReadAt: null })),
      read: async (id, read, input) => {
        const found = (reads.get(id) ?? []).find(
          (r) =>
            r.read === read &&
            (!r.input ||
              Object.entries(r.input).every(
                ([key, v]) => JSON.stringify(input[key]) === JSON.stringify(v),
              )),
        )
        if (!found)
          throw new Refused(
            `A try reads no real connection: give ${read} ${JSON.stringify(input)} its answer in connections.`,
          )
        return structuredClone(found.answer)
      },
    }
    // what it would put to the person to send: said, never drafted
    const drafted: TryOutcome['drafted'] = []
    runner.drafts = {
      propose: async (d: { message: { to: string; subject: string } }) => {
        drafted.push({ to: d.message.to, subject: d.message.subject })
        return { draft: null, words: 'A try drafts nothing: this is what it would draft.' }
      },
      outcomes: () => [], // nothing was ever drafted, so nothing was decided
    } as unknown as Drafts
    const before = snapshot(world, tables)
    const press = ask.on
    const input: Values = { ...(ask.input ?? {}) }
    let out: { state: string; words: string; result: unknown }
    if (ask.automation) {
      const a = automations(world, own.id).find(
        (x) =>
          x.name.toLowerCase() === (ask.automation as string).toLowerCase() ||
          x.file?.replace(/^(automations|workflows)\//, '').replace(/\.md$/, '') === ask.automation,
      )
      if (!a) throw new Refused(`${module.name} has no workflow called ${ask.automation}.`)
      // a try proves the run that will happen: it is handed only what its own runs are handed
      // (Kenil's journeys, 1 Dec: a reader tried with a url its morning run never had)
      const handed = new Set(['lastRun', 'decided'])
      for (const t of triggersOf(a.trigger)) {
        if ('filed' in t) handed.add('filed')
        if ('row' in t) handed.add('row')
      }
      // a try of one step of it (D14): that step, handed what the steps before it would hand it
      if (ask.step) for (const k of ['step', 'rows', 'handed']) handed.add(k)
      const extra = Object.keys(input).filter((k) => !handed.has(k))
      if (extra.length)
        throw new Refused(
          `${a.name}'s own runs are never handed ${extra.join(', ')}, so a try with ${extra.length === 1 ? 'it' : 'them'} proves a run that will not happen. Put what it needs in its file (runs: { script, input: { … } }) or in a setup row its script reads, keep it, and try it again; input is for trying a script by name.`,
        )
      if (press) {
        const trig = (Array.isArray(a.trigger) ? a.trigger : [a.trigger]).find(
          (t): t is { row: string; button: string } => !!t && 'row' in t,
        )
        if (!trig) throw new Refused(`${a.name} is not a row's button.`)
        const id = ids.get(`${trig.row}:${press.toLowerCase()}`)
        if (!id) throw new Refused(`The try gives no row ${press} in ${trig.row} to press it on.`)
        input.row = { id, table: trig.row }
      }
      if (ask.step && !a.steps.some((s) => s.name.toLowerCase() === ask.step?.toLowerCase()))
        throw new Refused(
          `${a.name} has no step called ${ask.step}: its steps are ${a.steps.map((s) => s.name).join(', ')}.`,
        )
      out = await runner.runAutomation(a, who, input, {
        asked: true,
        ...(ask.step ? { only: ask.step } : {}),
      })
    } else {
      const s = ask.script as string
      const path = /^scripts\//.test(s) ? s : `scripts/${s.replace(/\/?(run\.js)?$/, '')}/run.js`
      out = await runner.runScript(own, path, input, `A try of ${s}`, null, who)
    }
    const after = snapshot(world, world.shape.tables())
    const refused = world
      .lines({ kinds: ['run_step'] })
      .filter((l) => l.words.startsWith('Refused: '))
      .map((l) => l.words)
    // a try that worked notes the code it ran, so its automation may run on the firm's rows
    const tried = automations(world, own.id).find(
      (x) => x.name.toLowerCase() === ask.automation?.toLowerCase(),
    )
    const ran = ask.script
      ? [ask.script]
      : tried
        ? stepScripts({
            steps: tried.steps.filter(
              (s) => !ask.step || s.name.toLowerCase() === ask.step.toLowerCase(),
            ),
          })
        : []
    const paths = ran.map((r) =>
      /^scripts\//.test(r) ? r : `scripts/${r.replace(/\/?(run\.js)?$/, '')}/run.js`,
    )
    // an automation the wall paused for this code goes on now (rules D15)
    const switched: string[] = []
    if (out.state === 'ok' && !refused.length)
      for (const path of paths) {
        noteTried(real, module, path, ask.automation ?? path)
        switched.push(...releaseTried(real, module, path))
      }
    // and a whole workflow's, from its first step to its last (rules D17)
    if (out.state === 'ok' && !refused.length && tried && !ask.step)
      noteFlowTried(real, module, tried.name)
    const left: TryOutcome['left'] = []
    for (const [table, rows] of after) {
      const was = before.get(table) ?? new Map()
      const added = [...rows].filter(([id]) => !was.has(id)).map(([, v]) => v)
      const changed = [...rows]
        .filter(([id, v]) => was.has(id) && JSON.stringify(was.get(id)) !== JSON.stringify(v))
        .map(([, v]) => v)
      const removed = [...was].filter(([id]) => !rows.has(id)).map(([, v]) => v)
      if (added.length || changed.length || removed.length)
        left.push({ table, added, changed, removed })
    }
    return {
      state: out.state,
      words: out.words,
      result: out.result ?? null,
      left,
      drafted,
      asked: world.cards.waiting().map((c) => c.words),
      refused,
      ...(switched.length ? { switched_on: switched } : {}),
    }
  } finally {
    world?.close()
    rmSync(root, { recursive: true, force: true })
  }
}
