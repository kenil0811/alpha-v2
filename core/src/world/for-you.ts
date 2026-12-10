// What reaches a member (A8, calls 14 of 10 Dec): a line under For you on their Home when someone
// else tags them (in a row's discussion or its notes), makes a row theirs (a person field naming
// them), or gives them a task. Each line keeps who and what, and is seen once they open it. A tag
// is read from the words themselves, so it reaches whoever wrote it: a person, an agent, a
// workflow. Nobody is told of their own doing.
import { all, type Db, newId, now, one, run } from './db.ts'
import type { Actor } from './journal.ts'
import { memberOfPerson } from './members.ts'
import type { Table, WriteCtx } from './shape/index.ts'
import type { Task } from './tasks/index.ts'
import type { World } from './world.ts'

export type ForYouKind = 'tagged' | 'owner' | 'task'

export interface ForYouLine {
  id: string
  kind: ForYouKind
  record: string | null
  say: string | null
  task: string | null
  by: { kind: string; id: string | null }
  words: string // what was said, the field that names them, or the task's title
  at: string
  seen: string | null
}

interface Row {
  id: string
  user_id: string
  kind: ForYouKind
  record_id: string | null
  say_id: string | null
  task_id: string | null
  by_kind: string
  by_id: string | null
  words: string
  at: string
  seen_at: string | null
}

const lineOf = (r: Row): ForYouLine => ({
  id: r.id,
  kind: r.kind,
  record: r.record_id,
  say: r.say_id,
  task: r.task_id,
  by: { kind: r.by_kind, id: r.by_id },
  words: r.words,
  at: r.at,
  seen: r.seen_at,
})

// The people tagged in words: each [@Name](person:p_…) once.
export const tagsIn = (words: unknown): string[] =>
  typeof words === 'string'
    ? [...new Set([...words.matchAll(/\]\(person:([\w-]+)\)/g)].map((m) => m[1] as string))]
    : []

// Words as a line shows them: a tag's name without its link, one line, cut short.
export const plainWords = (words: string): string =>
  words
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200)

// The member a doing came from, so they are never told of it.
const selfOf = (a: Actor) => (a.kind === 'person' ? (a.id ?? null) : null)

export class ForYou {
  private db: Db
  private world: World
  heard: ((user: string, line: ForYouLine) => void) | null = null // a notice, where the app gives one
  constructor(db: Db, world: World) {
    this.db = db
    this.world = world
  }

  // Hears every write to rows (before People, so the write's own line is the last one), every
  // line said on a row, and every task given.
  wire(): void {
    const w = this.world
    const people = w.people
    w.records.watch = {
      rows: (t, ids, ctx) => {
        this.rows(t, ids, ctx)
        people.rows(t, ids, ctx)
      },
      gone: (ids) => people.gone(ids),
    }
    w.discussion.heard = (say, was, ctx) => this.said(say, was, ctx)
    w.tasks.given = (t, was, ctx) => this.task(t, was, ctx)
  }

  list(user: string, limit = 50): ForYouLine[] {
    return all<Row>(
      this.db,
      'SELECT * FROM for_you WHERE user_id = ? ORDER BY seen_at IS NOT NULL, at DESC LIMIT ?',
      user,
      limit,
    ).map(lineOf)
  }

  waiting(user: string): number {
    return (
      one<{ n: number }>(
        this.db,
        'SELECT count(*) AS n FROM for_you WHERE user_id = ? AND seen_at IS NULL',
        user,
      )?.n ?? 0
    )
  }

  // Seen: one line, or every line of a row or a task once it is opened, or all of them. Gives how
  // many lines it marked.
  seen(user: string, which: { id?: string; record?: string; task?: string } = {}): number {
    const [col, val] = which.id
      ? ['id', which.id]
      : which.record
        ? ['record_id', which.record]
        : which.task
          ? ['task_id', which.task]
          : [null, null]
    const r = run(
      this.db,
      `UPDATE for_you SET seen_at = ? WHERE user_id = ? AND seen_at IS NULL${col ? ` AND ${col} = ?` : ''}`,
      now(),
      user,
      ...(val ? [val] : []),
    )
    return Number(r.changes)
  }

