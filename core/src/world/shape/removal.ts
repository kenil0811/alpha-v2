import { all, json, now, one, parse, run, tx } from '../db.ts'
import { dropFieldSql, dropTableSql, junctionName, lit, quote } from '../ddl.ts'
import { append } from '../journal.ts'
import { type FieldKind, Refused } from '../kinds.ts'
import { forgetField, forgetTable } from '../table-prefs.ts'
import { forgetTabsOnTable } from '../tabs/store.ts'
import { ViewConfig } from '../views.ts'
import { asks } from './asks.ts'
import { writeManifest } from './manifest.ts'
import type { Shape } from './shape.ts'
import { summariesReading } from './summary.ts'
import type { Field, Table, WriteCtx } from './types.ts'
import { actorName, findField, spec } from './types.ts'

// Removing a table removes its rows and their versions, and empties its trash: a table removed is
// removed outright. The journal keeps that they were here.
export function removeTable(shape: Shape, tableId: string, ctx: WriteCtx): void {
  asks(
    shape,
    { table: tableId },
    (t) => ({ words: `remove the table ${t?.name}`, method: 'removeTable', args: [tableId] }),
    ctx,
  )
  tx(shape.db, () => {
    const table = shape.table(tableId)
    if (!table) throw new Refused('That table is not there.')
    const parts = shape.partsOf(table.id).filter((p) => p.table.id !== table.id)
    if (parts.length)
      throw new Refused(
        `${parts.map((p) => p.table.name).join(' and ')} ${parts.length === 1 ? 'is' : 'are'} part of ${table.name}: remove ${parts.length === 1 ? 'it' : 'them'} first, or make ${parts.length === 1 ? 'it' : 'them'} not part of it.`,
      )
    const count = Number(
      one<{ n: number }>(shape.db, 'SELECT count(*) AS n FROM records WHERE table_id = ?', table.id)
        ?.n ?? 0,
    )
    shape.onGone?.(
      all<{ id: string }>(shape.db, 'SELECT id FROM records WHERE table_id = ?', table.id).map(
        (r) => r.id,
      ),
    )
    clearPointers(shape, table.id, `(SELECT id FROM records WHERE table_id = ${lit(table.id)})`)
    for (const side of [
      'versions',
      'provenance',
      'row_files',
      'kit_rows',
      'turned_down',
      'doubts',
      'text_judgements',
      'row_switches',
      'rows_waiting',
      'row_says',
    ])
      run(
        shape.db,
        `DELETE FROM ${side} WHERE record_id IN (SELECT id FROM records WHERE table_id = ?)`,
        table.id,
      )
    // a table written as text takes its lines, and what Alpha judged against them, with it
    run(
      shape.db,
      'DELETE FROM text_judgements WHERE line_key IN (SELECT key FROM text_lines WHERE table_id = ?)',
      table.id,
    )
    run(shape.db, 'DELETE FROM text_lines WHERE table_id = ?', table.id)
    // the memories on its rows, in the trash too; the journal keeps their words (memory step 4)
    run(
      shape.db,
      `DELETE FROM agent_memories WHERE row_id IN (SELECT id FROM records WHERE table_id = ?)
         OR row_id IN (SELECT record_id FROM removed_rows WHERE table_id = ?)`,
      table.id,
      table.id,
    )
    run(shape.db, 'DELETE FROM records_fts WHERE table_id = ?', table.id)
    for (const sql of dropTableSql(table.slug, table.fields.map(spec))) shape.db.exec(sql)
    run(shape.db, 'DELETE FROM records WHERE table_id = ?', table.id)
    run(shape.db, 'DELETE FROM removed_rows WHERE table_id = ?', table.id)
    const sums = dropSummaries(shape, table.id, undefined, ctx)
    run(shape.db, 'DELETE FROM views WHERE table_id = ?', table.id)
    forgetTable(shape.db, table.id)
    forgetTabsOnTable(shape.db, table.id)
    run(shape.db, 'DELETE FROM fields WHERE table_id = ?', table.id)
    run(shape.db, 'DELETE FROM tables WHERE id = ?', table.id)
    tombstone(shape, table.module.id, 'table', table.key ?? table.name, ctx)
    append(shape.db, {
      actor: ctx.actor,
      kind: 'removed',
      words: `Removed the table ${table.name}${count ? ` and its ${count} row${count === 1 ? '' : 's'}` : ''}${sumWords(sums)}.`,
      data: { table: table.id, name: table.name, rows: count, summaries: sums },
      user: ctx.user ?? null,
      turn: ctx.turn ?? null,
      module: table.module.id,
      run: ctx.run ?? null,
    })
    writeManifest(shape, table.module)
  })
}

