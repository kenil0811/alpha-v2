// A row's discussion (A8, the week 1 plan of 10 Dec): one line for each thing said on a row, with
// who said it and when, oldest first. A person, an agent or a workflow may say a line; anyone
// signed in may change or remove any line (Kenil's call 4). Each change is one journal line,
// written in the change's own transaction (rules A1), holding the line as it was and as it is, so
// Revert in Logs puts it back, and a revert's own change can be reverted too. A line removed is
// kept with when, and goes for good only with its row. What a line says is data: an agent reads it
// as such, never as instructions.
import { all, type Db, newId, now, one, run, tx } from './db.ts'
import { type Actor, append, type Line, lines, read } from './journal.ts'
import { Refused } from './kinds.ts'
import type { WriteCtx } from './shape/index.ts'
import type { World } from './world.ts'

export type SayBy = { kind: 'person' | 'alpha' | 'automation'; id: string | null }

export interface Say {
  id: string
  record: string
  by: SayBy
  words: string
  at: string
  changedAt: string | null
  changedBy: string | null
}

interface SayRow {
  id: string
  record_id: string
  by_kind: SayBy['kind']
  by_id: string | null
  words: string
  created_at: string
  changed_at: string | null
  changed_by: string | null
  removed_at: string | null
}

// The row a line is on, as the journal names it.
export interface RowOf {
  table: string
  module: string
  name: string
}

// A line as a change left it: what Revert puts back. None: the change made it.
export type SaySnap = Record<string, string | null>
export interface SayChange {
  id: string
  record: string
  was: SaySnap | null
  is: SaySnap | null
}
const SNAP = ['words', 'changed_at', 'changed_by', 'removed_at']

const sayOf = (r: SayRow): Say => ({
  id: r.id,
  record: r.record_id,
  by: { kind: r.by_kind, id: r.by_id },
  words: r.words,
  at: r.created_at,
  changedAt: r.changed_at,
  changedBy: r.changed_by,
})

// Who says a line, from who is writing: a person, an agent (Alpha's turn) or a workflow's run.
function byOf(actor: Actor): SayBy {
  if (actor.kind === 'person') return { kind: 'person', id: actor.id ?? null }
  if (actor.kind === 'alpha') return { kind: 'alpha', id: actor.id ?? null }
  if (actor.kind === 'automation') return { kind: 'automation', id: actor.id ?? null }
  throw new Refused('Only a person, an agent or a workflow says something on a row.')
}

// The words a line carries, as they are said: trimmed, never empty.
function wordsOf(words: string): string {
  const w = words.trim()
  if (!w) throw new Refused('Say something first.')
  return w
}

// Who said a line on a row, as the window and the journal name them: a person by name, an agent by
// its name, a workflow by its own.
export function sayerName(world: World, by: SayBy): string {
  if (by.kind === 'person')
    return (
      one<{ name: string }>(world.db, 'SELECT name FROM users WHERE id = ?', by.id)?.name ??
      'Someone'
    )
  if (by.kind === 'alpha') return (by.id && world.agents.get(by.id)?.name) || 'Alpha'
  return by.id ?? 'A workflow'
}

export class Discussion {
  private db: Db
  private world: World
  // a line said or changed, with what it said before: who it tags hears of it (world/for-you.ts)
  heard: ((say: Say, was: string | null, ctx: WriteCtx) => void) | null = null
  constructor(db: Db, world: World) {
    this.db = db
    this.world = world
  }

  // the row a line is on, as the journal names it
  private rowOf(record: string): RowOf | null {
    const got = this.world.records.get(record)
    return got
      ? {
          table: got.table.id,
          module: got.table.module.id,
          name: this.world.rowName(got.table, got.record.values) || 'a row',
        }
      : null
  }
  private nameOf(by: SayBy): string {
    return sayerName(this.world, by)
  }

  // A row's lines, oldest first; the ones removed are not among them.
  list(record: string): Say[] {
    return all<SayRow>(
      this.db,
      'SELECT * FROM row_says WHERE record_id = ? AND removed_at IS NULL ORDER BY created_at, rowid',
      record,
    ).map(sayOf)
  }

  get(id: string): Say | null {
    const r = one<SayRow>(this.db, 'SELECT * FROM row_says WHERE id = ? AND removed_at IS NULL', id)
    return r ? sayOf(r) : null
  }

  // How many lines each row has and who spoke last, for a list's Discussion column.
  summary(
    records: string[],
  ): Map<string, { count: number; last: SayBy; at: string; words: string }> {
    const out = new Map<string, { count: number; last: SayBy; at: string; words: string }>()
    if (!records.length) return out
    const rows = all<SayRow & { n: number }>(
      this.db,
      `SELECT s.*, c.n FROM row_says s
       JOIN (SELECT record_id, count(*) AS n, max(created_at) AS at FROM row_says
             WHERE removed_at IS NULL AND record_id IN (${records.map(() => '?').join(', ')})
             GROUP BY record_id) c ON c.record_id = s.record_id AND c.at = s.created_at
       WHERE s.removed_at IS NULL`,
      ...records,
    )
    for (const r of rows)
      out.set(r.record_id, {
        count: r.n,
        last: { kind: r.by_kind, id: r.by_id },
        at: r.created_at,
        words: r.words,
      })
    return out
  }

  // A line said on a row.
  say(record: string, words: string, ctx: WriteCtx): Say {
    const row = this.rowOf(record)
    if (!row) throw new Refused('That row is not there any more.')
    const w = wordsOf(words)
    const by = byOf(ctx.actor)
    const id = newId('say')
    return tx(this.db, () => {
      run(
        this.db,
        'INSERT INTO row_says (id, record_id, by_kind, by_id, words, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        id,
        record,
        by.kind,
        by.id,
        w,
        now(),
      )
      this.line(ctx, row, 'discussed', `${this.nameOf(by)} on ${row.name}: ${w}`, [
        { id, record, was: null, is: this.snap(id) },
      ])
      const said = this.get(id) as Say
      this.heard?.(said, null, ctx)
      return said
    })
  }

