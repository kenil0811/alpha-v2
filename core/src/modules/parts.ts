// A door for every part of a module (the Module builder redesign, step 2): what module.yaml holds
// beyond the tables the core writes from the world — its tabs, what it reads through, a table's
// rules written as text, the kinds of document a table takes — set one part at a time, checked by
// the kit format's schema and by `pnpm kit check` on the module as it would then be, journaled,
// committed and read in at once, as an install reads a kit. The module is also read whole in the
// kit format, checked, and its own tests run, each in a world of its own (trial.ts, kittest.ts).
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { checkKit, kitNotes, Story, Tab, TextSpec, Use } from '@alpha/kit-sdk'
import { parse, stringify } from 'yaml'
import { z } from 'zod'
import { config } from '../config.ts'
import type { Ask } from '../files/reading.ts'
import { Refused } from '../world/kinds.ts'
import { maintainerOf, managedBy, refuseManaged } from '../world/maintained.ts'
import { readersOf, readsOf } from '../world/reads.ts'
import { asks } from '../world/shape/asks.ts'
import type { Module, WriteCtx, Written } from '../world/shape/index.ts'
import { syncTabs } from '../world/tabs/store.ts'
import { textSpecOf } from '../world/text.ts'
import type { World } from '../world/world.ts'
import { commitAll } from './git.ts'
import { installedKits } from './kits/index.ts'
import { kitTest } from './kittest.ts'
import { buildTogether, stageModule } from './trial.ts'

export const PARTS = ['tabs', 'uses', 'story', 'text', 'documents'] as const
export type Part = (typeof PARTS)[number]

// Each part's value, as the kit format says it (kit-sdk), and whether it sits on a table.
const VALUE: Record<Part, { schema: z.ZodType; onTable: boolean; words: string }> = {
  tabs: { schema: z.array(Tab), onTable: false, words: 'its tabs' },
  uses: { schema: z.array(Use), onTable: false, words: 'what it reads through' },
  story: { schema: Story.nullable(), onTable: false, words: 'what happens in it' },
  text: { schema: TextSpec.nullable(), onTable: true, words: 'rules written as text' },
  documents: {
    schema: z.array(z.string().min(1)).nullable(),
    onTable: true,
    words: 'the kinds of document it takes',
  },
}

const yamlOf = (m: Module): Record<string, unknown> => {
  const file = join(m.dir, 'module.yaml')
  return existsSync(file)
    ? ((parse(readFileSync(file, 'utf8')) ?? {}) as Record<string, unknown>)
    : {}
}

// Whose the module is: the firm's own, made here, or a kit's (who keeps it, whether it is managed).
function whose(world: World, m: Module): string {
  const kit = installedKits(world).find((k) => k.module === m.id)
  if (!kit) return 'the firm’s own, made here: everything in it is theirs to change'
  const managed = !!managedBy(world, m.id)
  return `from the kit ${kit.kit} ${kit.version}${kit.maintainer ? `, kept by ${kit.maintainer.name}` : ''}${managed ? ', managed: nothing in it changes but by a newer signed pack' : kit.maintainer ? ': a change to its shape or a file it shipped asks the person first' : ''}`
}

// The files in a module's folder, by its places.
function filesOf(m: Module): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const place of ['pages', 'scripts', 'workflows', 'skills', 'files', 'tests']) {
    const dir = join(m.dir, place)
    if (!existsSync(dir)) continue
    const list = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter(
      (f) => !f.split('/').some((p) => p.startsWith('.')) && /\.[a-z]+$/i.test(f),
    )
    if (list.length) out[place] = list.sort()
  }
  return out
}

// The module whole, in the kit format: its module.yaml, its files, whose it is, what it reads and
// what reads it.
export function readModule(world: World, m: Module): Record<string, unknown> {
  world.shape.writeManifest(m)
  return {
    module: m.name,
    whose: whose(world, m),
    'module.yaml': yamlOf(m),
    files: filesOf(m),
    reads: readsOf(world, m).map((r) => ({ module: r.name, tables: r.tables })),
    read_by: readersOf(world, m).map((r) => ({ module: r.module.name, tables: r.tables })),
  }
}

