// A journey's check on a module made in Alpha as a whole (the Module builder redesign, step 2): what
// it reads of other modules, a tab with its maker and choosers, the kinds of document a table takes,
// its tables written as text, the kit check finding nothing wrong and no rule nothing acts on, and
// its own tests passing, run now in worlds of their own on what they recorded. Read from the world.
import { z } from 'zod'
import { checkModule, testModule } from '../modules/parts.ts'
import { all } from '../world/db.ts'
import { readsOf } from '../world/reads.ts'
import type { World } from '../world/world.ts'

export const ModuleState = z.object({
  // the module; left out, a tab is looked for among every module's
  module: z.string().optional(),
  reads: z.array(z.string()).optional(), // the modules it reads, by name
  tab: z
    .object({
      title: z.string(), // a pattern the tab's title fits, among the tabs it lists
      maker: z.boolean().optional(), // made by a script, kept per row
      choosers: z.boolean().optional(), // made for what the person picks (a month)
    })
    .optional(),
  documents: z
    .object({ table: z.string(), kinds: z.array(z.string()) }) // patterns: a table and each kind
    .optional(),
  text_tables: z.number().optional(), // at least so many of its tables written as text
  clean: z.boolean().optional(), // the kit check finds nothing, and every rule is read by a script
  tests: z.object({ at_least: z.number(), pass: z.boolean().optional() }).optional(),
})
type Want = z.infer<typeof ModuleState>

export async function moduleState(
  c: Want,
  world: World,
): Promise<{ check: string; ok: boolean; saw: string }> {
  const m = c.module ? world.shape.module(c.module) : undefined
  if (c.module && !m)
    return { check: `the module ${c.module}`, ok: false, saw: `no module ${c.module}` }
  const saw: string[] = []
  let ok = true
  const want = (good: boolean, what: string) => {
    ok &&= good
    saw.push(what)
  }
  if (c.reads && m) {
    const reads = readsOf(world, m).map((r) => r.name)
    want(
      c.reads.every((x) => reads.includes(x)),
      `reads ${reads.join(', ') || 'nothing'}`,
    )
  }
  if (c.tab) {
    const tabs = all<{ title: string; maker: string | null; choosers: string | null }>(
      world.db,
      `SELECT title, maker, choosers FROM tabs${m ? ' WHERE module_id = ?' : ''}`,
      ...(m ? [m.id] : []),
    )
    const t = tabs.find((x) => new RegExp(c.tab?.title ?? '', 'i').test(x.title))
    want(
      !!t &&
        (c.tab.maker === undefined || !!t.maker === c.tab.maker) &&
        (c.tab.choosers === undefined || !!t.choosers === c.tab.choosers),
      `tabs ${tabs.map((x) => `${x.title}${x.maker ? ' (made)' : ''}${x.choosers ? ' (chosen)' : ''}`).join(', ') || 'none'}`,
    )
  }
  if (c.documents && m) {
    const t = world.shape
      .tables(m.id)
      .find((x) => new RegExp(c.documents?.table ?? '', 'i').test(x.name))
    const kinds = t?.documents ?? []
    want(
      !!t && c.documents.kinds.every((k) => kinds.some((x) => new RegExp(k, 'i').test(x))),
      `${t?.name ?? 'no table'} takes ${kinds.join(', ') || 'no documents'}`,
    )
  }
  if (c.text_tables !== undefined && m) {
    const text = world.shape.tables(m.id).filter((t) => !!t.written?.text)
    want(
      text.length >= c.text_tables,
      `written as text: ${text.map((t) => t.name).join(', ') || 'none'}`,
    )
  }
  if (c.clean && m) {
    const { problems, notes } = checkModule(world, m)
    const unread = notes.filter((n) => /no script/.test(n))
    want(
      !problems.length && !unread.length,
      `check: ${[...problems, ...unread].join(' ') || 'nothing wrong'}`,
    )
  }
  if (c.tests && m) {
    const report = c.tests.pass
      ? await testModule(world, m, null).catch((err: Error) => ({
          passed: [],
          failed: [{ name: 'tests', why: err.message }],
        }))
      : null
    const n = report ? report.passed.length + report.failed.length : 0
    want(
      (report ? n : 0) >= c.tests.at_least && (!report || !report.failed.length),
      report
        ? `tests ${report.passed.join(', ') || 'none'} pass${report.failed.length ? `; failing: ${report.failed.map((f) => `${f.name} (${f.why})`).join('; ')}` : ''}`
        : 'tests not run',
    )
  }
  return { check: `${c.module ?? 'any module'}: ${JSON.stringify(c)}`, ok, saw: saw.join('; ') }
}
