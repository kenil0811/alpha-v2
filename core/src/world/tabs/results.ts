// A tab's kept results and where each make stands (tabs on every row, steps 2 and 3). Only this
// folder writes them. A result is kept for one row, one tab and one choice (a month): the current
// one, the one before it, and every saved version, named and kept for good with the page it was
// drawn with. Where a make stands survives a restart, so "Could not make this at 16:05" is still
// there after one.
import { createHash } from 'node:crypto'
import { all, type Db, newId, now, run, tx } from '../db.ts'
import type { Read } from './reads.ts'
import type { Source } from './sources.ts'

export type Choice = Record<string, string>
// a choice as one key: its picks sorted, so { month } is always written the same way
export const choiceKey = (c: Choice): string =>
  JSON.stringify(Object.fromEntries(Object.entries(c).sort(([a], [b]) => a.localeCompare(b))))

// A value the page draws, with where it came from (sources.ts): one row's field, many rows worked
// out by Alpha, words written (by the model, or edited by a person), read from a connection, or none
export interface Sourced {
  value: unknown
  source?: Source | undefined
  // changed by hand in a saved version (or a draft): by whom, and what it was; the rows it came
  // from are never changed by it
  edited?: { by: string; was: unknown } | undefined
}

export interface Made {
  id: string
  values: Record<string, Sourced>
  madeAt: string
  madeBy: string // person:<id>, automation:<name> or agent:<id>
  runId: string | null
  fingerprint: string | null // none: its maker read what Alpha cannot fingerprint
  reads: Read[]
}

// A saved version, as a tab's Versions list shows it
export interface Version {
  id: string
  name: string
  origin: 'made' | 'edited'
  madeAt: string // when what it holds was made, or edited
  madeBy: string
  by: string // madeBy in words, for the person reading: you, their name, an automation's
  savedAt: string
}

export interface MakeState {
  state: 'making' | 'failed' | 'cannot' | 'done'
  words: string | null // failed: why; cannot: why it does not apply to this row
  step: string | null // the one step that would make it (connect, sign_in, run)
  startedAt: string
  finishedAt: string | null
}

interface ResultRow {
  id: string
  data: string
  made_at: string
  made_by: string
  run_id: string | null
  fingerprint: string | null
}

const madeOf = (r: ResultRow): Made => {
  const data = JSON.parse(r.data) as { values?: Record<string, Sourced>; reads?: Read[] }
  return {
    id: r.id,
    values: data.values ?? {},
    madeAt: r.made_at,
    madeBy: r.made_by,
    runId: r.run_id,
    fingerprint: r.fingerprint,
    reads: data.reads ?? [],
  }
}

export function currentOf(db: Db, tab: string, record: string, choice: Choice): Made | null {
  const r = all<ResultRow>(
    db,
    "SELECT id, data, made_at, made_by, run_id, fingerprint FROM tab_results WHERE tab_id = ? AND record_id = ? AND choice = ? AND kind = 'current'",
    tab,
    record,
    choiceKey(choice),
  )[0]
  return r ? madeOf(r) : null
}

// One saved version of a row's tab, by its id: what it holds, as any result
export function versionOf(db: Db, tab: string, record: string, id: string): Made | null {
  const r = all<ResultRow>(
    db,
    "SELECT id, data, made_at, made_by, run_id, fingerprint FROM tab_results WHERE id = ? AND tab_id = ? AND record_id = ? AND kind = 'saved'",
    id,
    tab,
    record,
  )[0]
  return r ? madeOf(r) : null
}

// A row's saved versions of a tab for one choice, the newest first
export function versionsOf(db: Db, tab: string, record: string, choice: Choice): Version[] {
  return all<{
    id: string
    name: string | null
    origin: 'made' | 'edited'
    made_at: string
    made_by: string
    data: string
  }>(
    db,
    "SELECT id, name, origin, made_at, made_by, data FROM tab_results WHERE tab_id = ? AND record_id = ? AND choice = ? AND kind = 'saved' ORDER BY rowid DESC",
    tab,
    record,
    choiceKey(choice),
  ).map((r) => ({
    id: r.id,
    name: r.name ?? 'A saved version',
    origin: r.origin,
    madeAt: r.made_at,
    madeBy: r.made_by,
    by: r.made_by,
    savedAt: (JSON.parse(r.data) as { savedAt?: string }).savedAt ?? r.made_at,
  }))
}