  private add(
    user: string,
    kind: ForYouKind,
    by: Actor,
    words: string,
    on: { record?: string | null; say?: string | null; task?: string | null },
  ): void {
    if (selfOf(by) === user) return
    const id = newId('fy')
    run(
      this.db,
      `INSERT INTO for_you (id, user_id, kind, record_id, say_id, task_id, by_kind, by_id, words, at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      user,
      kind,
      on.record ?? null,
      on.say ?? null,
      on.task ?? null,
      by.kind,
      by.id ?? null,
      plainWords(words),
      now(),
    )
    const line = one<Row>(this.db, 'SELECT * FROM for_you WHERE id = ?', id)
    if (line) this.heard?.(user, lineOf(line))
  }

  // A line said on a row, or changed: the members it newly tags.
  said(say: { id: string; record: string; words: string }, was: string | null, ctx: WriteCtx) {
    const before = new Set(tagsIn(was))
    for (const p of tagsIn(say.words)) {
      if (before.has(p)) continue
      const user = memberOfPerson(this.world, p)
      if (user) this.add(user, 'tagged', ctx.actor, say.words, { record: say.record, say: say.id })
    }
  }

  // Rows written by any door: a tag newly in a notes field, a person field newly naming a member.
  // What the row held before is the version this very write kept; a row added held nothing.
  rows(table: Table, ids: string[], ctx: WriteCtx): void {
    const notes = table.fields.filter((f) => f.kind === 'notes')
    const persons = table.fields.filter((f) => f.kind === 'person' && !f.per)
    if (!notes.length && !persons.length) return
    // values by field id, as the row and its versions keep them
    // the line this write just wrote: the rows it added, and the versions it kept of the rest
    const line = one<{ id: number; kind: string; data: string }>(
      this.db,
      'SELECT id, kind, data FROM journal ORDER BY id DESC LIMIT 1',
    )
    if (!line) return
    const data = JSON.parse(line.data) as { records?: string[]; ids?: { added?: string[] } }
    const added = new Set(line.kind === 'wrote' ? (data.records ?? []) : (data.ids?.added ?? []))
    for (const id of ids) {
      const now_ = this.world.records.rawValues(id)?.vals
      if (!now_) continue
      const kept = one<{ vals: string }>(
        this.db,
        'SELECT vals FROM versions WHERE record_id = ? AND line_id = ?',
        id,
        line.id,
      )
      // a row this write did not add or change is left alone
      if (!kept && !added.has(id)) continue
      const was: Record<string, unknown> = kept
        ? (JSON.parse(kept.vals) as Record<string, unknown>)
        : {}
      for (const f of notes) {
        const before = new Set(tagsIn(was[f.id]))
        for (const p of tagsIn(now_[f.id])) {
          if (before.has(p)) continue
          const user = memberOfPerson(this.world, p)
          if (user) this.add(user, 'tagged', ctx.actor, String(now_[f.id] ?? ''), { record: id })
        }
      }
      for (const f of persons) {
        const p = now_[f.id]
        if (typeof p !== 'string' || !p || p === was[f.id]) continue
        const user = memberOfPerson(this.world, p)
        if (user) this.add(user, 'owner', ctx.actor, f.name, { record: id })
      }
    }
  }

  // A task given to a member, new or handed on to them.
  task(t: Task, was: Task['owner'] | null, ctx: WriteCtx): void {
    if (t.owner.kind !== 'person' || !t.owner.id) return
    if (was?.kind === 'person' && was.id === t.owner.id) return
    if (!this.world.user(t.owner.id)) return
    this.add(t.owner.id, 'task', ctx.actor, t.title, { task: t.id, record: t.place.row })
  }
}
