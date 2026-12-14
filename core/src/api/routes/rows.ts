// A row on its own: the row's view, in the side panel and as a page, reads it here with its table's
// fields, and what is around it: the rows that are part of it, the rows of other tables that link
// to it, and the notes that mention it. Nothing here is stored: links are the relations the rows
// already hold, mentions are read from the notes themselves, so there is nothing to keep in step.
import { z } from 'zod'
import { config } from '../../config.ts'
import {
  editTabWords,
  makeTab,
  saveTabVersion,
  type TabDef,
  type TabView,
  tabDef,
  tabValue,
  tabView,
} from '../../modules/tabs.ts'
import { all } from '../../world/db.ts'
import { junctionName, quote } from '../../world/ddl.ts'
import { Refused } from '../../world/kinds.ts'
import type { Field, Shape, Table } from '../../world/shape/index.ts'
import { rowNumber } from '../../world/shape/numbers.ts'
import { summaryShows, summaryWords } from '../../world/shape/summary.ts'
import { deleteVersion, dropDraft, keptVersionsOf } from '../../world/tabs/results.ts'
import { tabsOn } from '../../world/tabs/store.ts'
import type { Ctx } from '../ctx.ts'
import { flowOf } from '../row-flow.ts'
import type { FieldView, RowAround, RowPageView, RowTab, RowView } from '../types.ts'
import { fitIn } from './fit.ts'
import { isAuto, movesOf } from './moves.ts'
import { drawnOn } from './row-draws.ts'

// A field as the window reads it: a summary as the kind it shows as, with what it is in words.
export const fieldViews =
  (shape: Shape, auto?: (f: Field) => boolean) =>
  (f: Field): FieldView => ({
    id: f.id,
    name: f.name,
    slug: f.slug,
    kind: f.kind,
    choices: f.choices,
    tones: f.tones,
    default: f.default,
    ...(f.summary ? summaryShows(shape, f.summary) : {}),
    many: f.many || f.tags,
    relatesTo: f.kind === 'relation' ? (f.relatesTo ?? null) : null,
    summary: f.summary ? summaryWords(shape, f.summary) : null,
    about: f.about,
    aboutBy: f.aboutBy,
    ...(auto?.(f) ? { auto: true } : {}),
  })

