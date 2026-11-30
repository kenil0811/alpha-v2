// A tab's kept results and where each make stands (tabs on every row, step 2). Only this folder
// writes them. A result is kept for one row, one tab and one choice (a month): the current one and
// the one before it, so a refresh can be put back; saved versions come in step 3. Where a make
// stands survives a restart, so "Could not make this at 16:05" is still there after one.
import { all, type Db, newId, now, run, tx } from '../db.ts'

export type Choice = Record<string, string>
// a choice as one key: its picks sorted, so { month } is always written the same way
export const choiceKey = (c: Choice): string =>
  JSON.stringify(Object.fromEntries(Object.entries(c).sort(([a], [b]) => a.localeCompare(b))))

// A value the page draws, with where it came from: one row's field, the model's words, or none
export interface Sourced {
  value: unknown
  source?:
    | { table: string; row: string; field: string }
    | { written: true } // words the model wrote, from what the maker gave it
    | undefined
}

export interface Made {
  values: Record<string, Sourced>
  madeAt: string
  madeBy: string // person:<id> or automation:<name>
  runId: string | null
}

export interface MakeState {
  state: 'making' | 'failed' | 'cannot' | 'done'
  words: string | null // failed: why; cannot: why it does not apply to this row
  step: string | null // the one step that would make it (connect, sign_in, run)
  startedAt: string
  finishedAt: string | null
}

interface ResultRow {
  data: string
  made_at: string
  made_by: string
  run_id: string | null
}

export function currentOf(db: Db, tab: string, record: string, choice: Choice): Made | null {
  const r = all<ResultRow>(
    db,
    "SELECT data, made_at, made_by, run_id FROM tab_results WHERE tab_id = ? AND record_id = ? AND choice = ? AND kind = 'current'",
    tab,
    record,
    choiceKey(choice),
  )[0]
  if (!r) return null
  const data = JSON.parse(r.data) as { values?: Record<string, Sourced> }
  return { values: data.values ?? {}, madeAt: r.made_at, madeBy: r.made_by, runId: r.run_id }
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
      `INSERT INTO tab_results (id, tab_id, record_id, table_id, choice, kind, data, format, made_by, made_at, run_id)
       VALUES (?, ?, ?, ?, ?, 'current', ?, 1, ?, ?, ?)`,
      newId('tr'),
      m.tab,
      m.record,
      m.table,
      key,
      JSON.stringify({ values: m.values }),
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
export function resultsOfRow(db: Db, record: string): unknown[] {
  return all(db, 'SELECT * FROM tab_results WHERE record_id = ?', record)
}
export function forgetRowTabs(db: Db, record: string): void {
  run(db, 'DELETE FROM tab_results WHERE record_id = ?', record)
  run(db, 'DELETE FROM tab_makes WHERE record_id = ?', record)
}
export function bringBackRowTabs(db: Db, rows: Record<string, unknown>[]): void {
  for (const r of rows) {
    const cols = Object.keys(r)
    run(
      db,
      `INSERT OR IGNORE INTO tab_results (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
      ...(cols.map((c) => r[c]) as never[]),
    )
  }
}

// A tab gone (its module's update dropped it, its module or table removed): what it kept goes too.
export function forgetTabResults(db: Db, tab: string): void {
  run(db, 'DELETE FROM tab_results WHERE tab_id = ?', tab)
  run(db, 'DELETE FROM tab_makes WHERE tab_id = ?', tab)
}
