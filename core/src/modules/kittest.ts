// `alpha kit test <dir>`: a kit's skills run against a fixture world and recorded
// answers, without the model, and the rows they land are compared with what the kit's test
// expects. A case is tests/<name>.yaml in the kit: which automation or script, its input, the rows to
// seed, the pages a browser call gets, the model's recorded answers, and what to expect. `then`
// runs it again in the same world, each time with the pages a site shows by then and what to
// expect of that run (a reader's second read: a new listing, a changed one, one gone), and with
// what the person did in between: values typed over rows (`change`) and rows removed (`remove`).
// A kit that uses another's tables is tested with it: the kits it uses are installed first, each
// from the folder beside it, so a case can seed their tables too. A kit that reads through a
// connector's connections is tested on recorded answers: `connections` names each connection
// and what each read gives, and a read the case has no answer for fails it. A refusal by a wall fails the
// case. `--record` runs the model for real and writes its answers into the case, to replay from
// then on.
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { type BrowserEngine, Problem } from '@alpha/connector-sdk'
import { KitTestCase, Manifest, type TestReads } from '@alpha/kit-sdk'
import { parse, stringify } from 'yaml'
import { z } from 'zod'
import { askModel } from '../engine/ask.ts'
import type { Ask } from '../files/reading.ts'
import { Refused } from '../world/kinds.ts'
import type { Module, Table } from '../world/shape/index.ts'
import { World } from '../world/world.ts'
import { automations } from './automations.ts'
import { install } from './kits/index.ts'
import { AutomationRunner } from './runs/index.ts'
import { seed } from './seed.ts'

// a case, with its words, is the kit format's (kit-sdk/src/tests.ts)
const Case = KitTestCase
type Reads = z.infer<typeof TestReads>

export interface KitTestReport {
  passed: string[]
  failed: { name: string; why: string }[]
}

const keyOf = (prompt: string, schema: unknown) =>
  createHash('sha256')
    .update(`${prompt}\n${JSON.stringify(schema)}`)
    .digest('hex')
    .slice(0, 16)

export async function kitTest(
  dir: string,
  // ask: the model the core answers with, when a case is recorded from inside Alpha (a module's
  // own tests, run by the module tool)
  // build: how the case's world is made, in place of installing the kit and the kits beside it (a
  // module made here and the modules it reads, made together: trial.ts buildTogether)
  options: {
    record?: boolean
    only?: string
    ask?: Ask
    build?: (world: World) => Promise<Module>
  } = {},
): Promise<KitTestReport> {
  const testsDir = join(dir, 'tests')
  const files = existsSync(testsDir)
    ? readdirSync(testsDir)
        .filter((f) => f.endsWith('.yaml'))
        .sort()
    : []
  const report: KitTestReport = { passed: [], failed: [] }
  for (const f of files) {
    const name = f.replace(/\.yaml$/, '')
    if (options.only && name !== options.only) continue
    try {
      await runCase(dir, join(testsDir, f), options.record ?? false, options.ask, options.build)
      report.passed.push(name)
    } catch (err) {
      report.failed.push({ name, why: err instanceof Error ? err.message : String(err) })
    }
  }
  return report
}

// A test stands in for the agent a step wakes and the person one asks, as a try does: nobody is woken
// or asked, and the steps after go on, the rows asked about as if approved.
class TestRunner extends AutomationRunner {
  override readonly wakesNobody = true
}