export function registerRows(ctx: Ctx): void {
  const { app, world, engine, user } = ctx
  const { rowsOut } = ctx.views
  const fieldView = fieldViews(world.shape)

  const named = (t: Table, ids: string[]) =>
    ids.flatMap((id) => {
      const r = world.records.get(id)
      return r ? [{ id, name: world.rowName(t, r.record.values) || 'A row' }] : []
    })

  // The notes of every table that keeps them, and every row's discussion (A8), searched for a
  // mention: of a row, or of a person (under any id merged into them). Each row that mentions it
  // once, by its table.
  function mentioning(targets: string[]): RowAround['mentions'] {
    if (!targets.length) return []
    const by = new Map<string, Set<string>>()
    const add = (table: string, id: string) => by.set(table, (by.get(table) ?? new Set()).add(id))
    for (const t of world.shape.tables()) {
      const f = t.fields.find((x) => x.kind === 'notes')
      if (!f) continue
      for (const r of all<{ id: string }>(
        world.db,
        `SELECT id FROM ${quote(t.slug)} WHERE ${targets.map(() => `instr(${quote(f.slug)}, ?) > 0`).join(' OR ')}`,
        ...targets,
      ))
        add(t.id, r.id)
    }
    for (const r of all<{ id: string; table_id: string }>(
      world.db,
      `SELECT DISTINCT s.record_id AS id, r.table_id FROM row_says s JOIN records r ON r.id = s.record_id
       WHERE s.removed_at IS NULL AND r.gone_at IS NULL AND (${targets.map(() => 'instr(s.words, ?) > 0').join(' OR ')})`,
      ...targets,
    ))
      add(r.table_id, r.id)
    return [...by].flatMap(([id, rows]) => {
      const t = world.shape.table(id)
      return t ? [{ table: { id: t.id, name: t.name }, rows: named(t, [...rows]) }] : []
    })
  }

  app.get('/api/rows/:row', async (req): Promise<RowPageView> => {
    const { row } = z.object({ row: z.string() }).parse(req.params)
    const got = world.records.get(row)
    if (!got) throw new Refused('That row is not there.', 'gone')
    const t = got.table
    const r = got.record
    const related = t.fields
      .filter((f) => f.kind === 'relation' && f.relatesTo)
      .flatMap((f) => {
        const v = r.values[f.slug]
        const other = world.shape.table(f.relatesTo as string)
        const ids = (Array.isArray(v) ? v : v ? [v] : []).map(String)
        return other ? named(other, ids).map((x) => [x.id, x.name] as const) : []
      })
    const people = t.fields
      .filter((f) => f.kind === 'person')
      .map((f) => r.values[f.slug])
      .filter((v): v is string => typeof v === 'string')
    const fits = fitIn(world, t)
    return {
      table: { id: t.id, name: t.name, module: { id: t.module.id, name: t.module.name } },
      documents: t.documents,
      fields: t.fields.filter((f) => !f.kept).map(fieldViews(world.shape, (f) => isAuto(t, f))),
      row: { ...(rowsOut(t, [r])[0] as RowView), ...fits.marksOf(row) },
      ...(fits.fit ? { fit: fits.fit } : {}),
      names: { ...Object.fromEntries(related), ...world.people.names(people) },
      title: world.rowName(t, r.values) || 'A row',
      number: rowNumber(world.db, row),
      ...movesOf(world, t),
      ...(t.written?.opens ? { opens: t.written.opens } : {}),
      ...flowOf(world, t, row, r.values),
      ...(t.written?.head
        ? {
            head: t.written.head.flatMap(
              (n) => t.fields.find((f) => f.key === n || f.name === n)?.slug ?? [],
            ),
          }
        : {}),
    }
  })

  // the tabs a row shows, in their place: only the ones it is about (tabs on every row)
  app.get('/api/rows/:row/tabs', async (req): Promise<RowTab[]> => {
    const { row } = z.object({ row: z.string() }).parse(req.params)
    if (!world.records.tableOf(row)) throw new Refused('That row is not there.', 'gone')
    // how many things wait for the person on a tab Alpha draws, so it says so and the page opens there
    return tabsOn(world, row).map((t) => {
      const d =
        t.draws && t.draws.as !== 'document' ? drawnOn(world, row, t.draws, t.module.id) : null
      if (d?.as === 'thread') return d.messages.length || d.sent.length ? { ...t, holds: true } : t
      if (d?.as !== 'answers' || d.over) return t
      const { waits } = d
      return waits || d.yes ? { ...t, ...(waits ? { waits } : {}), calls: true } : t
    })
  })

  // a made tab for a row and a choice: as it stands, its kept result, and its choosers; the first
  // open of one never made starts its make (tabs on every row, step 2)
  const tabOf = (row: string, tab: string) => {
    const t = tabDef(world, tab)
    if (!world.records.tableOf(row)) throw new Refused('That row is not there.', 'gone')
    if (!t || !tabsOn(world, row).some((x) => x.id === tab))
      throw new Refused('That tab is not on this row.', 'gone')
    return t
  }
  const rowName = (row: string) => {
    const got = world.records.get(row)
    return got ? world.rowName(got.table, got.record.values) || 'a row' : 'a row'
  }
  const asked = (q: unknown): Record<string, string> => {
    try {
      const c = JSON.parse(String(q ?? '{}')) as unknown
      return c && typeof c === 'object' ? (c as Record<string, string>) : {}
    } catch {
      return {}
    }
  }
  const make = (t: TabDef, row: string, choice: Record<string, string>) => {
    const runner = engine.hands?.runner
    if (!runner || !t.maker) throw new Refused('This tab is drawn from its rows: nothing to make.')
    void makeTab(world, runner, t, row, choice, { user: user.id }).catch(() => undefined)
  }
  app.get('/api/rows/:row/tabs/:tab', async (req): Promise<TabView> => {
    const { row, tab } = z.object({ row: z.string(), tab: z.string() }).parse(req.params)
    const t = tabOf(row, tab)
    const q = req.query as { choice?: string; version?: string }
    // a saved version shown in place of the current result
    if (q.version) return tabView(world, t, row, asked(q.choice), q.version, user.id)
    const view = tabView(world, t, row, asked(q.choice), null, user.id)
    if (view.state === 'none' && t.maker && !view.needs) {
      make(t, row, view.choice)
      return tabView(world, t, row, view.choice, null, user.id)
    }
    return view
  })
  app.post('/api/rows/:row/tabs/:tab/make', async (req): Promise<TabView> => {
    const { row, tab } = z.object({ row: z.string(), tab: z.string() }).parse(req.params)
    const { choice } = z
      .object({ choice: z.record(z.string(), z.string()).default({}) })
      .parse(req.body ?? {})
    const t = tabOf(row, tab)
    const view = tabView(world, t, row, choice)
    make(t, row, view.choice)
    return tabView(world, t, row, view.choice, null, user.id)
  })

  // a version kept for good under a name: what the tab shows, its words as the person edited them
  app.post('/api/rows/:row/tabs/:tab/versions', async (req): Promise<TabView> => {
    const { row, tab } = z.object({ row: z.string(), tab: z.string() }).parse(req.params)
    const body = z
      .object({
        choice: z.record(z.string(), z.string()).default({}),
        from: z.string().nullable().default(null), // a saved version shown, else the current
        name: z.string().default(''), // none, on a saved version: saved again under its own
        words: z.record(z.string(), z.string()).default({}),
      })
      .parse(req.body ?? {})
    const t = tabOf(row, tab)
    const id = saveTabVersion(world, t, row, { ...body, by: `person:${user.id}` })
    return tabView(world, t, row, body.choice, id, user.id)
  })

  // a row's saved versions of tabs no longer there, read-only (call 31)
  app.get('/api/rows/:row/kept-versions', async (req) => {
    const { row } = z.object({ row: z.string() }).parse(req.params)
    if (!world.records.tableOf(row)) throw new Refused('That row is not there.', 'gone')
    return keptVersionsOf(world.db, row)
  })

  // a saved version deleted for good, on the person's word; the journal says so
  app.post('/api/rows/:row/tabs/:tab/versions/:id/delete', async (req): Promise<TabView> => {
    const { row, tab, id } = z
      .object({ row: z.string(), tab: z.string(), id: z.string() })
      .parse(req.params)
    const { choice } = z
      .object({ choice: z.record(z.string(), z.string()).default({}) })
      .parse(req.body ?? {})
    const t = tabOf(row, tab)
    const name = deleteVersion(world.db, t.id, row, id)
    if (!name) throw new Refused('That version is not there any more.', 'gone')
    world.line({
      actor: { kind: 'person', id: user.id },
      kind: 'removed',
      words: `Deleted the version “${name}” of ${t.title} on ${rowName(row)}.`,
      data: { tab: t.id, record: row, version: id },
      user: user.id,
      module: t.module_id,
    })
    engine.events.emit('event', { type: 'lines', user: user.id })
    return tabView(world, t, row, choice, null, user.id)
  })

  // a tab's words edited in place: the person's draft, until Save version or Discard
  app.post('/api/rows/:row/tabs/:tab/draft', async (req): Promise<TabView> => {
    const { row, tab } = z.object({ row: z.string(), tab: z.string() }).parse(req.params)
    const body = z
      .object({
        choice: z.record(z.string(), z.string()).default({}),
        from: z.string().nullable().default(null),
        key: z.string(),
        value: z.string(),
      })
      .parse(req.body ?? {})
    const t = tabOf(row, tab)
    editTabWords(world, t, row, { ...body, user: user.id })
    return tabView(world, t, row, body.choice, body.from, user.id)
  })
  app.post('/api/rows/:row/tabs/:tab/draft/discard', async (req): Promise<TabView> => {
    const { row, tab } = z.object({ row: z.string(), tab: z.string() }).parse(req.params)
    const body = z
      .object({
        choice: z.record(z.string(), z.string()).default({}),
        from: z.string().nullable().default(null),
      })
      .parse(req.body ?? {})
    const t = tabOf(row, tab)
    const view = tabView(world, t, row, body.choice, body.from, user.id)
    dropDraft(world.db, t.id, row, view.choice, user.id)
    return tabView(world, t, row, view.choice, body.from, user.id)
  })
  // one value a tab shows, and where it came from: its side panel
  app.get('/api/rows/:row/tabs/:tab/values/:key', async (req) => {
    const { row, tab, key } = z
      .object({ row: z.string(), tab: z.string(), key: z.string() })
      .parse(req.params)
    const q = req.query as { choice?: string; version?: string }
    return tabValue(world, tabOf(row, tab), row, asked(q.choice), q.version || null, key, user.id)
  })

  app.get('/api/rows/:row/around', async (req): Promise<RowAround> => {
    const { row } = z.object({ row: z.string() }).parse(req.params)
    const t = world.records.tableOf(row)
    if (!t) throw new Refused('That row is not there.', 'gone')
    const parts = world.shape.partsOf(t.id).map((p) => {
      const rel = p.table.fields.find((f) => f.id === p.field)
      const ids = rel ? world.records.idsWhere(p.table.id, rel.name, [row]) : []
      // the ones changed most lately, with how many in all: Open as a table shows the rest
      const rows = ids.slice(0, config.limits().parts_shown).flatMap((rid) => {
        const r = world.records.get(rid)
        return r ? [{ id: rid, values: r.record.values }] : []
      })
      // the people and rows its fields name, so the small table shows names, not ids
      const said = (kind: string) =>
        p.table.fields
          .filter((f) => f.kind === kind)
          .flatMap((f) => rows.map((r) => r.values[f.slug]))
          .flatMap((v) => (Array.isArray(v) ? v : v ? [v] : []))
          .map(String)
      const names: Record<string, string> = world.people.names(said('person'))
      for (const f of p.table.fields)
        if (f.kind === 'relation' && f.relatesTo && f.id !== p.field) {
          const other = world.shape.table(f.relatesTo)
          if (other)
            for (const x of named(
              other,
              rows.flatMap((r) => {
                const v = r.values[f.slug]
                return (Array.isArray(v) ? v : v ? [v] : []).map(String)
              }),
            ))
              names[x.id] = x.name
        }
      return {
        table: { id: p.table.id, name: p.table.name },
        relation: rel?.name ?? '',
        fields: p.table.fields
          .filter((f) => f.id !== p.field && f.kind !== 'notes' && !f.kept)
          .map(fieldView),
        rows,
        count: ids.length,
        names,
      }
    })
    // the rows of other tables that link here, not as their part
    const links: RowAround['links'] = []
    for (const other of world.shape.tables())
      for (const f of other.fields) {
        if (f.kind !== 'relation' || f.relatesTo !== t.id || f.partOf) continue
        const ids = f.many
          ? all<{ record_id: string }>(
              world.db,
              `SELECT record_id FROM ${quote(junctionName(other.slug, f.slug))} WHERE other_id = ?`,
              row,
            ).map((x) => x.record_id)
          : world.records.idsWhere(other.id, f.name, [row])
        if (ids.length)
          links.push({
            table: { id: other.id, name: other.name },
            field: f.name,
            rows: named(other, ids),
          })
      }
    return { parts, links, mentions: mentioning([`(row:${row})`]) }
  })

  // The notes that mention a person, under their id or any merged into them.
  app.get('/api/people/:id/mentions', async (req): Promise<RowAround['mentions']> => {
    const { id } = z.object({ id: z.string() }).parse(req.params)
    const ids = all<{ id: string }>(
      world.db,
      'SELECT id FROM people WHERE id = ? OR merged_into = ?',
      id,
      id,
    ).map((x) => x.id)
    return mentioning(ids.map((x) => `(person:${x})`))
  })
}
