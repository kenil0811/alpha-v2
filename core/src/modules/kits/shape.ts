import type { KitManifest, Setup } from '@alpha/kit-sdk'
import type { z } from 'zod'
import { now, run } from '../../world/db.ts'
import { isPersonsOwn, Refused } from '../../world/kinds.ts'
import { setPer } from '../../world/records/fold.ts'
import type { FieldInput, Module, PeopleMap, Table, WriteCtx } from '../../world/shape/index.ts'
import { placeOf } from '../../world/shape/parts.ts'
import type { TextSpec } from '../../world/text.ts'
import { kitLine } from '../../world/text-kit.ts'
import { hashOf, resolveConfig } from '../../world/views.ts'
import type { World } from '../../world/world.ts'
import { rowHash } from './read.ts'

// A table's fields of one sort: plain, relations, or summaries (which read the relations). The
// tables they point at are the kit's own by key where it has them, so a table the person renamed is
// still the one pointed at.
export function fieldsOf(
  spec: KitManifest['tables'][number],
  sort: 'plain' | 'relation' | 'summary',
  tableOf: (name: string) => string = (name) => name,
): FieldInput[] {
  const sortOf = (k: string) => (k === 'relation' || k === 'summary' ? k : 'plain')
  return spec.fields
    .filter((f) => sortOf(f.kind) === sort)
    .map((f) => ({
      name: f.name,
      kind: f.kind,
      ...(f.choices ? { choices: f.choices } : {}),
      ...(f.tones ? { tones: f.tones } : {}),
      ...(f.default ? { default: f.default } : {}),
      ...(f.relates_to ? { relatesTo: tableOf(f.relates_to) } : {}),
      ...(f.many ? { many: true } : {}),
      ...(f.part_of ? { partOf: true } : {}),
      ...(f.summary ? { summary: { ...f.summary, of: tableOf(f.summary.of) } } : {}),
      ...(f.per ? { per: f.per } : {}),
      ...(f.indexed ? { indexed: true } : {}),
      ...(f.sensitive ? { sensitive: true } : {}),
      ...(f.kept ? { kept: true } : {}),
      key: f.key ?? f.name,
      ...(f.about ? { about: f.about, aboutBy: 'kit' as const } : {}),
    }))
}

