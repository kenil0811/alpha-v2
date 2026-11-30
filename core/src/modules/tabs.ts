// Making a tab (tabs on every row, step 2). A tab with a maker is made by that script, one of its
// module's, run for one row and one choice in the module's sandbox as a try runs: it is handed the
// row (its values by field, its name) and the choice, may read the module's tables and what its kit
// uses, has the model write words with no tools, and hands back each value with its source. What
// it hands back is kept with its as-of time until a refresh or an automation makes it again. One make
// per row, tab and choice at a time: a second ask joins the one under way; rows make side by side
// (call 30). A failed make keeps the last result; one that does not apply says why (call 11).
import { run } from '../world/db.ts'
import {
  type Choice,
  choiceKey,
  currentOf,
  keepMade,
  type Made,
  makeOf,
  type Sourced,
  setMake,
} from '../world/tabs/results.ts'
import type { World } from '../world/world.ts'
import type { AutomationRunner } from './runs/runner.ts'

export interface TabDef {
  id: string
  module_id: string
  table_id: string
  key: string
  title: string
  page: string
  maker: string | null
  choosers: string | null
}

interface ChooserDef {
  key: string
  label: string
  kind: 'field' | 'list'
  field?: string
  options?: string[]
}

export interface ChooserView {
  key: string
  label: string
  options: string[]
  picked: string
}

export interface TabView {
  state: 'none' | 'making' | 'made' | 'failed' | 'cannot'
  made: Made | null
  words: string | null // failed: why; cannot: why this row is not one it can be made for
  step: string | null
  at: string | null // when the make that failed ended
  choosers: ChooserView[]
  choice: Choice
}

export function tabDef(world: World, id: string): TabDef | null {
  return (world.db.prepare('SELECT * FROM tabs WHERE id = ?').get(id) as TabDef | undefined) ?? null
}

// the choices this row has a result kept for
const keptChoices = (world: World, tab: string, record: string): Choice[] =>
  (
    world.db
      .prepare('SELECT DISTINCT choice FROM tab_results WHERE tab_id = ? AND record_id = ?')
      .all(tab, record) as { choice: string }[]
  ).map((r) => JSON.parse(r.choice) as Choice)

// What each chooser offers this row, and the pick: the one asked for when it is offered, else the
// first. A field's chooser offers the values of that field on the rows that link to this row,
// newest first; a list's its own options; either, the picks made before whose results are kept.
export function choosersFor(
  world: World,
  tab: TabDef,
  record: string,
  asked: Choice,
): { choosers: ChooserView[]; choice: Choice } {
  const defs = tab.choosers ? (JSON.parse(tab.choosers) as ChooserDef[]) : []
  const home = world.records.tableOf(record)
  const choosers = defs.map((c) => {
    let options = c.options ?? []
    if (c.kind === 'field' && c.field) {
      const [tname = '', fname = ''] = c.field.split('.')
      const module = world.shape.module(tab.module_id)
      const t = module
        ? world.shape.tables(module.id).find((x) => x.name === tname || x.key === tname)
        : undefined
      const f = t?.fields.find((x) => x.name === fname || x.key === fname)
      if (t && f) {
        const link = t.fields.find((x) => x.kind === 'relation' && x.relatesTo === home?.id)
        const ids = link ? world.records.idsWhere(t.id, link.name, [record]) : null
        const rows = world.records
          .list(t.id)
          .filter((r) => !ids || ids.includes(r.id))
          .reverse() // added in the same instant: the later one first
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        options = [...new Set(rows.map((r) => String(r.values[f.slug] ?? '')).filter(Boolean))]
      }
    }
    // a pick made before stays offered while what it made is kept, its source row gone or not
    for (const k of keptChoices(world, tab.id, record))
      if (k[c.key] && !options.includes(k[c.key] as string)) options.push(k[c.key] as string)
    const want = asked[c.key]
    return {
      key: c.key,
      label: c.label,
      options,
      picked: want && options.includes(want) ? want : (options[0] ?? ''),
    }
  })
  return { choosers, choice: Object.fromEntries(choosers.map((c) => [c.key, c.picked])) }
}