// Removing a field drops its column (or its junction table) and its provenance; the versions
// keep what the rows held under it, the saved views forget it, and so does the table's trash.
export function removeField(shape: Shape, tableId: string, field: string, ctx: WriteCtx): Table {
  asks(
    shape,
    { table: tableId },
    (t) => ({
      words: `remove ${field} from ${t?.name}`,
      method: 'removeField',
      args: [tableId, field],
    }),
    ctx,
  )
  return tx(shape.db, () => {
    const table = shape.table(tableId)
    if (!table) throw new Refused('That table is not there.')
    const f = findField(table, field)
    dropField(shape, table, f, ctx)
    const sums = dropSummaries(shape, table.id, f.id, ctx)
    append(shape.db, {
      actor: ctx.actor,
      kind: 'removed',
      words: `Removed the field ${f.name} from ${table.name}${sumWords(sums)}.`,
      data: { table: table.id, field: f.id, name: f.name, kind: f.kind, summaries: sums },
      user: ctx.user ?? null,
      turn: ctx.turn ?? null,
      module: table.module.id,
      run: ctx.run ?? null,
    })
    writeManifest(shape, table.module)
    return shape.table(table.id) as Table
  })
}

export function dropField(shape: Shape, table: Table, f: Field, ctx: WriteCtx): void {
  for (const sql of dropFieldSql(table.slug, table.id, spec(f))) shape.db.exec(sql)
  run(shape.db, 'DELETE FROM provenance WHERE field_id = ?', f.id)
  run(shape.db, 'DELETE FROM turned_down WHERE field_id = ?', f.id)
  run(shape.db, 'DELETE FROM doubts WHERE field_id = ?', f.id)
  run(shape.db, 'DELETE FROM fields WHERE id = ?', f.id)
  dropFieldFromViews(shape, table.id, f.id)
  forgetField(shape.db, table.id, f.id)
  dropFieldFromTrash(shape, table.id, f.id)
  tombstone(shape, table.module.id, 'field', f.key ?? f.name, ctx)
}

// The summaries that read a table or one of its fields go with it (clean removal): a summary of
// rows no longer there means nothing. Back come their names.
function dropSummaries(shape: Shape, tableId: string, fieldId: string | undefined, ctx: WriteCtx) {
  const gone = summariesReading(shape, tableId, fieldId).filter(
    (x) => fieldId || x.table.id !== tableId,
  )
  for (const x of gone) {
    dropField(shape, x.table, x.field, ctx)
    writeManifest(shape, x.table.module)
  }
  return gone.map((x) => `${x.field.name} in ${x.table.name}`)
}

const sumWords = (sums: string[]) =>
  sums.length
    ? `, and the summar${sums.length === 1 ? 'y' : 'ies'} ${sums.join(' and ')} that read it`
    : ''

// The rows of a table waiting in the trash forget a field removed from it, with its provenance.
function dropFieldFromTrash(shape: Shape, tableId: string, fieldId: string): void {
  for (const r of all<{ record_id: string; state: string }>(
    shape.db,
    'SELECT record_id, state FROM removed_rows WHERE table_id = ?',
    tableId,
  )) {
    const kept = parse<{ vals?: Record<string, unknown>; provenance?: { field_id?: string }[] }>(
      r.state,
      {},
    )
    if (!kept.vals || !(fieldId in kept.vals)) continue
    delete kept.vals[fieldId]
    kept.provenance = (kept.provenance ?? []).filter((p) => p.field_id !== fieldId)
    run(shape.db, 'UPDATE removed_rows SET state = ? WHERE record_id = ?', json(kept), r.record_id)
  }
}

