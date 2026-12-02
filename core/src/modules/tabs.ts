// Making a tab (tabs on every row, step 2). A tab with a maker is made by that script, one of its
// module's, run for one row and one choice in the module's sandbox as a try runs: it is handed the
// row (its values by field, its name) and the choice, may read the module's tables and what its kit
// uses, has the model write words with no tools, and hands back each value with its source. What
// it hands back is kept with its as-of time until a refresh or an automation makes it again. One make
// per row, tab and choice at a time: a second ask joins the one under way; rows make side by side
// (call 30). A failed make keeps the last result; one that does not apply says why (call 11).

import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { pageFile } from '../pages/pages.ts'
import { monthOf } from '../world/day.ts'
import { newId, run } from '../world/db.ts'
import { Refused } from '../world/kinds.ts'
import { missingOf, needsWords } from '../world/tabs/needs.ts'
import { fingerprintOf } from '../world/tabs/reads.ts'
import {
  type Choice,
  choiceKey,
  currentOf,
  draftOf,
  dropDraft,
  editDraft,
  keepMade,
  type Made,
  makeOf,
  resaveVersion,
  type Sourced,
  saveVersion,
  setMake,
  shownValues,
  type Version,
  versionOf,
  versionsOf,
} from '../world/tabs/results.ts'
import { explain, settled, type ValueSource } from '../world/tabs/sources.ts'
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
  // an option's words where they are not the value itself: a month's first day as October 2026
  words: Record<string, string>
  picked: string
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v)
// a date as a chooser says it: a month's first day is that month (October 2026), any other day
// its day (3 October 2026)
const dayWords = (v: string) =>
  `${v.endsWith('-01') ? '' : `${Number(v.slice(8, 10))} `}${MONTH_NAMES[Number(v.slice(5, 7)) - 1]} ${v.slice(0, 4)}`

export interface TabView {
  state: 'none' | 'making' | 'made' | 'failed' | 'cannot'
  made: Made | null
  words: string | null // failed: why; cannot: why this row is not one it can be made for
  step: string | null
  at: string | null // when the make that failed ended
  choosers: ChooserView[]
  choice: Choice
  // what its maker read has changed since the result shown was made (call 27): from its
  // fingerprint, never the clock; false where its maker read what Alpha cannot fingerprint
  changed: boolean
  versions: Version[] // this choice's saved versions, the newest first
  showing: string | null // the saved version shown in place of the current result
  by: string | null // who made what is shown, in words (you, a name, an automation's name)
  // the person's own edits to its words, not saved as a version yet: which values, since when
  draft: { keys: string[]; at: string } | null
  // what it relies on that is gone (step 6): it keeps its last result and makes nothing new
  needs: string | null
}

// the person's draft on the result shown, as the view says it
function draftFor(
  world: World,
  tab: TabDef,
  record: string,
  choice: Choice,
  from: string | null,
  me: string | null,
): TabView['draft'] {
  const d = me ? draftOf(world.db, tab.id, record, choice, me) : null
  return d && d.from === from ? { keys: Object.keys(d.values), at: d.at } : null
}

// who made a result, in words for the person reading
export function byWords(world: World, by: string, me: string | null): string {
  const [kind, id = ''] = [by.slice(0, by.indexOf(':')), by.slice(by.indexOf(':') + 1)]
  if (kind === 'automation') return id
  if (kind === 'person') return id === me ? 'you' : (world.user(id)?.name ?? 'a person')
  if (id === 'chief') return 'the Chief of staff'
  return world.agents.get(id)?.name ?? 'an agent'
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
        // dates newest first by the date itself, whenever their rows were added
        if (options.every(isDay)) options.sort((a, b) => b.localeCompare(a))
      }
    }
    // a pick made before stays offered while what it made is kept, its source row gone or not
    for (const k of keptChoices(world, tab.id, record))
      if (k[c.key] && !options.includes(k[c.key] as string)) options.push(k[c.key] as string)
    const want = asked[c.key]
    const days = options.length > 0 && options.every(isDay)
    // months: the one still running is offered, the last full one is picked first
    const running = monthOf()
    const first =
      days && options.every((o) => o.endsWith('-01'))
        ? (options.find((o) => o.slice(0, 7) < running) ?? options[0])
        : options[0]
    return {
      key: c.key,
      label: c.label,
      options,
      words: days ? Object.fromEntries(options.map((o) => [o, dayWords(o)])) : {},
      picked: want && options.includes(want) ? want : (first ?? ''),
    }
  })
  return { choosers, choice: Object.fromEntries(choosers.map((c) => [c.key, c.picked])) }
}

// Whether what a result's maker read is different now: its questions asked again
export const changedSince = (world: World, record: string, choice: Choice, made: Made): boolean =>
  !!made.fingerprint && fingerprintOf(world, record, choice, made.reads) !== made.fingerprint