// Tables first without their relations, then the relations, so a table can point at one made after
// it, then the summaries, which read the relations. A kit's field is matched by its key, so a
// rename the kit declares in its history is a rename in place; what the person removed stays
// removed (tombstones); a field the kit no longer uses is hidden, its rows kept. A newer version
// never removes data.
export function shapeTables(
  world: World,
  module: Module,
  manifest: KitManifest,
  ctx: WriteCtx,
): void {
  const lower = (s: string) => s.toLowerCase()
  // the kit's own table by the name it gives it: by its lasting key, so a rename splits nothing
  const own = (name: string) => world.shape.ownTable(module.id, name)
  const tableOf = (name: string) => own(name)?.id ?? name
  const tablesNamed = (name: string | undefined): Table[] =>
    name
      ? [own(name)].filter((t): t is Table => !!t && t.module.id === module.id)
      : world.shape.tables(module.id)
  const byKey = (t: Table, key: string) =>
    t.fields.find((x) => lower(x.key ?? x.name) === lower(key))
  // the renames the kit declares, by key, before anything is matched
  for (const r of manifest.history?.renamed ?? [])
    for (const t of tablesNamed(r.table)) {
      const f = byKey(t, r.from)
      if (!f) continue
      if (lower(f.name) !== lower(r.to)) world.shape.rename({ table: t.id, field: f.id }, r.to, ctx)
      // its key follows the kit's field as it is now named: an explicit key, else the new name
      const spec = manifest.tables
        .find((x) => lower(x.name) === lower(t.name))
        ?.fields.find((x) => lower(x.name) === lower(r.to))
      run(world.db, 'UPDATE fields SET key = ? WHERE id = ?', spec?.key ?? r.to, f.id)
    }
  for (const spec of manifest.tables) {
    const t = own(spec.name)
    if (!t) {
      if (world.shape.tombstoned(module.id, 'table', spec.name)) continue
      world.shape.makeTable(module.id, spec.name, fieldsOf(spec, 'plain'), ctx, {
        ...(spec.about ? { about: spec.about, aboutBy: 'kit' } : {}),
        ...(spec.setup ? { setup: true } : {}),
        key: spec.name,
      })
    } else if (t.module.id !== module.id)
      throw new Refused(`There is already a table called ${spec.name} in ${t.module.name}.`)
    else world.shape.claimTable(t, module.id, spec.name)
  }
  for (const spec of manifest.tables) {
    const before = own(spec.name)
    if (!before) continue
    // a field from before keys is matched by its name once, and keyed from then on
    for (const f of before.fields)
      if (!f.key) {
        const sf = spec.fields.find((x) => lower(x.name) === lower(f.name))
        if (sf) world.shape.setKey(f.id, sf.key ?? sf.name)
      }
    const t = world.shape.table(before.id) as Table
    const missing = [...fieldsOf(spec, 'plain'), ...fieldsOf(spec, 'relation', tableOf)].filter(
      (f) =>
        !byKey(t, f.key as string) && !world.shape.tombstoned(module.id, 'field', f.key as string),
    )
    if (missing.length) world.shape.addFields(t.id, missing, ctx)
    // a relation the kit now says holds a list, a choice that it holds several
    for (const f of spec.fields) {
      if ((f.kind !== 'relation' && f.kind !== 'choice') || !f.many) continue
      const was = byKey(world.shape.table(t.id) as Table, f.key ?? f.name)
      if (was && !was.many && !was.tags) world.shape.setMany(t.id, was.name, ctx)
    }
    for (const f of spec.fields) {
      if (f.kind !== 'choice') continue
      // a newer version's new choices go in where the kit has them, after the choice before them;
      // none is taken away
      const was = byKey(world.shape.table(t.id) as Table, f.key ?? f.name)
      const kit = f.choices ?? []
      if (was && kit.some((c) => !was.choices.includes(c))) {
        const merged = [...was.choices]
        kit.forEach((c, i) => {
          if (merged.includes(c)) return
          const after = kit
            .slice(0, i)
            .reverse()
            .find((k) => merged.includes(k))
          merged.splice(after ? merged.indexOf(after) + 1 : 0, 0, c)
        })
        world.shape.setChoices(t.id, was.name, merged, ctx)
      }
      // a field that follows the work is the kit's alone: a choice it dropped goes, but one a row
      // still holds
      const own = f.auto ? byKey(world.shape.table(t.id) as Table, f.key ?? f.name) : undefined
      if (own?.choices.some((c) => !kit.includes(c))) {
        const held = new Set(world.records.list(t.id).map((r) => String(r.values[own.slug] ?? '')))
        const left = [...kit, ...own.choices.filter((c) => !kit.includes(c) && held.has(c))]
        if (left.length < own.choices.length) world.shape.setChoices(t.id, own.name, left, ctx)
      }
      // a choice's colours come with the kit's version of it, unless someone else set them since:
      // those are theirs, and stand
      if (was && f.tones && !world.shape.tonesSetByOthers(was.id))
        world.shape.setTones(t.id, was.name, f.tones, ctx)
      // its default the same: the kit's, unless someone else starred one since
      const now = byKey(world.shape.table(t.id) as Table, f.key ?? f.name)
      if (now && f.default && now.default !== f.default && !world.shape.defaultSetByOthers(now.id))
        world.shape.setDefault(t.id, now.name, f.default, ctx)
    }
    // a relation the kit now says is part of its row; one whose rows don't all have
    // their row yet stays as it is, and says why
    for (const f of spec.fields) {
      if (f.kind !== 'relation' || !f.part_of) continue
      const was = byKey(world.shape.table(t.id) as Table, f.key ?? f.name)
      if (!was || was.partOf) continue
      try {
        world.shape.setPartOf(t.id, was.id, true, ctx)
      } catch (err) {
        if (!(err instanceof Refused)) throw err
        world.line({
          actor: ctx.actor,
          kind: 'noted',
          words: `${t.name} keeps its own tab for now: ${err.message}`,
          module: module.id,
        })
      }
    }
    // a person field the kit now says is one row per person: rows that share a
    // person fold into one; a table some of whose rows name no one stays as it is, and says why
    for (const f of spec.fields) {
      if (f.kind !== 'person' || !f.per) continue
      const was = byKey(world.shape.table(t.id) as Table, f.key ?? f.name)
      if (!was || was.per) continue
      try {
        setPer(world.records, t.id, was.id, ctx, f.per)
      } catch (err) {
        if (!(err instanceof Refused)) throw err
        world.line({
          actor: ctx.actor,
          kind: 'noted',
          words: `${t.name} may hold more than one row per person for now: ${err.message}`,
          module: module.id,
        })
      }
    }
    // a new version's setup tables move to Setup; where a table shows is the
    // person's after that, so a kit never takes one back out
    if (spec.setup && !(world.shape.table(t.id) as Table).setup)
      world.shape.setSetup(t.id, true, ctx)
    // a table the kit keeps as a tab, the first time it says so: whether it stays one is the
    // person's after that, so a line saying someone chose leaves it as they left it
    const now = world.shape.table(t.id) as Table
    if (spec.tab && !now.tab && !tabChosen(world, t.id) && ['part', 'setup'].includes(placeOf(now)))
      world.shape.setTab(t.id, true, ctx)
    // the word that lets Alpha add a row, as the kit's version says it now
    world.shape.setAddedOn(t.id, spec.added_on ?? null)
    // how it is written, as text (step 3; its terms too, 29 Nov), and its rows' one-press moves
    const { text, moves, head, yours, flow } = spec
    const opens = spec.opens === 'page' ? spec.opens : undefined
    const auto = spec.fields.filter((f) => f.auto).map((f) => f.key ?? f.name)
    world.shape.setWritten(
      t.id,
      text || moves || opens || head || yours || flow || auto.length
        ? { text, moves, opens, head, yours, flow, ...(auto.length ? { auto } : {}) }
        : null,
    )
    // what each means, as the kit says it; a sentence the person wrote stands (describe says so)
    if (spec.about) world.shape.describe({ table: t.id }, spec.about, 'kit', ctx)
    for (const f of spec.fields) {
      const was = byKey(world.shape.table(t.id) as Table, f.key ?? f.name)
      if (was && f.about) world.shape.describe({ table: t.id, field: was.id }, f.about, 'kit', ctx)
    }
    // the kinds of document its rows take: a newer version's new kinds join them, none goes
    if (spec.documents?.length) {
      const was = world.shape.table(t.id)?.documents ?? []
      const kinds = [...was, ...spec.documents.filter((k) => !was.includes(k))]
      if (kinds.length !== was.length) world.shape.setDocuments(t.id, kinds, ctx)
    }
    // how its rows name people, as the kit says; its rows are read for them again when it changes
    if (spec.people) world.people.mapTable(t.id, spec.people as PeopleMap, ctx)
  }
  // the summaries, once every table has its relations
  for (const spec of manifest.tables) {
    const t = own(spec.name)
    if (!t || t.module.id !== module.id) continue
    const missing = fieldsOf(spec, 'summary', tableOf).filter(
      (f) =>
        !byKey(t, f.key as string) && !world.shape.tombstoned(module.id, 'field', f.key as string),
    )
    if (missing.length) world.shape.addFields(t.id, missing, ctx)
  }
  // the fields the kit no longer uses: hidden, their rows kept
  for (const r of manifest.history?.removed ?? [])
    for (const t of tablesNamed(r.table)) {
      const f = byKey(t, r.key)
      if (f) world.shape.hideField(t.id, f.id, ctx)
    }
}