async function runCase(
  dir: string,
  file: string,
  record: boolean,
  given?: Ask,
  build?: (world: World) => Promise<Module>,
): Promise<void> {
  const parsed = Case.safeParse(parse(readFileSync(file, 'utf8')) ?? {})
  if (!parsed.success) throw new Refused(`The case is not right: ${z.prettifyError(parsed.error)}`)
  const c = parsed.data
  if (!c.automation && !c.script)
    throw new Refused('A case names an automation, or a script to run.')
  const home = mkdtempSync(join(tmpdir(), 'alpha-kit-test-'))
  const world = await World.open(join(home, 'tenants', 't_test'))
  const recorded = new Map(c.answers.map((a) => [a.key, a.answer]))
  const learned: KitTestCase['answers'] = []
  try {
    const ctx = { actor: { kind: 'alpha' as const } }
    if (!build) for (const used of usedKits(dir)) await install(world, used, ctx)
    const module = build ? await build(world) : await install(world, dir, ctx)
    // the pages recorded are sites the kit may read in the test
    let pages = c.pages
    const hosts = [c.pages, ...c.then.map((t) => t.pages)].flatMap((p) =>
      Object.keys(p).map((u) => new URL(u).host),
    )
    if (hosts.length) {
      const manifest = join(module.dir, 'module.yaml')
      const m = (parse(readFileSync(manifest, 'utf8')) ?? {}) as Record<string, unknown>
      const list = Array.isArray(m.network) ? m.network.map(String) : []
      writeFileSync(manifest, stringify({ ...m, network: [...new Set([...list, ...hosts])] }))
    }
    // seeded as a try seeds them: a table after those its relations point at, and a relation's
    // value by the name of a row the case seeds there
    seed(world, c.rows, 'test')
    const page = (url: string) => {
      if (!(url in pages)) throw new Refused(`The case has no page recorded for ${url}.`)
      const p = pages[url] as { fail?: unknown; kind?: unknown } | null
      if (p && typeof p.fail === 'string')
        throw new Problem(
          p.fail,
          p.kind === 'blocked' || p.kind === 'sign_in' || p.kind === 'gone' ? p.kind : 'other',
        )
      return p
    }
    const engine = {
      as() {
        return this
      },
      open: async (url: string) => page(url),
      extract: async (url: string) => page(url),
    } as unknown as BrowserEngine
    const real = record ? (given ?? askModel(world.paths.dir)) : null
    const ask: Ask = async (prompt, schema) => {
      const key = keyOf(prompt, schema)
      if (recorded.has(key)) return { answer: recorded.get(key), tokens: 0 }
      if (!real)
        throw new Refused(
          'The script asked the model something this case has no answer recorded for; run the test with --record once.',
        )
      const out = await real(prompt, schema)
      learned.push({ key, about: prompt.slice(0, 120).replace(/\s+/g, ' '), answer: out.answer })
      return out
    }
    // every model call a case makes, its judged lines' too, is answered from what it recorded
    const runner = new TestRunner(world, () => engine, {
      owner: null,
      ask,
      judge: ask,
      judgeLines: ask,
    })
    // the case's connections, each read answered from what it recorded
    const reads = new Map<string, Reads>()
    for (const k of c.connections) {
      const made = world.connections.add(k.connector, k.account, null, k.connector, ctx)
      if (k.state && k.state !== 'connected')
        world.connections.setState(made.id, k.state, 'the test', 'the test', ctx)
      reads.set(made.id, k.reads)
    }
    runner.connections = {
      list: (connector) =>
        world.connections
          .list()
          .filter((k) => k.connector.toLowerCase() === connector.toLowerCase())
          .map((k) => ({ id: k.id, account: k.account, state: k.state, lastReadAt: null })),
      read: async (id, read, input) => {
        const found = (reads.get(id) ?? []).find(
          (r) => r.read === read && (!r.input || matches(input, r.input)),
        )
        if (!found)
          throw new Refused(
            `The case has no answer recorded for ${read} ${JSON.stringify(input)} through ${world.connections.get(id)?.account ?? id}.`,
          )
        return structuredClone(found.answer)
      },
    }
    // A row's button's row named by a seeded row's name, handed as the button hands it: { id, table }
    const rowNamed = (input: Record<string, unknown>): Record<string, unknown> => {
      const r = input.row as { table?: unknown; name?: unknown; id?: unknown } | undefined
      if (!r || r.id || typeof r.table !== 'string' || typeof r.name !== 'string') return input
      const t = world.shape.ownTable(module.id, r.table)
      const found = t && world.records.list(t.id).find((x) => world.rowName(t, x.values) === r.name)
      if (!t || !found)
        throw new Refused(`The case hands a row ${r.name} in ${r.table}, which it does not seed.`)
      return { ...input, row: { id: found.id, table: t.name } }
    }
    // One run and what it is expected to leave; `nth` names a later run in what a failure says.
    const run = async (given: Record<string, unknown>, expect: KitTestCase['expect'], nth = '') => {
      const input = rowNamed(given)
      const out = c.automation
        ? await (async () => {
            const a = automations(world, module.id).find((x) => x.name === c.automation)
            if (!a) throw new Refused(`The kit has no automation called ${c.automation}.`)
            // a kit's test is its author asking: a paused automation runs for it
            return runner.runAutomation(a, undefined, input, { asked: true })
          })()
        : await runner.runScript(module, c.script as string, input, 'the test', null)
      const refused = world
        .lines({ kinds: ['run_step'] })
        .filter((l) => l.words.startsWith('Refused: '))
        .map((l) => l.words)
      if (refused.length) throw new Refused(refused.join(' '))
      if (out.state !== expect.state)
        throw new Refused(`${nth}The run ended ${out.state}, not ${expect.state}: ${out.words}`)
      if (expect.words && !new RegExp(expect.words).test(out.words))
        throw new Refused(`${nth}The run said "${out.words}", not /${expect.words}/.`)
      if (expect.result !== undefined && !matches(out.result, expect.result))
        throw new Refused(
          `${nth}The run returned ${JSON.stringify(out.result)}, not ${JSON.stringify(expect.result)}.`,
        )
      for (const [tableName, rows] of Object.entries(expect.rows)) {
        const t = world.shape.table(tableName)
        if (!t) throw new Refused(`The case expects rows in ${tableName}, which is not there.`)
        const landed = world.records.list(t.id).map((r) => byName(t, r.values))
        // said as a person reads it, since Ready shows it to them: what was looked for, and what
        // the table's rows hold in those same fields
        for (const want of rows)
          if (!landed.some((have) => matches(have, want))) {
            const held = landed
              .slice(0, 5)
              .map((have) => said(Object.fromEntries(Object.keys(want).map((k) => [k, have[k]]))))
            throw new Refused(
              `${nth}No row in ${t.name} has ${said(want)}; the table holds ${landed.length ? `${landed.length} row${landed.length === 1 ? '' : 's'}: ${held.join(' | ')}${landed.length > 5 ? ' and more' : ''}` : 'no rows'}.`,
            )
          }
      }
      // the tasks open on the list after the run, each said as the person would read it
      if (expect.tasks) {
        const open = world.tasks.list({ open: true }).map((k) => {
          const row = k.place.row ? world.records.get(k.place.row) : undefined
          return {
            title: k.title,
            due: k.due?.slice(0, 10) ?? null,
            priority: k.priority,
            on: row ? world.rowName(row.table, row.record.values) : null,
          }
        })
        const shown = open
          .map((k) => `${k.title}${k.due ? `, due ${k.due}` : ''}${k.on ? `, on ${k.on}` : ''}`)
          .join(' | ')
        if (!expect.tasks.length && open.length)
          throw new Refused(`${nth}No task was expected; the list holds ${shown}.`)
        for (const want of expect.tasks)
          if (
            !open.some(
              (k) =>
                new RegExp(want.title, 'i').test(k.title) &&
                (!want.due || k.due === want.due) &&
                (!want.priority || k.priority === want.priority) &&
                (!want.on || k.on === want.on),
            )
          )
            throw new Refused(
              `${nth}No task on the list is ${[`titled /${want.title}/`, want.due ? `due ${want.due}` : '', want.priority ? `${want.priority} priority` : '', want.on ? `on ${want.on}` : ''].filter(Boolean).join(', ')}; ${open.length ? `the list holds ${shown}` : 'the list is empty'}.`,
            )
      }
    }
    await run(c.input, c.expect)
    for (const [n, later] of c.then.entries()) {
      pages = later.pages
      for (const [account, given] of Object.entries(later.reads ?? {})) {
        const k = world.connections.list().find((x) => x.account === account)
        if (!k) throw new Refused(`Run ${n + 2}: the case has no connection for ${account}.`)
        reads.set(k.id, given)
      }
      byHand(world, later, `Run ${n + 2}: `)
      await run(later.input ?? c.input, later.expect, `Run ${n + 2}: `)
    }
    if (learned.length) {
      const raw = (parse(readFileSync(file, 'utf8')) ?? {}) as Record<string, unknown>
      const answers = Array.isArray(raw.answers) ? raw.answers : []
      writeFileSync(file, stringify({ ...raw, answers: [...answers, ...learned] }))
    }
  } finally {
    world.close()
    rmSync(home, { recursive: true, force: true })
  }
}