export function tabView(
  world: World,
  tab: TabDef,
  record: string,
  asked: Choice,
  version: string | null = null,
  me: string | null = null, // who reads it: their own edits say "you"
): TabView {
  const { choosers, choice } = choosersFor(world, tab, record, asked)
  const saved = version ? versionOf(world.db, tab.id, record, version) : null
  const made = saved ?? currentOf(world.db, tab.id, record, choice)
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
    changed: !!made && changedSince(world, record, choice, made),
    versions: versionsOf(world.db, tab.id, record, choice).map((v) => ({
      ...v,
      by: byWords(world, v.madeBy, me),
    })),
    showing: saved ? saved.id : null,
    by: made ? byWords(world, made.madeBy, me) : null,
    draft: draftFor(world, tab, record, choice, saved?.id ?? null, me),
    needs: needsWords(missingOf(world, tab.id)),
  }
}

const under = new Map<string, Promise<MadeOutcome>>()

// A value as the maker handed it: with its source when it gave one, else on its own
const sourced = (v: unknown): Sourced =>
  v && typeof v === 'object' && 'value' in v && 'source' in v ? (v as Sourced) : { value: v }

// What became of one make: made, failed, cannot be made for the row, or skipped as nothing it read
// had changed since its kept result (an automation's make, call 27)
export type MadeOutcome = 'made' | 'failed' | 'cannot' | 'unchanged'

// Make the tab for a row and a choice, as the person asked or an automation does: joining a make
// of the same already under way. What the maker reads is kept with what it made, as the questions
// it asked and their answers' fingerprint (call 27); an automation skips a row whose answers are
// the same as when its kept result was made.
export function makeTab(
  world: World,
  runner: AutomationRunner,
  tab: TabDef,
  record: string,
  asked: Choice,
  who: { user: string | null; automation?: string },
  options: { skipUnchanged?: boolean } = {},
): Promise<MadeOutcome> {
  // the choice as the tab shows it: a pick it does not offer, or none, is its first option
  const { choice } = choosersFor(world, tab, record, asked)
  const key = `${tab.id}:${record}:${choiceKey(choice)}`
  const going = under.get(key)
  if (going) return going
  const p = (async (): Promise<MadeOutcome> => {
    const module = world.shape.module(tab.module_id)
    const got = world.records.get(record)
    if (!module || !got || !tab.maker) return 'failed'
    // a tab that lacks what it relies on makes nothing new: it keeps its last (step 6)
    if (missingOf(world, tab.id).length) return 'failed'
    const kept = currentOf(world.db, tab.id, record, choice)
    if (
      options.skipUnchanged &&
      kept &&
      !changedSince(world, record, choice, kept) &&
      kept.fingerprint
    )
      return 'unchanged'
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
    const runId = newId('n')
    runner.reads.set(runId, { reads: [], untracked: [] })
    try {
      const out = await runner.runScript(
        { id: module.id, name: module.name, dir: module.dir },
        makerPath(module.dir, tab.maker),
        input,
        // an automation's makes are its own, in Logs and Usage; a person's, the tab's
        who.automation ?? `${tab.title} tab`,
        null,
        { user: who.user, turn: null },
        runId,
      )
      const read = runner.reads.get(runId) ?? { reads: [], untracked: [] }
      // what its use of the model cost counts on this tab (call 29)
      run(world.db, 'UPDATE spend SET tab_id = ? WHERE run = ?', tab.id, out.id)
      const r = out.result as { tab?: string; values?: unknown; words?: unknown; step?: unknown }
      if (out.state !== 'ok') {
        setMake(world.db, tab.id, record, choice, {
          state: 'failed',
          words: out.words,
          runId: out.id,
        })
        return 'failed'
      }
      if (r?.tab === 'cannot') {
        setMake(world.db, tab.id, record, choice, {
          state: 'cannot',
          words: String(r.words ?? 'This tab cannot be made for this row.'),
          step: typeof r.step === 'string' ? r.step : null,
          runId: out.id,
        })
        return 'cannot'
      }
      if (r?.tab !== 'made' || !r.values || typeof r.values !== 'object') {
        setMake(world.db, tab.id, record, choice, {
          state: 'failed',
          words: `${tab.title}'s maker gave back nothing to draw.`,
          runId: out.id,
        })
        return 'failed'
      }
      keepMade(world.db, {
        tab: tab.id,
        record,
        table: got.table.id,
        choice,
        // a figure over many rows worked out again by Alpha, from the rows as they are
        values: settled(
          world,
          Object.fromEntries(
            Object.entries(r.values as Record<string, unknown>).map(([k, v]) => [k, sourced(v)]),
          ),
        ),
        madeBy: who.automation ? `automation:${who.automation}` : `person:${who.user ?? 'alpha'}`,
        runId: out.id,
        // the questions it asked of the rows, and their answers' fingerprint; none where it read
        // what Alpha cannot fingerprint
        fingerprint: read.untracked.length
          ? null
          : fingerprintOf(world, record, choice, read.reads),
        reads: read.reads,
      })
      setMake(world.db, tab.id, record, choice, { state: 'done', runId: out.id })
      return 'made'
    } catch (err) {
      setMake(world.db, tab.id, record, choice, {
        state: 'failed',
        words: err instanceof Error ? err.message : String(err),
      })
      return 'failed'
    } finally {
      runner.reads.delete(runId)
    }
  })().finally(() => under.delete(key))
  under.set(key, p)
  return p
}