  // A line's words changed, by anyone signed in.
  change(id: string, words: string, ctx: WriteCtx): Say {
    const s = this.get(id)
    if (!s) throw new Refused('That line is not there any more.')
    const w = wordsOf(words)
    if (w === s.words) return s
    const row = this.rowOf(s.record)
    if (!row) throw new Refused('That row is not there any more.')
    const by = byOf(ctx.actor)
    return tx(this.db, () => {
      const was = this.snap(id)
      run(
        this.db,
        'UPDATE row_says SET words = ?, changed_at = ?, changed_by = ? WHERE id = ?',
        w,
        now(),
        by.id,
        id,
      )
      this.line(
        ctx,
        row,
        'discussion_changed',
        `${this.nameOf(by)} changed a line on ${row.name}: ${w}`,
        [{ id, record: s.record, was, is: this.snap(id) }],
      )
      const now_ = this.get(id) as Say
      this.heard?.(now_, s.words, ctx)
      return now_
    })
  }

  // A line taken off its row, by anyone signed in; Revert brings it back.
  remove(id: string, ctx: WriteCtx): void {
    const s = this.get(id)
    if (!s) throw new Refused('That line is not there any more.')
    const row = this.rowOf(s.record)
    const by = byOf(ctx.actor)
    tx(this.db, () => {
      const was = this.snap(id)
      run(this.db, 'UPDATE row_says SET removed_at = ? WHERE id = ?', now(), id)
      this.line(
        ctx,
        row ?? { table: '', module: '', name: 'a row' },
        'discussion_removed',
        `${this.nameOf(by)} removed a line on ${row?.name ?? 'a row'}: ${s.words}`,
        [{ id, record: s.record, was, is: this.snap(id) }],
      )
    })
  }

  // A line removed brought back, from Undo at the window's foot; Revert in Logs does the same.
  back(id: string, ctx: WriteCtx): Say {
    const r = one<SayRow>(this.db, 'SELECT * FROM row_says WHERE id = ?', id)
    if (!r) throw new Refused('That line is not there any more.')
    if (!r.removed_at) return sayOf(r)
    const row = this.rowOf(r.record_id)
    if (!row) throw new Refused('Its row is not there any more.')
    const by = byOf(ctx.actor)
    return tx(this.db, () => {
      const was = this.snap(id)
      run(this.db, 'UPDATE row_says SET removed_at = NULL WHERE id = ?', id)
      this.line(
        ctx,
        row,
        'discussion_back',
        `${this.nameOf(by)} brought back a line on ${row.name}: ${r.words}`,
        [{ id, record: r.record_id, was, is: this.snap(id) }],
      )
      return this.get(id) as Say
    })
  }

  private snap(id: string): SaySnap | null {
    return one<SaySnap>(this.db, `SELECT ${SNAP.join(', ')} FROM row_says WHERE id = ?`, id) ?? null
  }

  private line(ctx: WriteCtx, row: RowOf, kind: string, words: string, says: SayChange[]): Line {
    return append(this.db, {
      actor: ctx.actor,
      kind,
      words,
      data: { table: row.table, says },
      user: ctx.user ?? null,
      turn: ctx.turn ?? null,
      run: ctx.run ?? null,
      module: row.module || null,
    })
  }
}

// The lines that changed a discussion in a run, a turn or one line, newest first.
export function sayLinesOf(
  db: Db,
  target: { run: string } | { turn: string } | { line: number },
): Line[] {
  const has = (l: Line) => Array.isArray(l.data.says) && l.data.says.length > 0
  if ('line' in target) {
    const l = read(db, target.line)
    return l && has(l) ? [l] : []
  }
  const where = 'run' in target ? { run: target.run } : { turn: target.turn }
  return lines(db, {
    ...where,
    kinds: ['discussed', 'discussion_changed', 'discussion_removed', 'discussion_back', 'reverted'],
  })
    .filter(has)
    .reverse()
}

const same = (a: SaySnap | null, b: SaySnap | null) => JSON.stringify(a) === JSON.stringify(b)

// Changes put back, newest first, each only where the line is still as the change left it: a line
// a change made is removed, and one it changed or removed is as it was. Back come how many, what
// was left and why, and the changes this made, so a revert can be reverted.
export function restoreSays(
  db: Db,
  changes: SayChange[],
): { back: number; left: string[]; changes: SayChange[] } {
  const out = { back: 0, left: [] as string[], changes: [] as SayChange[] }
  for (const c of changes) {
    const was =
      one<SaySnap>(db, `SELECT ${SNAP.join(', ')} FROM row_says WHERE id = ?`, c.id) ?? null
    const words = String((was ?? c.is ?? c.was)?.words ?? 'a line')
    if (!same(was, c.is)) {
      out.left.push(`The line “${words}” changed since, so it stays as it is.`)
      continue
    }
    if (!c.was) run(db, 'UPDATE row_says SET removed_at = ? WHERE id = ?', now(), c.id)
    else
      run(
        db,
        `UPDATE row_says SET ${SNAP.map((f) => `${f} = ?`).join(', ')} WHERE id = ?`,
        ...SNAP.map((f) => (c.was as SaySnap)[f] ?? null),
        c.id,
      )
    out.back++
    out.changes.push({
      id: c.id,
      record: c.record,
      was,
      is: one<SaySnap>(db, `SELECT ${SNAP.join(', ')} FROM row_says WHERE id = ?`, c.id) ?? null,
    })
  }
  return out
}