// A row's values as words: Flag: Never counted, Parts: 3.
const said = (values: Record<string, unknown>): string =>
  Object.entries(values)
    .map(
      ([k, v]) =>
        `${k}: ${v === undefined || v === null ? 'nothing' : typeof v === 'object' ? JSON.stringify(v) : String(v)}`,
    )
    .join(', ')

// The kits a kit uses, each from the folder beside it whose module.yaml names it, and the ones
// those use, first. One that is not beside it is left for the install to say. A connection's own
// tables, made in Alpha by its connector, come from a stand-in beside it named as the connector is.
function usedKits(dir: string, seen = new Set<string>()): string[] {
  const read = (d: string) => {
    const file = join(d, 'module.yaml')
    return existsSync(file) ? Manifest.safeParse(parse(readFileSync(file, 'utf8'))).data : undefined
  }
  const beside = resolve(dir, '..')
  const named = new Map<string, string>()
  for (const f of readdirSync(beside)) {
    const name = read(join(beside, f))?.name
    if (name) named.set(name, join(beside, f))
  }
  const out: string[] = []
  for (const u of read(dir)?.uses ?? []) {
    const at = u.kit
      ? named.get(u.kit)
      : [...named].find(
          ([n]) => u.tables.length && n.toLowerCase() === u.connector?.toLowerCase(),
        )?.[1]
    if (!at || seen.has(at) || at === resolve(dir)) continue
    seen.add(at)
    out.push(...usedKits(at, seen), at)
  }
  return out
}

