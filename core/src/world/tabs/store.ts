// Tabs on a table's rows (tabs on every row, kit API 6). Each module's module.yaml lists its tabs;
// they are read into the world at install, update and every start, as automations are, and only
// this folder writes them. A tab on the module's own table shows on every row unless its condition
// says which (a field is a value, or is filled or empty); a tab another module adds shows only on
// the rows that module's own rows link to (calls 35-37). A module's page drawn for a table's records
// (alpha-record) is a tab of that table's rows too, as it always was. Results come in step 2.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Drawn, Tab } from '@alpha/kit-sdk'
import { parse } from 'yaml'
import { pagesFor } from '../../pages/pages.ts'
import { all, type Db, newId, run, tx } from '../db.ts'
import type { Field, Module, Table } from '../shape/types.ts'
import type { World } from '../world.ts'
import { forgetTabResults } from './results.ts'

// A tab as a row shows it, in its place
export interface RowTab {
  id: string | null // a module's tab: its id, for its results; none for a record page
  key: string // a module's tab: <module id>/<key>; a record page: page:<name>
  title: string
  group: string | null
  module: { id: string; name: string }
  page: string // the page that draws it, in that module's pages/; empty where Alpha does
  draws: Drawn | null // what Alpha draws on it itself (row-draws.ts)
  maker: string | null
  waits?: number // how many questions on it wait for the person, as the window is told it
  calls?: boolean // it waits for the person: an answer, or their yes
  holds?: boolean // a thread with something in it: the page opens there when nothing waits
}

interface TabRow {
  id: string
  module_id: string
  table_id: string
  key: string
  title: string
  grp: string | null
  place: number
  page: string
  draws: string | null
  maker: string | null
  shows_when: string | null
  linked_field: string | null
}

const fieldNamed = (t: Table, name: string): Field | undefined =>
  t.fields.find((f) => f.name === name) ?? t.fields.find((f) => f.key === name)

// The module a tab's `on` names: a kit by its name, or a module by its name.
function moduleOf(world: World, on: { kit?: string | undefined; module?: string | undefined }) {
  return world.shape
    .modules()
    .find((m) => (on.kit ? kitOf(world, m) === on.kit : m.name === on.module))
}
const kitOf = (world: World, m: Module) =>
  all<{ kit: string }>(world.db, 'SELECT kit FROM kits WHERE module_id = ?', m.id)[0]?.kit ?? null

// A module's tabs, from its module.yaml, into the world: added, changed in place by key, and taken
// out when no longer listed. A tab whose table or field is not there is left out, and said.
export function syncTabs(world: World, module: Module): string[] {
  const file = join(module.dir, 'module.yaml')
  const given = existsSync(file)
    ? ((parse(readFileSync(file, 'utf8')) ?? {}) as { tabs?: unknown[] }).tabs
    : undefined
  const said: string[] = []
  const kept: string[] = []
  tx(world.db, () => {
    for (const [place, raw] of (Array.isArray(given) ? given : []).entries()) {
      const p = Tab.safeParse(raw)
      if (!p.success) {
        said.push(`${module.name}: a tab is not right.`)
        continue
      }
      const tab = p.data
      const home = tab.on ? moduleOf(world, tab.on) : module
      // a kit names its table by its lasting key, which a rename leaves alone, or by its name
      const named = (t: { key: string | null; name: string }, n: string | undefined) =>
        t.key === n || t.name === n
      const table = home
        ? (world.shape.tables(home.id).find((t) => t.key === (tab.on?.table ?? tab.table)) ??
          world.shape.tables(home.id).find((t) => t.name === (tab.on?.table ?? tab.table)))
        : undefined
      if (!table) {
        said.push(`${module.name}'s ${tab.title} tab sits on a table that is not here.`)
        continue
      }
      let showsWhen: string | null = null
      if (tab.when) {
        const f = fieldNamed(table, tab.when.field)
        if (!f) {
          said.push(`${module.name}'s ${tab.title} tab shows by a field not here.`)
          continue
        }
        showsWhen = JSON.stringify({ field: f.id, is: tab.when.is })
      }
      let linked: string | null = null
      if (tab.linked_by) {
        const by = world.shape.tables(module.id).find((t) => named(t, tab.linked_by?.table))
        const f = by && fieldNamed(by, tab.linked_by.field)
        if (!f || f.relatesTo !== table.id) {
          said.push(`${module.name}'s ${tab.title} tab links through a field not here.`)
          continue
        }
        linked = f.id
      }
      const had = all<{ id: string }>(
        world.db,
        'SELECT id FROM tabs WHERE module_id = ? AND key = ?',
        module.id,
        tab.key,
      )[0]
      const id = had?.id ?? newId('tb')
      run(
        world.db,
        `INSERT INTO tabs (id, module_id, table_id, key, title, grp, place, page, maker, shows_when, linked_field, choosers, relies_on, draws)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (module_id, key) DO UPDATE SET table_id = excluded.table_id,
           title = excluded.title, grp = excluded.grp, place = excluded.place,
           page = excluded.page, maker = excluded.maker, shows_when = excluded.shows_when,
           linked_field = excluded.linked_field, choosers = excluded.choosers,
           relies_on = excluded.relies_on, draws = excluded.draws`,
        id,
        module.id,
        table.id,
        tab.key,
        tab.title,
        tab.group ?? null,
        place,
        tab.page ?? '',
        tab.maker ?? null,
        showsWhen,
        linked,
        tab.choosers.length ? JSON.stringify(tab.choosers) : null,
        tab.relies_on ? JSON.stringify(tab.relies_on) : null,
        tab.draws ? JSON.stringify(tab.draws) : null,
      )
      kept.push(id)
    }
    const gone = all<{ id: string }>(
      world.db,
      'SELECT id FROM tabs WHERE module_id = ?',
      module.id,
    ).filter((t) => !kept.includes(t.id))
    // a tab its kit dropped keeps its saved versions with their rows (call 31)
    for (const t of gone) {
      forgetTabResults(world.db, t.id, true)
      run(world.db, 'DELETE FROM tabs WHERE id = ?', t.id)
    }
  })
  return said
}