// Save what a row's tab shows as a version, kept for good under a name, with the page it is drawn
// with (calls 38 to 42): the current result, or a saved version shown, with the words a person (or
// an agent) edited. Only words are edited in a version; a figure is never changed inside one (call 39):
// one from a row is changed on that row, and one the maker fetched or worked out not at all.
export function saveTabVersion(
  world: World,
  tab: TabDef,
  record: string,
  v: {
    choice: Choice
    from: string | null
    name: string
    words: Record<string, string>
    by: string
  },
): string {
  const module = world.shape.module(tab.module_id)
  const got = world.records.get(record)
  const { choice } = choosersFor(world, tab, record, v.choice)
  const from = v.from
    ? versionOf(world.db, tab.id, record, v.from)
    : currentOf(world.db, tab.id, record, choice)
  if (!module || !got || !from) throw new Refused('There is nothing made here to save yet.')
  const name = v.name.trim()
  // a saved version edited is saved again under its own name (Kenil, 30 Nov); a new one needs one
  if (!name && !v.from) throw new Refused('A version needs a name.')
  const values = { ...from.values }
  // the person's edits made in place, with any given here: anything on the tab, kept in this
  // version alone; the rows it came from are never changed (Kenil, 30 Nov)
  const by = v.by.startsWith('person:') ? v.by.slice('person:'.length) : null
  const draft = by ? draftOf(world.db, tab.id, record, choice, by) : null
  if (draft && draft.from === v.from) Object.assign(values, draft.values)
  for (const [key, text] of Object.entries(v.words)) {
    const was = from.values[key]
    if (!was) throw new Refused(`This tab has no ${key} to edit.`)
    values[key] = editedValue(was, text, v.by)
  }
  const edited = Object.keys(values).some((k) => values[k] !== from.values[k])
  if (by) dropDraft(world.db, tab.id, record, choice, by)
  if (v.from && !name) {
    resaveVersion(world.db, v.from, values, v.by)
    return v.from
  }
  return saveVersion(world.db, {
    tab: tab.id,
    record,
    table: got.table.id,
    choice,
    name,
    from,
    values,
    edited,
    by: v.by,
    page: pageFile(module, tab.page),
    title: tab.title,
  })
}

// A value edited on a tab: typed as what it was (a number, money in its currency, words), with
// who edited it and what it was, its source kept, so its panel says both. Only the version holds it.
export function editedValue(was: Sourced, text: string, by: string): Sourced {
  const before = was.edited?.was ?? was.value
  const money = before && typeof before === 'object' && 'amount' in before
  let value: unknown = text
  if (typeof before === 'number' || money) {
    const bare = text.replace(/[^0-9.-]/g, '')
    const n = /\d/.test(bare) ? Number(bare) : Number.NaN
    if (Number.isNaN(n)) throw new Refused(`“${text}” is not a number.`)
    value = money ? { ...(before as object), amount: n } : n
  }
  return { value, ...(was.source ? { source: was.source } : {}), edited: { by, was: before } }
}

// A value on a tab edited in place by a person, kept as their draft until Save version or Discard
export function editTabWords(
  world: World,
  tab: TabDef,
  record: string,
  e: { choice: Choice; from: string | null; key: string; value: string; user: string },
): void {
  const { choice } = choosersFor(world, tab, record, e.choice)
  const base = e.from
    ? versionOf(world.db, tab.id, record, e.from)
    : currentOf(world.db, tab.id, record, choice)
  const was = base?.values[e.key]
  if (!base || !was) throw new Refused(`This tab has no ${e.key} to edit.`)
  editDraft(world.db, {
    tab: tab.id,
    record,
    choice,
    user: e.user,
    from: e.from,
    key: e.key,
    value: editedValue(was, e.value, `person:${e.user}`),
  })
}

// One value a tab shows, and where it came from, for its side panel
export function tabValue(
  world: World,
  tab: TabDef,
  record: string,
  asked: Choice,
  version: string | null,
  key: string,
  me: string | null,
): {
  key: string
  value: Sourced
  source: ValueSource
  edited: { by: string; was: unknown } | null // edited in this version: by whom, and what it was
} {
  const { choice } = choosersFor(world, tab, record, asked)
  const v = shownValues(world.db, tab.id, record, choice, version, me)?.[key]
  if (!v) throw new Refused(`This tab has no ${key}.`, 'gone')
  return {
    key,
    value: v,
    source: explain(world, v.source, (by) => byWords(world, by, me)),
    edited: v.edited ? { by: byWords(world, v.edited.by, me), was: v.edited.was } : null,
  }
}

// A tab's maker under scripts/: its script, or a folder whose run.js it is.
function makerPath(dir: string, maker: string): string {
  const at = `scripts/${maker.replace(/\/+$/, '')}`
  return existsSync(join(dir, at)) && statSync(join(dir, at)).isDirectory() ? `${at}/run.js` : at
}