// What the person did before a later run: values typed over rows, as the window writes them (a
// stated value, kept over what a script gives), and rows removed.
function byHand(world: World, later: KitTestCase['then'][number], nth: string): void {
  const ctx = { actor: { kind: 'person' as const, id: 'the test' } }
  const find = (tableName: string, want: Record<string, unknown>) => {
    const t = world.shape.table(tableName)
    if (!t) throw new Refused(`${nth}The case changes rows in ${tableName}, which is not there.`)
    const row = world.records.list(t.id).find((r) => matches(byName(t, r.values), want))
    if (!row) throw new Refused(`${nth}No row in ${t.name} has ${said(want)} to change.`)
    return { t, row }
  }
  for (const [tableName, changes] of Object.entries(later.change))
    for (const c of changes) {
      const { t, row } = find(tableName, c.row)
      // the person's own word, as the window's route says it (rules A1)
      const words = `Set ${Object.keys(c.set).join(', ')} on ${world.rowName(t, row.values)}`
      world.records.change(t.id, [{ id: row.id, values: c.set, provenance: { kind: 'stated' } }], {
        ...ctx,
        byHand: { words },
      })
    }
  for (const [tableName, rows] of Object.entries(later.remove))
    for (const want of rows) {
      const { t, row } = find(tableName, want)
      world.records.remove(t.id, [row.id], ctx)
    }
}

function byName(t: Table, values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [slug, v] of Object.entries(values)) {
    const f = t.fields.find((x) => x.slug === slug)
    out[f?.name ?? slug] = v
  }
  return out
}

// `want` is matched by every key it gives; a field named in want is found by name or slug.
function matches(have: unknown, want: unknown): boolean {
  if (want === null || typeof want !== 'object')
    return JSON.stringify(have) === JSON.stringify(want)
  if (Array.isArray(want)) return Array.isArray(have) && want.every((w, i) => matches(have[i], w))
  if (have === null || typeof have !== 'object') return false
  const h = have as Record<string, unknown>
  return Object.entries(want as Record<string, unknown>).every(([k, v]) => {
    const key = k in h ? k : Object.keys(h).find((x) => x.toLowerCase() === k.toLowerCase())
    return key !== undefined && matches(h[key], v)
  })
}