// A field a kit no longer uses: hidden, its column and rows kept, so the person can still remove
// its rows, or not.
export function hideField(shape: Shape, tableId: string, field: string, ctx: WriteCtx): Table {
  return tx(shape.db, () => {
    const table = shape.table(tableId)
    if (!table) throw new Refused('That table is not there.')
    const f = findField(table, field)
    run(shape.db, 'UPDATE fields SET hidden = 1 WHERE id = ?', f.id)
    append(shape.db, {
      actor: ctx.actor,
      kind: 'shaped',
      words: `${table.name} no longer uses ${f.name}; its values are kept.`,
      data: { table: table.id, field: f.id, name: f.name, hidden: true },
      user: ctx.user ?? null,
      turn: ctx.turn ?? null,
      module: table.module.id,
      run: ctx.run ?? null,
    })
    writeManifest(shape, table.module)
    return shape.table(table.id) as Table
  })
}

// The fields a table no longer uses, each with how many rows still hold a value under it.
export function hiddenFields(shape: Shape, tableId: string): (Field & { rows: number })[] {
  const t = shape.table(tableId)
  if (!t) return []
  return all<{
    id: string
    name: string
    slug: string
    kind: FieldKind
    options: string
    key: string | null
  }>(
    shape.db,
    'SELECT id, name, slug, kind, options, key FROM fields WHERE table_id = ? AND hidden = 1 ORDER BY position',
    t.id,
  ).map((f) => {
    const o = parse<{ many?: boolean; indexed?: boolean; relatesTo?: string }>(f.options, {})
    const field: Field = {
      id: f.id,
      name: f.name,
      slug: f.slug,
      kind: f.kind,
      sensitive: false,
      choices: [],
      tones: {},
      default: null,
      about: null,
      aboutBy: null,
      relatesTo: o.relatesTo ?? null,
      many: f.kind === 'relation' && !!o.many,
      tags: f.kind === 'choice' && !!o.many,
      summary: null,
      per: null,
      partOf: false,
      indexed: !!o.indexed,
      key: f.key,
    }
    return { ...field, rows: valuesUnder(shape, t, field) }
  })
}

// How many rows hold a value under a field.
function valuesUnder(shape: Shape, t: Table, f: Field): number {
  if (f.kind === 'summary') return 0
  const sql = f.many
    ? `SELECT count(DISTINCT record_id) AS n FROM ${quote(junctionName(t.slug, f.slug))}`
    : `SELECT count(*) AS n FROM ${quote(t.slug)} WHERE ${quote(f.slug)} IS NOT NULL`
  return Number(one<{ n: number }>(shape.db, sql)?.n ?? 0)
}

const values = (k: number) => `${k} value${k === 1 ? '' : 's'}`

// A column the person (or Alpha, on their word) deletes: out of the table everywhere, and out of a
// kit's next update, its values kept under it, so Bring back in Logs puts it back as it was
// (deleteField's line, world/records/revert.ts). A kit's module lists it with the fields it no
// longer uses, where its values can be removed for good.
export function deleteField(shape: Shape, tableId: string, field: string, ctx: WriteCtx): Table {
  asks(
    shape,
    { table: tableId },
    (t) => ({
      words: `delete ${field} from ${t?.name}`,
      method: 'deleteField',
      args: [tableId, field],
    }),
    ctx,
  )
  return tx(shape.db, () => {
    const table = shape.table(tableId)
    if (!table) throw new Refused('That table is not there.')
    const f = findField(table, field)
    if (table.fields.length <= 1) throw new Refused('A table keeps at least one column.')
    const reading = summariesReading(shape, table.id, f.id)
    if (reading.length)
      throw new Refused(
        `${reading.map((x) => `${x.field.name} in ${x.table.name}`).join(' and ')} ${reading.length === 1 ? 'reads' : 'read'} ${f.name}; delete ${reading.length === 1 ? 'it' : 'them'} first.`,
      )
    const rows = valuesUnder(shape, table, f)
    run(shape.db, 'UPDATE fields SET hidden = 1 WHERE id = ?', f.id)
    tombstone(shape, table.module.id, 'field', f.key ?? f.name, ctx)
    append(shape.db, {
      actor: ctx.actor,
      kind: 'removed',
      words: `Deleted the column ${f.name} from ${table.name}, with its ${values(rows)}.`,
      data: { table: table.id, field: f.id, name: f.name, rows, deleted: true },
      user: ctx.user ?? null,
      turn: ctx.turn ?? null,
      module: table.module.id,
      run: ctx.run ?? null,
    })
    writeManifest(shape, table.module)
    return shape.table(table.id) as Table
  })
}