// A kit's views: made when the table has none by that name; on update, replaced while nobody has
// changed the kit's version (its hash is still there), else left as theirs. A view the kit made and
// no longer names goes on update while nobody has changed it; one a person changed stays theirs. One
// the kit says it renamed keeps its place among the person's lists.
export function shapeViews(
  world: World,
  module: Module,
  manifest: KitManifest,
  ctx: WriteCtx,
): void {
  const lower = (s: string) => s.toLowerCase()
  for (const spec of manifest.tables) {
    const t = world.shape.ownTable(module.id, spec.name)
    if (!t) continue
    // how the table first opens, as the kit's version says it now
    if (spec.view) {
      const { kind, by, until, group, measure } = resolveConfig(t, spec.view)
      world.shape.setStartView(t.id, { kind, by, until, group, measure })
    } else world.shape.setStartView(t.id, null)
    for (const { name, default: isDefault, about, ...given } of spec.views) {
      const config = resolveConfig(t, given)
      const hash = hashOf(config)
      const listed = (n: string | undefined) =>
        world.views.list(t.id).find((v) => lower(v.name) === lower(n ?? ''))
      const before = manifest.history?.lists.find(
        (r) => lower(r.table) === lower(spec.name) && lower(r.to) === lower(name),
      )?.from
      const old = listed(before)
      const was = listed(name) ?? (old?.kitHash ? old : undefined)
      if (!was && world.shape.tombstoned(t.module.id, 'view', `${t.key ?? t.name}:${name}`))
        continue
      const said = about ? { about } : {}
      if (!was)
        world.views.save(
          {
            table: t.id,
            name,
            config,
            isDefault: !!isDefault,
            madeBy: 'kit',
            kitHash: hash,
            ...said,
          },
          ctx,
        )
      else if (
        was.kitHash &&
        (was.kitHash !== hash || was.name !== name || (about && was.about !== about))
      )
        world.views.save({ table: t.id, id: was.id, name, config, kitHash: hash, ...said }, ctx)
    }
    const named = new Set(spec.views.map((v) => v.name.toLowerCase()))
    for (const v of world.views.list(t.id))
      if (v.madeBy === 'kit' && v.kitHash && !named.has(v.name.toLowerCase()))
        world.views.remove(v.id, ctx)
  }
}