export function tabView(world: World, tab: TabDef, record: string, asked: Choice): TabView {
  const { choosers, choice } = choosersFor(world, tab, record, asked)
  const made = currentOf(world.db, tab.id, record, choice)
  const m = makeOf(world.db, tab.id, record, choice)
  const state: TabView['state'] =
    m?.state === 'making'
      ? 'making'
      : m?.state === 'failed'
        ? 'failed'
        : m?.state === 'cannot'
          ? 'cannot'
          : made
            ? 'made'
            : 'none'
  return {
    state,
    made,
    words: m && m.state !== 'done' ? m.words : null,
    step: m && m.state !== 'done' ? m.step : null,
    at: m?.finishedAt ?? null,
    choosers,
    choice,
  }
}

const under = new Map<string, Promise<void>>()

// A value as the maker handed it: with its source when it gave one, else on its own
const sourced = (v: unknown): Sourced =>
  v && typeof v === 'object' && 'value' in v && 'source' in v ? (v as Sourced) : { value: v }

// Make the tab for a row and a choice, as the person asked or an automation does: joining a make
// of the same already under way.
export function makeTab(
  world: World,
  runner: AutomationRunner,
  tab: TabDef,
  record: string,
  asked: Choice,
  who: { user: string | null; automation?: string },
): Promise<void> {
  // the choice as the tab shows it: a pick it does not offer, or none, is its first option
  const { choice } = choosersFor(world, tab, record, asked)
  const key = `${tab.id}:${record}:${choiceKey(choice)}`
  const going = under.get(key)
  if (going) return going
  const p = (async () => {
    const module = world.shape.module(tab.module_id)
    const got = world.records.get(record)
    if (!module || !got || !tab.maker) return
    setMake(world.db, tab.id, record, choice, { state: 'making' })
    const values = Object.fromEntries(
      got.table.fields.map((f) => [f.key ?? f.name, got.record.values[f.slug] ?? null]),
    )
    const input = {
      row: {
        id: record,
        table: got.table.name,
        name: world.rowName(got.table, got.record.values) || 'A row',
        values,
      },
      choice,
    }
    try {
      const out = await runner.runScript(
        { id: module.id, name: module.name, dir: module.dir },
        `scripts/${tab.maker}`,
        input,
        `${tab.title} tab`,
        null,
        { user: who.user, turn: null },
      )
      // what its use of the model cost counts on this tab (call 29)
      run(world.db, 'UPDATE spend SET tab_id = ? WHERE run = ?', tab.id, out.id)
      const r = out.result as { tab?: string; values?: unknown; words?: unknown; step?: unknown }
      if (out.state !== 'ok')
        return setMake(world.db, tab.id, record, choice, {
          state: 'failed',
          words: out.words,
          runId: out.id,
        })
      if (r?.tab === 'cannot')
        return setMake(world.db, tab.id, record, choice, {
          state: 'cannot',
          words: String(r.words ?? 'This tab cannot be made for this row.'),
          step: typeof r.step === 'string' ? r.step : null,
          runId: out.id,
        })
      if (r?.tab !== 'made' || !r.values || typeof r.values !== 'object')
        return setMake(world.db, tab.id, record, choice, {
          state: 'failed',
          words: `${tab.title}'s maker gave back nothing to draw.`,
          runId: out.id,
        })
      keepMade(world.db, {
        tab: tab.id,
        record,
        table: got.table.id,
        choice,
        values: Object.fromEntries(
          Object.entries(r.values as Record<string, unknown>).map(([k, v]) => [k, sourced(v)]),
        ),
        madeBy: who.automation ? `automation:${who.automation}` : `person:${who.user ?? 'alpha'}`,
        runId: out.id,
      })
      setMake(world.db, tab.id, record, choice, { state: 'done', runId: out.id })
    } catch (err) {
      setMake(world.db, tab.id, record, choice, {
        state: 'failed',
        words: err instanceof Error ? err.message : String(err),
      })
    }
  })().finally(() => under.delete(key))
  under.set(key, p)
  return p
}