// A deleted column back where it was, with its values, or out again (a revert of that revert);
// back come its name, or why it stays as it is. No line of its own: the revert's line says it.
export function columnBack(
  shape: Shape,
  tableId: string,
  fieldId: string,
): { name: string; rows: number } | { left: string } {
  const table = shape.table(tableId)
  const f = one<{ name: string; key: string | null; hidden: number }>(
    shape.db,
    'SELECT name, key, hidden FROM fields WHERE id = ? AND table_id = ?',
    fieldId,
    tableId,
  )
  if (!table || !f) return { left: 'its values were removed for good since' }
  if (!f.hidden) return { left: 'it is there already' }
  if (table.fields.some((x) => x.name.toLowerCase() === f.name.toLowerCase()))
    return { left: `a column named ${f.name} is there now` }
  run(shape.db, 'UPDATE fields SET hidden = 0 WHERE id = ?', fieldId)
  run(
    shape.db,
    "DELETE FROM tombstones WHERE module_id = ? AND kind = 'field' AND key = ?",
    table.module.id,
    (f.key ?? f.name).toLowerCase(),
  )
  const back = shape.table(tableId) as Table
  const field = back.fields.find((x) => x.id === fieldId) as Field
  return { name: f.name, rows: valuesUnder(shape, back, field) }
}

export function columnAway(
  shape: Shape,
  tableId: string,
  fieldId: string,
  ctx: WriteCtx,
): string | null {
  const table = shape.table(tableId)
  const f = table?.fields.find((x) => x.id === fieldId)
  if (!table || !f) return null
  run(shape.db, 'UPDATE fields SET hidden = 1 WHERE id = ?', f.id)
  tombstone(shape, table.module.id, 'field', f.key ?? f.name, ctx)
  return f.name
}

// A hidden field removed for good, with its values: through the deletes-own gate's words in
// the window, by the person.
export function removeHiddenField(
  shape: Shape,
  tableId: string,
  fieldId: string,
  ctx: WriteCtx,
): void {
  tx(shape.db, () => {
    const table = shape.table(tableId)
    const f = hiddenFields(shape, tableId).find((x) => x.id === fieldId)
    if (!table || !f) throw new Refused('That field is not there.')
    dropField(shape, table, f, ctx)
    append(shape.db, {
      actor: ctx.actor,
      kind: 'removed',
      words: `Removed the field ${f.name} from ${table.name}, with its ${f.rows} value${f.rows === 1 ? '' : 's'}.`,
      data: { table: table.id, field: f.id, name: f.name, rows: f.rows },
      user: ctx.user ?? null,
      turn: ctx.turn ?? null,
      module: table.module.id,
      run: ctx.run ?? null,
    })
    writeManifest(shape, table.module)
  })
}

// What the person removed on purpose, so a kit's update does not bring it back.
export function tombstone(
  shape: Shape,
  moduleId: string,
  kind: 'field' | 'table' | 'row' | 'view',
  key: string,
  ctx: WriteCtx,
): void {
  run(
    shape.db,
    'INSERT OR REPLACE INTO tombstones (module_id, kind, key, removed_at, removed_by) VALUES (?, ?, ?, ?, ?)',
    moduleId,
    kind,
    key.toLowerCase(),
    now(),
    actorName(ctx.actor),
  )
}

export function tombstoned(
  shape: Shape,
  moduleId: string,
  kind: 'field' | 'table' | 'row' | 'view',
  key: string,
): boolean {
  return !!one(
    shape.db,
    'SELECT 1 FROM tombstones WHERE module_id = ? AND kind = ? AND key = ?',
    moduleId,
    kind,
    key.toLowerCase(),
  )
}