export function landSetup(
  world: World,
  moduleId: string,
  setup: z.infer<typeof Setup>,
  kit: string,
  ctx: WriteCtx,
  replaceable: (recordId: string) => boolean,
  texts: Record<string, TextSpec> = {}, // the tables written as text, by name: their lines go in as text
) {
  let landed = 0
  let kept = 0
  for (const [tableName, rows] of Object.entries(setup)) {
    const t = world.shape.ownTable(moduleId, tableName)
    if (!t && world.shape.tombstoned(moduleId, 'table', tableName)) {
      kept += rows.length // the person removed the table: its rows stay out
      continue
    }
    if (!t)
      throw new Refused(`The kit's setup rows are for a table it does not make: ${tableName}.`)
    for (const row of rows) {
      // a table written as text takes the kit's lines, each read into its row (world/text.ts)
      if (row.line && row.under) {
        const key = `${t.id}:${row.key}` // a line's key is its table's own
        const spec = texts[tableName]
        if (spec) {
          kitLine(world, t, spec, key, row.under, row.line, row.values, !!row.suggested, ctx)
          // a row the kit shipped before as a plain setup row is a line now: its row holds it
          const was = world.records.byKey(t.id, `setup:${row.key}`)
          if (was) world.records.remove(t.id, [was], { ...ctx, anyway: true })
        }
        landed++
        continue
      }
      const key = `setup:${row.key}`
      const existing = world.records.byKey(t.id, key)
      if (existing && !replaceable(existing)) {
        kept++
        continue
      }
      if (!existing && world.shape.tombstoned(t.module.id, 'row', key)) {
        kept++ // removed by the person: stays removed
        continue
      }
      world.records.land(
        t.id,
        [{ key, values: row.values }],
        { connector: 'kit', account: kit },
        ctx,
      )
      const r = world.records.byKey(t.id, key)
      // a value the person made their own stands, and is not marked the kit's assumption again:
      // one typed back to the kit's own leaves the row as the kit has it, so it is landed here
      const was = r ? (world.records.get(r)?.record.provenance ?? {}) : {}
      const theirs = (name: string) => {
        const p = was[t.fields.find((x) => x.name === name)?.slug ?? '']
        return p?.kind === 'stated' && isPersonsOwn(p)
      }
      const assumed = Object.entries(row.assumed ?? {}).filter(
        ([f]) => f in row.values && !theirs(f),
      )
      if (r && assumed.length) {
        world.records.change(
          t.id,
          [
            {
              id: r,
              values: Object.fromEntries(assumed.map(([f]) => [f, row.values[f]])),
              provenance: { kind: 'assumed', basis: assumed[0]?.[1] ?? '' },
              per_field: Object.fromEntries(
                assumed.map(([f, basis]) => [f, { kind: 'assumed' as const, basis }]),
              ),
            },
          ],
          ctx,
        )
      }
      // a row the kit ships switched off starts so; an update never changes a row's switch (W14)
      if (r && !existing && row.off)
        run(
          world.db,
          'INSERT OR IGNORE INTO row_switches (record_id, off_at, off_by) VALUES (?, ?, NULL)',
          r,
          now(),
        )
      if (r) {
        run(
          world.db,
          'INSERT OR REPLACE INTO kit_rows (record_id, installed_hash) VALUES (?, ?)',
          r,
          rowHash(world.records.rawValues(r)?.vals ?? {}),
        )
        landed++
      }
    }
  }
  return { landed, kept }
}

// Where the kit puts its module: inside the module it names, made empty when there is none. On
// update the kit's place stands only while nobody else has placed the module.
export function placeModule(
  world: World,
  module: Module,
  within: string | undefined,
  ctx: WriteCtx,
) {
  const by = world.shape.placedBy(module.id)
  if (by === 'person' || by === 'alpha') return
  if (!within && by !== 'kit') return
  const parent = within
    ? (world.shape.ownModule(within) ?? world.shape.makeModule(within, ctx, within))
    : null
  if ((parent?.id ?? null) !== module.parent || by !== 'kit')
    world.shape.place(module.id, parent?.id ?? null, ctx)
}

export function currentRowHash(world: World, recordId: string): string | null {
  const r = world.records.rawValues(recordId)
  return r ? rowHash(r.vals) : null
}

// Whether a table was ever kept as a tab or taken off the tabs, by anyone: theirs from then on.
function tabChosen(world: World, table: string): boolean {
  return !!world.db
    .prepare(
      "SELECT 1 FROM journal WHERE kind = 'shaped' AND json_extract(data, '$.table') = ? AND json_extract(data, '$.tab') IS NOT NULL LIMIT 1",
    )
    .get(table)
}