// A version kept for good under a name: what it holds (the current result, or that result with the
// words a person or an agent edited), and a copy of the page it is drawn with. A saved version never
// changes after; what it was edited from is kept with it.
export function saveVersion(
  db: Db,
  v: {
    tab: string
    record: string
    table: string
    choice: Choice
    name: string
    from: Made
    values: Record<string, Sourced> // the values it keeps: the result's, or with words edited
    edited: boolean
    by: string // person:<id> or agent:<id>
    page: string // the page's html as it draws now
    title?: string // the tab's title, kept so the version reads after a kit drops its tab
  },
): string {
  const id = newId('tr')
  const hash = createHash('sha256').update(v.page).digest('hex').slice(0, 32)
  const at = now()
  tx(db, () => {
    run(
      db,
      'INSERT OR IGNORE INTO tab_drawings (hash, tab_id, html, kept_at) VALUES (?, ?, ?, ?)',
      hash,
      v.tab,
      v.page,
      at,
    )
    run(
      db,
      `INSERT INTO tab_results (id, tab_id, record_id, table_id, choice, kind, name, data, format,
         fingerprint, made_by, made_at, run_id, origin, based_on, drawing)
       VALUES (?, ?, ?, ?, ?, 'saved', ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      v.tab,
      v.record,
      v.table,
      choiceKey(v.choice),
      v.name,
      JSON.stringify({
        values: v.values,
        reads: v.from.reads,
        savedAt: at,
        savedBy: v.by,
        ...(v.title ? { title: v.title } : {}),
      }),
      v.from.fingerprint,
      v.edited ? v.by : v.from.madeBy,
      v.edited ? at : v.from.madeAt,
      v.from.runId,
      v.edited ? 'edited' : 'made',
      v.from.id,
      hash,
    )
  })
  return id
}

// The page a saved version was drawn with
export function drawingOf(db: Db, id: string): string | null {
  return (
    all<{ html: string }>(
      db,
      'SELECT d.html FROM tab_results r JOIN tab_drawings d ON d.hash = r.drawing WHERE r.id = ?',
      id,
    )[0]?.html ?? null
  )
}

// A new result made: it becomes the current one, the current one becomes the one before it.
export function keepMade(
  db: Db,
  m: {
    tab: string
    record: string
    table: string
    choice: Choice
    values: Record<string, Sourced>
    madeBy: string
    runId: string | null
    fingerprint: string | null
    reads: Read[]
  },
): void {
  const key = choiceKey(m.choice)
  tx(db, () => {
    run(
      db,
      "DELETE FROM tab_results WHERE tab_id = ? AND record_id = ? AND choice = ? AND kind = 'previous'",
      m.tab,
      m.record,
      key,
    )
    run(
      db,
      "UPDATE tab_results SET kind = 'previous' WHERE tab_id = ? AND record_id = ? AND choice = ? AND kind = 'current'",
      m.tab,
      m.record,
      key,
    )
    run(
      db,
      `INSERT INTO tab_results (id, tab_id, record_id, table_id, choice, kind, data, format, fingerprint, made_by, made_at, run_id)
       VALUES (?, ?, ?, ?, ?, 'current', ?, 1, ?, ?, ?, ?)`,
      newId('tr'),
      m.tab,
      m.record,
      m.table,
      key,
      JSON.stringify({ values: m.values, reads: m.reads }),
      m.fingerprint,
      m.madeBy,
      now(),
      m.runId,
    )
  })
}

export function makeOf(db: Db, tab: string, record: string, choice: Choice): MakeState | null {
  const r = all<{
    state: MakeState['state']
    words: string | null
    step: string | null
    started_at: string
    finished_at: string | null
  }>(
    db,
    'SELECT state, words, step, started_at, finished_at FROM tab_makes WHERE tab_id = ? AND record_id = ? AND choice = ?',
    tab,
    record,
    choiceKey(choice),
  )[0]
  return r
    ? {
        state: r.state,
        words: r.words,
        step: r.step,
        startedAt: r.started_at,
        finishedAt: r.finished_at,
      }
    : null
}

export function setMake(
  db: Db,
  tab: string,
  record: string,
  choice: Choice,
  s: {
    state: MakeState['state']
    words?: string | null
    step?: string | null
    runId?: string | null
  },
): void {
  const done = s.state !== 'making'
  run(
    db,
    `INSERT INTO tab_makes (tab_id, record_id, choice, state, words, step, run_id, started_at, finished_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (tab_id, record_id, choice) DO UPDATE SET state = excluded.state,
       words = excluded.words, step = excluded.step, run_id = coalesce(excluded.run_id, run_id),
       started_at = CASE WHEN excluded.state = 'making' THEN excluded.started_at ELSE started_at END,
       finished_at = excluded.finished_at`,
    tab,
    record,
    choiceKey(choice),
    s.state,
    s.words ?? null,
    s.step ?? null,
    s.runId ?? null,
    now(),
    done ? now() : null,
  )
}

// A make that was under way when the core stopped did not finish: said so, never left making.
export function endStaleMakes(db: Db): void {
  run(
    db,
    "UPDATE tab_makes SET state = 'failed', words = 'Alpha stopped while this was being made.', finished_at = ? WHERE state = 'making'",
    now(),
  )
}

// Everything kept for a row's tabs: for the trash, which keeps it with the row and brings it back.
// A saved version carries the page it was drawn with, so it comes back drawn as it was.
export function resultsOfRow(db: Db, record: string): unknown[] {
  return all(
    db,
    `SELECT r.*, d.html AS drawing_html FROM tab_results r
     LEFT JOIN tab_drawings d ON d.hash = r.drawing WHERE r.record_id = ?`,
    record,
  )
}
export function forgetRowTabs(db: Db, record: string): void {
  run(db, 'DELETE FROM tab_results WHERE record_id = ?', record)
  run(db, 'DELETE FROM tab_makes WHERE record_id = ?', record)
  run(db, 'DELETE FROM tab_drafts WHERE record_id = ?', record)
  forgetUnusedDrawings(db) // the trash keeps a copy of each
}
export function bringBackRowTabs(db: Db, kept: Record<string, unknown>[]): void {
  for (const { drawing_html: html, ...r } of kept) {
    if (typeof html === 'string' && typeof r.drawing === 'string')
      run(
        db,
        'INSERT OR IGNORE INTO tab_drawings (hash, tab_id, html, kept_at) VALUES (?, ?, ?, ?)',
        r.drawing,
        String(r.tab_id),
        html,
        now(),
      )
    const cols = Object.keys(r)
    run(
      db,
      `INSERT OR IGNORE INTO tab_results (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
      ...(cols.map((c) => r[c]) as never[]),
    )
  }
}

// A tab gone: what it kept goes too. A tab its kit's update dropped keeps its saved versions with
// their rows, read-only, until the row itself goes (call 31); its module or table removed takes
// them all. A drawing no saved version uses any more goes with them.
export function forgetTabResults(db: Db, tab: string, keepSaved = false): void {
  run(db, `DELETE FROM tab_results WHERE tab_id = ?${keepSaved ? " AND kind != 'saved'" : ''}`, tab)
  run(db, 'DELETE FROM tab_makes WHERE tab_id = ?', tab)
  run(db, 'DELETE FROM tab_drafts WHERE tab_id = ?', tab)
  forgetUnusedDrawings(db)
}

function forgetUnusedDrawings(db: Db): void {
  run(
    db,
    'DELETE FROM tab_drawings WHERE hash NOT IN (SELECT drawing FROM tab_results WHERE drawing IS NOT NULL)',
  )
}

// A person's edits to a tab's words, before Save version: the values edited, by key, on the result
// they started from (a saved version, or none for the current one)
export interface Draft {
  from: string | null
  values: Record<string, Sourced>
  at: string
}

export function draftOf(
  db: Db,
  tab: string,
  record: string,
  choice: Choice,
  user: string,
): Draft | null {
  const r = all<{ based_on: string | null; data: string; at: string }>(
    db,
    'SELECT based_on, data, at FROM tab_drafts WHERE tab_id = ? AND record_id = ? AND choice = ? AND user_id = ?',
    tab,
    record,
    choiceKey(choice),
    user,
  )[0]
  return r
    ? { from: r.based_on, values: JSON.parse(r.data) as Record<string, Sourced>, at: r.at }
    : null
}

// One value edited into the person's draft; a draft on another result is started again on this one
export function editDraft(
  db: Db,
  d: {
    tab: string
    record: string
    choice: Choice
    user: string
    from: string | null
    key: string
    value: Sourced
  },
): void {
  const was = draftOf(db, d.tab, d.record, d.choice, d.user)
  const values =
    was && was.from === d.from ? { ...was.values, [d.key]: d.value } : { [d.key]: d.value }
  run(
    db,
    `INSERT INTO tab_drafts (tab_id, record_id, choice, user_id, based_on, data, at) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (tab_id, record_id, choice, user_id) DO UPDATE SET based_on = excluded.based_on, data = excluded.data, at = excluded.at`,
    d.tab,
    d.record,
    choiceKey(d.choice),
    d.user,
    d.from,
    JSON.stringify(values),
    now(),
  )
}

export function dropDraft(db: Db, tab: string, record: string, choice: Choice, user: string): void {
  run(
    db,
    'DELETE FROM tab_drafts WHERE tab_id = ? AND record_id = ? AND choice = ? AND user_id = ?',
    tab,
    record,
    choiceKey(choice),
    user,
  )
}

// The values a tab shows a person: the result shown, with their draft's edits, each with its key
export function shownValues(
  db: Db,
  tab: string,
  record: string,
  choice: Choice,
  version: string | null,
  me: string | null,
): (Record<string, Sourced & { key: string }> & { asOf?: string }) | null {
  const made = version ? versionOf(db, tab, record, version) : currentOf(db, tab, record, choice)
  if (!made) return null
  const d = me ? draftOf(db, tab, record, choice, me) : null
  const values = { ...made.values, ...(d && d.from === version ? d.values : {}) }
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, { ...v, key: k }]))
}