// What is wrong with the module as a kit would be checked, every problem at once, and what it could
// say better. Staged in a folder of its own, with the modules it reads beside it.
export function checkModule(world: World, m: Module): { problems: string[]; notes: string[] } {
  const root = mkdtempSync(join(tmpdir(), 'alpha-check-'))
  try {
    const { order, names, dir } = stageModule(world, m, root)
    const kits = order.map((d) => {
      const y = (parse(readFileSync(join(d, 'module.yaml'), 'utf8')) ?? {}) as {
        name?: string
        version?: string
      }
      return { name: String(y.name), version: String(y.version ?? '0.1.0') }
    })
    void names
    return {
      problems: checkKit(dir, { kits, models: config.models().agents }),
      notes: [...kitNotes(dir), ...unread(world, m)],
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

// A table written as text that no script of the module reads: its lines change nothing yet.
function unread(world: World, m: Module): string[] {
  const dir = join(m.dir, 'scripts')
  const code = existsSync(dir)
    ? readdirSync(dir, { recursive: true, encoding: 'utf8' })
        .filter((f) => /\.(m?js)$/.test(f))
        .map((f) => readFileSync(join(dir, f), 'utf8'))
        .join('\n')
    : ''
  return world.shape
    .tables(m.id)
    .filter(
      (t) =>
        textSpecOf(t) &&
        !code.includes(t.key ?? t.name) &&
        !code.includes(t.name) &&
        !(textSpecOf(t)?.ranks && code.includes('rows.fit')),
    )
    .map(
      (t) =>
        `${t.name} is written as text, but no script of ${m.name} reads it: its lines change nothing yet.`,
    )
}

// The module's own tests (tests/*.yaml), each in a world of its own on its made-up rows. The model's
// answers a case did not record yet are asked of the core's model and kept in the case's file.
export async function testModule(
  world: World,
  m: Module,
  ask: Ask | null,
  only?: string,
): Promise<{ passed: string[]; failed: { name: string; why: string }[] }> {
  const root = mkdtempSync(join(tmpdir(), 'alpha-test-'))
  try {
    const { dir, order } = stageModule(world, m, root)
    if (!existsSync(join(dir, 'tests')))
      throw new Refused(`${m.name} keeps no tests yet: keep one as tests/<name>.yaml.`)
    const report = await kitTest(dir, {
      ...(ask ? { record: true, ask } : {}),
      ...(only ? { only } : {}),
      // the module and the modules it reads made together, as a try makes them
      build: (w) => buildTogether(w, order, dir),
    })
    // a case whose answers were recorded now is kept so, to be replayed from then on
    let recorded = false
    for (const f of readdirSync(join(dir, 'tests'))) {
      const staged = readFileSync(join(dir, 'tests', f), 'utf8')
      const own = join(m.dir, 'tests', f)
      if (existsSync(own) && readFileSync(own, 'utf8') !== staged) {
        writeFileSync(own, staged)
        recorded = true
      }
    }
    if (recorded) await commitAll(m.dir, 'Recorded the model’s answers for its tests')
    return report
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

// One part set: checked by its schema, then by the kit check on the module as it would be; a
// problem puts the module back as it was and says every one. A managed module's is refused (M2),
// and a kit someone else keeps asks the person first (M4).
export async function setPart(
  world: World,
  m: Module,
  part: Part,
  given: unknown,
  tableName: string | null,
  ctx: WriteCtx,
): Promise<string> {
  const spec = VALUE[part]
  const value = spec.schema.safeParse(given)
  if (!value.success)
    throw new Refused(
      `That is not ${spec.words} as the kit format says them: ${z.prettifyError(value.error)}`,
    )
  const t = spec.onTable ? world.shape.tables(m.id).find((x) => x.name === tableName) : undefined
  if (spec.onTable && !t)
    throw new Refused(
      `Name the table of ${m.name}'s whose ${spec.words} to set: ${world.shape
        .tables(m.id)
        .map((x) => x.name)
        .join(', ')}.`,
    )
  const what =
    part === 'tabs'
      ? `set ${m.name}'s tabs`
      : part === 'uses'
        ? `set what ${m.name} reads through`
        : part === 'story'
          ? `say what happens in ${m.name}`
          : part === 'text'
            ? `write ${t?.name}'s rules as text`
            : `set the kinds of document ${t?.name} takes`
  refuseManaged(world, m.id, what, ctx)
  if (maintainerOf(world, m.id) && !ctx.anyway)
    asks(
      world.shape,
      { module: m.id },
      () => ({ words: what, method: 'setPart', args: [m.id, part, tableName, value.data] }),
      ctx,
    )
  if (part === 'text' && t && value.data && !t.setup)
    throw new Refused(`${t.name} is a main table: only a setup table is written as text.`)
  // as it was, to put back when the check finds a problem
  const file = join(m.dir, 'module.yaml')
  const before = existsSync(file) ? readFileSync(file, 'utf8') : null
  const was = t ? { written: t.written ?? null, documents: t.documents } : null
  const apply = () => {
    if (part === 'tabs' || part === 'uses' || part === 'story') {
      const y = yamlOf(m)
      const some = Array.isArray(value.data) ? value.data.length > 0 : value.data !== null
      if (some) y[part] = value.data
      else delete y[part]
      writeFileSync(file, stringify(y))
    } else if (t && part === 'text')
      world.shape.setWritten(t.id, value.data ? ({ text: value.data } as Written) : null)
    else if (t && part === 'documents')
      world.shape.setDocuments(t.id, value.data as string[] | null, ctx)
    world.shape.writeManifest(m)
  }
  const putBack = () => {
    if (t && was) {
      world.shape.setWritten(t.id, was.written)
      if (part === 'documents') world.shape.setDocuments(t.id, was.documents, ctx)
    }
    if (before !== null) writeFileSync(file, before)
    world.shape.writeManifest(m)
  }
  apply()
  const { problems } = checkModule(world, m)
  if (problems.length) {
    putBack()
    throw new Refused(`${m.name} would not be right: ${problems.join(' ')}`)
  }
  // read in at once, as an install reads a kit
  const said = part === 'tabs' ? syncTabs(world, m) : []
  const commit = await commitAll(m.dir, `${what[0]?.toUpperCase()}${what.slice(1)}`)
  const words = `${what[0]?.toUpperCase()}${what.slice(1)}${
    part === 'tabs'
      ? `: ${(value.data as { title: string }[]).map((x) => x.title).join(', ') || 'none'}`
      : part === 'documents'
        ? `: ${((value.data as string[] | null) ?? []).join(', ') || 'none'}`
        : part === 'text' && t
          ? `: ${textSpecOf(world.shape.table(t.id) ?? t) ? Object.keys((value.data as { headings: object }).headings).join(', ') : 'no longer written as text'}`
          : ''
  }.${said.length ? ` ${said.join(' ')}` : ''}`
  if (part !== 'documents')
    world.line({
      actor: ctx.actor,
      kind: 'shaped',
      words,
      data: { module: m.id, part, table: t?.id ?? null, commit },
      module: m.id,
      user: ctx.user ?? null,
      turn: ctx.turn ?? null,
    })
  return words
}