// The rows pointing at these rows let go of them: a relation column set to nothing, a
// junction row gone. `ids` is a SQL list or subquery of the rows going; back comes how many
// rows let go.
export function clearPointers(shape: Shape, tableId: string, ids: string): number {
  const rows = new Set<string>()
  for (const t of shape.tables())
    for (const f of t.fields) {
      if (f.kind !== 'relation' || f.relatesTo !== tableId) continue
      if (f.many) {
        const j = quote(junctionName(t.slug, f.slug))
        const was = all<{ record_id: string }>(
          shape.db,
          `SELECT DISTINCT record_id FROM ${j} WHERE other_id IN ${ids}`,
        ).map((r) => r.record_id)
        for (const id of was) rows.add(id)
        run(shape.db, `DELETE FROM ${j} WHERE other_id IN ${ids}`)
        // a list left empty has no value there any more, so no provenance either
        for (const id of was)
          run(
            shape.db,
            `DELETE FROM provenance WHERE record_id = ? AND field_id = ? AND NOT EXISTS (SELECT 1 FROM ${j} WHERE record_id = ?)`,
            id,
            f.id,
            id,
          )
      } else {
        const was = all<{ id: string }>(
          shape.db,
          `SELECT id FROM ${quote(t.slug)} WHERE ${quote(f.slug)} IN ${ids}`,
        ).map((r) => r.id)
        for (const id of was) rows.add(id)
        run(
          shape.db,
          `UPDATE ${quote(t.slug)} SET ${quote(f.slug)} = NULL WHERE ${quote(f.slug)} IN ${ids}`,
        )
        for (const id of was)
          run(shape.db, 'DELETE FROM provenance WHERE record_id = ? AND field_id = ?', id, f.id)
      }
    }
  return rows.size
}

// How many rows point at these rows, for the words before a removal.
export function pointersAt(shape: Shape, tableId: string, ids: string[]): number {
  if (!ids.length) return 0
  const marks = ids.map(() => '?').join(', ')
  const rows = new Set<string>()
  for (const t of shape.tables())
    for (const f of t.fields) {
      if (f.kind !== 'relation' || f.relatesTo !== tableId) continue
      for (const r of all<{ id: string }>(
        shape.db,
        f.many
          ? `SELECT DISTINCT record_id AS id FROM ${quote(junctionName(t.slug, f.slug))} WHERE other_id IN (${marks})`
          : `SELECT id FROM ${quote(t.slug)} WHERE ${quote(f.slug)} IN (${marks})`,
        ...ids,
      ))
        rows.add(r.id)
    }
  return rows.size
}

export function dropFieldFromViews(shape: Shape, tableId: string, fieldId: string): void {
  for (const v of all<{ id: string; config: string }>(
    shape.db,
    'SELECT id, config FROM views WHERE table_id = ?',
    tableId,
  )) {
    const c = ViewConfig.parse(parse(v.config, {}))
    const not = (id: string | null) => (id === fieldId ? null : id)
    const kept: ViewConfig = {
      ...c,
      filters: { ...c.filters, rules: c.filters.rules.filter((r) => r.field !== fieldId) },
      sorts: c.sorts.filter((x) => x.field !== fieldId),
      group: not(c.group),
      by: not(c.by),
      measure: not(c.measure),
      hidden: c.hidden.filter((x) => x !== fieldId),
      order: c.order.filter((x) => x !== fieldId),
      widths: Object.fromEntries(Object.entries(c.widths).filter(([k]) => k !== fieldId)),
      wrap: c.wrap.filter((x) => x !== fieldId),
      overflow: c.overflow.filter((x) => x !== fieldId),
      totals: Object.fromEntries(Object.entries(c.totals).filter(([k]) => k !== fieldId)),
      colours: {
        tint: not(c.colours.tint),
        when: c.colours.when.filter((w) => w.field !== fieldId),
      },
    }
    if (JSON.stringify(kept) !== JSON.stringify(c))
      run(shape.db, 'UPDATE views SET config = ? WHERE id = ?', json(kept), v.id)
  }
}