// A saved version deleted, by its id on its row's tab: gone for good, with its page's copy when no
// other version uses it. Returns its name, for the journal's line; none when it was not there.
export function deleteVersion(db: Db, tab: string, record: string, id: string): string | null {
  const r = all<{ name: string | null }>(
    db,
    "SELECT name FROM tab_results WHERE id = ? AND tab_id = ? AND record_id = ? AND kind = 'saved'",
    id,
    tab,
    record,
  )[0]
  if (!r) return null
  run(db, 'DELETE FROM tab_results WHERE id = ?', id)
  run(db, 'DELETE FROM tab_drafts WHERE based_on = ?', id)
  forgetUnusedDrawings(db)
  return r.name ?? 'A saved version'
}

// A saved version edited and saved again under its own name: what it holds now, who edited it and
// when; its name, its page and when it was first saved stay (Kenil, 30 Nov)
export function resaveVersion(
  db: Db,
  id: string,
  values: Record<string, Sourced>,
  by: string,
): void {
  const r = all<{ data: string }>(
    db,
    "SELECT data FROM tab_results WHERE id = ? AND kind = 'saved'",
    id,
  )[0]
  if (!r) return
  const data = JSON.parse(r.data) as Record<string, unknown>
  run(
    db,
    "UPDATE tab_results SET data = ?, made_by = ?, made_at = ?, origin = 'edited' WHERE id = ?",
    JSON.stringify({ ...data, values }),
    by,
    now(),
    id,
  )
}

// A row's saved versions of tabs no longer there (a kit's update dropped them, call 31): kept with
// the row, read-only, until the row itself goes; each with its tab's title as it was saved
export function keptVersionsOf(
  db: Db,
  record: string,
): { id: string; name: string; tab: string; madeAt: string; values: Record<string, Sourced> }[] {
  return all<{ id: string; name: string | null; data: string; made_at: string }>(
    db,
    `SELECT id, name, data, made_at FROM tab_results
     WHERE record_id = ? AND kind = 'saved' AND tab_id NOT IN (SELECT id FROM tabs) ORDER BY rowid DESC`,
    record,
  ).map((r) => {
    const data = JSON.parse(r.data) as { values?: Record<string, Sourced>; title?: string }
    return {
      id: r.id,
      name: r.name ?? 'A saved version',
      tab: data.title ?? 'A tab since removed',
      madeAt: r.made_at,
      values: data.values ?? {},
    }
  })
}