// Every module's tabs, at start: a module installed before tabs, or one whose used module came
// after it, is read again.
export function syncAllTabs(world: World): string[] {
  return world.shape.modules().flatMap((m) => syncTabs(world, m))
}

// What a row's field holds, as words to compare: a choice's word, a text, a number's figure.
const said = (v: unknown): string =>
  v === null || v === undefined
    ? ''
    : Array.isArray(v)
      ? v.map(said).join(', ')
      : typeof v === 'object'
        ? said((v as { amount?: unknown }).amount ?? '')
        : String(v)

// Whether a row of `table` is one this tab is about.
function showsOn(
  world: World,
  t: TabRow,
  table: Table,
  values: Record<string, unknown>,
  id: string,
) {
  if (t.shows_when) {
    const w = JSON.parse(t.shows_when) as { field: string; is: string }
    const f = table.fields.find((x) => x.id === w.field)
    const v = f ? said(values[f.slug]).trim() : ''
    if (w.is === 'filled' ? !v : w.is === 'empty' ? !!v : v.toLowerCase() !== w.is.toLowerCase())
      return false
  }
  if (t.linked_field) {
    const by = world.shape.tables().find((x) => x.fields.some((f) => f.id === t.linked_field))
    const f = by?.fields.find((x) => x.id === t.linked_field)
    if (!by || !f) return false
    return world.records.idsWhere(by.id, f.name, [id]).length > 0
  }
  return true
}

const drawnByTab = (world: World, module: string, page: string) =>
  all(world.db, 'SELECT 1 FROM tabs WHERE module_id = ? AND page = ?', module, page).length > 0

// The tabs a row shows, in their place: its module's pages drawn for its table's records first, as
// they always were, then each module's tabs in the order its module.yaml lists them.
export function tabsOn(world: World, recordId: string): RowTab[] {
  const got = world.records.get(recordId)
  if (!got) return []
  const { table, record } = got
  const home = table.module
  const pages: RowTab[] = home
    ? pagesFor(world, home)
        // a page a tab draws comes in with its tab, below
        .filter((p) => p.record === table.id && !drawnByTab(world, home.id, p.name))
        .map((p) => ({
          id: null,
          key: `page:${p.name}`,
          title: p.title,
          group: null,
          module: { id: home.id, name: home.name },
          page: p.name,
          draws: null,
          maker: null,
        }))
    : []
  const listed = all<TabRow>(
    world.db,
    'SELECT * FROM tabs WHERE table_id = ? ORDER BY module_id = ? DESC, module_id, place',
    table.id,
    table.module.id,
  )
  const tabs = listed
    .filter((t) => showsOn(world, t, table, record.values, recordId))
    .flatMap((t): RowTab[] => {
      const m = world.shape.module(t.module_id)
      return m
        ? [
            {
              id: t.id,
              key: `${t.module_id}/${t.key}`,
              title: t.title,
              // another module's tab, with no group of its own, goes under that module's name
              group: t.grp ?? (t.module_id !== table.module.id ? m.name : null),
              module: { id: m.id, name: m.name },
              page: t.page,
              draws: t.draws ? (JSON.parse(t.draws) as Drawn) : null,
              maker: t.maker,
            },
          ]
        : []
    })
  return [...pages, ...tabs]
}

// A table gone: the tabs on it go with it. A module gone: the tabs it listed go with it.
export function forgetTabsOnTable(db: Db, table: string): void {
  for (const t of all<{ id: string }>(db, 'SELECT id FROM tabs WHERE table_id = ?', table))
    forgetTabResults(db, t.id)
  run(db, 'DELETE FROM tabs WHERE table_id = ?', table)
}
export function forgetTabsOfModule(db: Db, module: string): void {
  for (const t of all<{ id: string }>(db, 'SELECT id FROM tabs WHERE module_id = ?', module))
    forgetTabResults(db, t.id)
  run(db, 'DELETE FROM tabs WHERE module_id = ?', module)
}
