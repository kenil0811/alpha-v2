// What Alpha remembers (memory step 1, 1 Dec): short facts, each the firm's or one person's and read
// by every agent, saying which agent learned it, or that a person wrote it. One may be read by a
// single agent alone, a fact about its own work. A few essential ones are always loaded; the rest
// are found by search. What a person wrote or edited is theirs, and an agent cannot change it.
// Step 2: a fact that changes replaces the old one, which is kept and read by nothing; one that
// ends has its last day (until), after which it has ended, kept and read by nothing. Step 4: one
// may be about a row, and lives and dies with it: hidden while it is in the trash, back with it,
// moved when it is folded into another, deleted when it goes for good. Step 5: every change is kept
// on its line as the memory was and is (MemoryChange), so Revert in Logs puts it back.
import { all, type Db, newId, now, one, run, tx } from '../db.ts'
import { append } from '../journal.ts'
import { Refused } from '../kinds.ts'
import { ftsQuery } from '../search.ts'
import { type MemoryChange, same, snapOf } from './memory-history.ts'

export interface Memory {
  id: string
  user: string | null // whose: one person's; none, the firm's
  text: string
  essential: boolean
  origin: 'agent' | 'person'
  learnedBy: string | null // the agent that saved it; none when a person wrote it
  onlyAgent: string | null // read by this agent alone
  saidBy: string | null
  row: string | null // the row it is about
  until: string | null // its last day, when it ends (2026-12-13)
  replacedBy: string | null // the newer memory that took its place
  replacedAt: string | null
  createdAt: string
  updatedAt: string
}

interface MemoryRow {
  id: string
  user_id: string | null
  text: string
  essential: number
  origin: 'agent' | 'person'
  learned_by: string | null
  only_agent: string | null
  said_by: string | null
  row_id: string | null
  until: string | null
  replaced_by: string | null
  replaced_at: string | null
  created_at: string
  updated_at: string
}

const toMemory = (r: MemoryRow): Memory => ({
  id: r.id,
  user: r.user_id,
  text: r.text,
  essential: !!r.essential,
  origin: r.origin,
  learnedBy: r.learned_by,
  onlyAgent: r.only_agent,
  saidBy: r.said_by,
  row: r.row_id,
  until: r.until,
  replacedBy: r.replaced_by,
  replacedAt: r.replaced_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
})

const normal = (t: string) => t.trim().toLowerCase().replace(/\s+/g, ' ')

// Who is reading: an agent, for one person (the firm's and theirs) or for the firm alone (a module's
// automation, whose work a whole team may read: never one person's own).
export interface Reader {
  agent: string
  user: string | null
}

export interface NewMemory {
  user: string | null
  text: string
  essential: boolean
  origin: 'agent' | 'person'
  learnedBy: string | null
  onlyAgent?: string | null
  saidBy: string | null
  turn: string | null
  until?: string | null // its last day; none, it holds until it changes
  row?: string | null // the row it is about
  replaces?: string | null // the memory it takes the place of, of the same whose
}

// kept as one of its words: not deleted, not replaced (one per words, the index's own condition)
const HELD = 'removed_at IS NULL AND replaced_by IS NULL'
// what is read at all: held, and not ended before today (today is its first argument)
// and not on a row in the trash (a row taken out leaves records at once, records/trash.ts)
const LIVE = `${HELD} AND (until IS NULL OR until >= ?)
  AND (row_id IS NULL OR row_id IN (SELECT id FROM records))`
// what this reader may read: the firm's, this person's, and its own only-this-agent ones
const READS = `(user_id IS NULL OR user_id = ?) AND (only_agent IS NULL OR only_agent = ?)`
const readArgs = (r: Reader) => [r.user ?? '', r.agent]
// the same firm or person, and the same agent's own
const SCOPE = `COALESCE(user_id, '') = ? AND COALESCE(only_agent, '') = ?`

// A person's change to a memory: a line every agent that may read it hears on its next turn
// (engine/context.ts), one of the firm's by every agent, one of theirs in their own work alone.
export const MEMORY_CHANGED = 'memory_changed'

// Whose a memory is, in words: "the firm's", "this person's", with "read by one agent alone".
export const whoseWords = (m: { user: string | null; onlyAgent: string | null }) =>
  `${m.user ? 'one person’s own' : 'the firm’s'}${m.onlyAgent ? ', read by one agent alone' : ''}`

export class Memories {
  private db: Db
  private most: () => number
  // what the last save, edit, delete or Undo changed, for the line that says it (memory step 5)
  changed: MemoryChange[] = []
  readonly today: () => string // the person's day, 2026-12-01: what has ended by it has

  constructor(db: Db, most: () => number, today: () => string) {
    this.db = db
    this.most = most
    this.today = today
  }

  check(text: string): string {
    const t = text.trim()
    if (!t) throw new Refused('A memory needs its words.')
    if (t.length > this.most())
      throw new Refused(
        `A memory is one short fact (${t.length} characters; ${this.most()} at most). Save the fact, and put how to do something in a skill.`,
      )
    return t
  }

  // A person's change, told to the agents (MEMORY_CHANGED), with what it changed for Revert.
  told(user: string, m: Memory, words: string, changes = this.changed): void {
    tx(this.db, () =>
      append(this.db, {
        actor: { kind: 'person', id: user },
        kind: MEMORY_CHANGED,
        words,
        data: { memory: m.id, firm: m.user === null, memories: changes },
        user,
      }),
    )
  }

  // A change made by fn to these memories, kept in changed.
  private tracked<T>(ids: string[], fn: () => T, after: () => string[] = () => ids): T {
    const was = new Map(ids.map((id) => [id, snapOf(this.db, id)]))
    const out = fn()
    this.changed = after()
      .map((id) => ({ id, was: was.get(id) ?? null, is: snapOf(this.db, id) }))
      .filter((c) => !same(c.was, c.is))
    return out
  }

  // A last day: a real day, not one already past.
  untilOf(day: string | null | undefined): string | null {
    if (!day) return null
    const d = day.trim()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(`${d}T00:00:00Z`)))
      throw new Refused(`until is a day written 2026-12-13, not ${d}.`)
    if (d < this.today())
      throw new Refused(`${d} has passed: pick today (${this.today()}) or a later day.`)
    return d
  }

  // The memory a save takes the place of: held, and of the same whose as the new one.
  replaceable(id: string, scope: { user: string | null; onlyAgent: string | null }): Memory {
    const was = this.get(id)
    if (!was || this.removed(id)) throw new Refused('That memory is not there.', 'gone')
    if (was.replacedBy) {
      const by = this.get(was.replacedBy)
      throw new Refused(`That memory was replaced already${by ? `, by ${by.id}: ${by.text}` : ''}.`)
    }
    if (was.user !== scope.user || was.onlyAgent !== scope.onlyAgent)
      throw new Refused(
        `That memory is ${whoseWords(was)}, so the one in its place is too: save it with for: ${was.user ? 'me' : 'firm'}${was.onlyAgent ? ' and only_this_agent' : ''}.`,
      )
    return was
  }

  // The same words again, for the same firm or person and the same agent's own, change only
  // whether it is essential and its last day: whoever learned them first stays the one who did.
  // With replaces, the old one is kept, marked replaced by this one, and read by nothing again.
  save(m: NewMemory): Memory {
    const text = this.check(m.text)
    const until = this.untilOf(m.until)
    const key = normal(text)
    const only = m.onlyAgent ?? null
    const old = m.replaces ? this.replaceable(m.replaces, { user: m.user, onlyAgent: only }) : null
    const twin = one<MemoryRow>(
      this.db,
      `SELECT * FROM agent_memories WHERE ${SCOPE} AND normalized = ? AND ${HELD}`,
      m.user ?? '',
      only ?? '',
      key,
    )
    const id = twin?.id ?? newId('mem')
    const ids = [id, ...(old && old.id !== id ? [old.id] : [])]
    return this.tracked(ids, () => this.write(m, { text, key, until, only, twin, id, old }))
  }

  private write(
    m: NewMemory,
    w: {
      text: string
      key: string
      until: string | null
      only: string | null
      twin: MemoryRow | undefined
      id: string
      old: Memory | null
    },
  ): Memory {
    const { text, key, until, only, twin, id, old } = w
    return tx(this.db, () => {
      if (twin) {
        // a last day said moves it; one not said keeps it, unless it had ended: then it holds again
        const ended = !!twin.until && twin.until < this.today()
        run(
          this.db,
          'UPDATE agent_memories SET essential = ?, until = ?, row_id = ?, updated_at = ? WHERE id = ?',
          m.essential || twin.essential ? 1 : 0,
          until ?? (ended ? null : twin.until),
          m.row ?? twin.row_id,
          now(),
          twin.id,
        )
      } else {
        const at = now()
        run(
          this.db,
          `INSERT INTO agent_memories (id, user_id, text, normalized, essential, origin, learned_by,
             only_agent, said_by, turn_id, until, row_id, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          id,
          m.user,
          text,
          key,
          m.essential ? 1 : 0,
          m.origin,
          m.origin === 'agent' ? m.learnedBy : null,
          only,
          m.saidBy,
          m.turn,
          until,
          m.row ?? null,
          at,
          at,
        )
      }
      if (old && old.id !== id)
        run(
          this.db,
          'UPDATE agent_memories SET replaced_by = ?, replaced_at = ? WHERE id = ?',
          id,
          now(),
          old.id,
        )
      return this.get(id) as Memory
    })
  }

  get(id: string): Memory | undefined {
    const r = one<MemoryRow>(this.db, 'SELECT * FROM agent_memories WHERE id = ?', id)
    return r ? toMemory(r) : undefined
  }

  // One this person may see and change: the firm's or their own, never another person's.
  of(id: string, user: string): Memory {
    const m = this.get(id)
    if (!m || this.removed(id) || (m.user !== null && m.user !== user))
      throw new Refused('That memory is not there.', 'gone')
    return m
  }

  // A person's edit: from then on the memory is theirs to keep (an agent cannot change it). Whose it
  // is moves between the firm and this person; only a person who can see it changes it. A last day
  // set or taken off (null).
  edit(
    id: string,
    user: string,
    to: { text?: string; essential?: boolean; firm?: boolean; until?: string | null },
  ): Memory {
    const was = this.of(id, user)
    const text = to.text === undefined ? was.text : this.check(to.text)
    const whose = to.firm === undefined ? was.user : to.firm ? null : user
    const until = to.until === undefined ? was.until : this.untilOf(to.until)
    const clash = one<{ id: string }>(
      this.db,
      `SELECT id FROM agent_memories WHERE id <> ? AND ${SCOPE} AND normalized = ? AND ${HELD}`,
      id,
      whose ?? '',
      was.onlyAgent ?? '',
      normal(text),
    )
    if (clash) throw new Refused('The same memory is there already.')
    return this.tracked([id], () => {
      run(
        this.db,
        `UPDATE agent_memories SET text = ?, normalized = ?, essential = ?, user_id = ?, until = ?,
           origin = 'person', updated_at = ? WHERE id = ?`,
        text,
        normal(text),
        (to.essential ?? was.essential) ? 1 : 0,
        whose,
        until,
        now(),
        id,
      )
      return this.get(id) as Memory
    })
  }

  // An agent forgets only what it learned itself; a person forgets any they can see. It is kept,
  // marked deleted, so Undo brings it back (ui-rules R3); nothing reads it again.
  forget(id: string, by: { agent: string } | { user: string }): Memory {
    const was = this.get(id)
    if (!was || this.removed(id)) throw new Refused('That memory is not there.', 'gone')
    if ('agent' in by) {
      if (was.replacedBy) throw new Refused('That memory was replaced already; nothing reads it.')
      if (was.origin === 'person')
        throw new Refused('A person wrote that memory, so it stays until they change it.')
      if (was.learnedBy !== by.agent) throw new Refused('Another agent learned that memory.')
    } else this.of(id, by.user)
    return this.tracked([id], () => {
      run(this.db, 'UPDATE agent_memories SET removed_at = ? WHERE id = ?', now(), id)
      return was
    })
  }

  // Undo of a delete: the memory as it was, unless the same words came back since.
  back(id: string, user: string): Memory {
    if (!this.removed(id)) throw new Refused('That memory is not deleted.')
    const was = this.get(id) as Memory
    if (was.user !== null && was.user !== user) throw new Refused('That memory is not there.')
    const twin = one<{ id: string }>(
      this.db,
      `SELECT id FROM agent_memories WHERE ${SCOPE} AND normalized = ? AND ${HELD}`,
      was.user ?? '',
      was.onlyAgent ?? '',
      normal(was.text),
    )
    if (twin && !was.replacedBy) throw new Refused('That memory is there again already.')
    return this.tracked([id], () => {
      run(this.db, 'UPDATE agent_memories SET removed_at = NULL WHERE id = ?', id)
      return this.get(id) as Memory
    })
  }

  private removed(id: string): boolean {
    return !!one<{ id: string }>(
      this.db,
      'SELECT id FROM agent_memories WHERE id = ? AND removed_at IS NOT NULL',
      id,
    )
  }

  // What this reader may read, newest first.
  list(reader: Reader): Memory[] {
    return all<MemoryRow>(
      this.db,
      `SELECT * FROM agent_memories WHERE ${LIVE} AND ${READS} ORDER BY updated_at DESC, rowid DESC`,
      this.today(),
      ...readArgs(reader),
    ).map(toMemory)
  }

  // What a person sees on the Memory page: the firm's and their own, every agent's only-this-agent
  // ones among them, newest first.
  seen(user: string): Memory[] {
    return all<MemoryRow>(
      this.db,
      `SELECT * FROM agent_memories WHERE ${LIVE} AND (user_id IS NULL OR user_id = ?)
       ORDER BY updated_at DESC, rowid DESC`,
      this.today(),
      user,
    ).map(toMemory)
  }

  // What a person may see that nothing reads any more, newest first: the ones another took the
  // place of, and the ones whose last day has passed.
  past(user: string): { replaced: Memory[]; ended: Memory[] } {
    const of = (when: string, order: string) =>
      all<MemoryRow>(
        this.db,
        `SELECT * FROM agent_memories WHERE removed_at IS NULL AND (user_id IS NULL OR user_id = ?)
           AND ${when} ORDER BY ${order} DESC, rowid DESC`,
        user,
        ...(when.includes('?') ? [this.today()] : []),
      ).map(toMemory)
    return {
      replaced: of('replaced_by IS NOT NULL', 'replaced_at'),
      ended: of('replaced_by IS NULL AND until < ?', 'until'),
    }
  }

  // An agent's slice of what a person sees: what it learned, and the ones only it reads.
  ofAgent(agent: string, user: string): Memory[] {
    return this.seen(user).filter((m) => m.learnedBy === agent || m.onlyAgent === agent)
  }

  // The essential ones this reader may read, newest first, as many as the budget holds.
  essentials(reader: Reader, bytes: number): Memory[] {
    const out: Memory[] = []
    let used = 0
    for (const m of this.list(reader)) {
      if (!m.essential) continue
      used += Buffer.byteLength(m.text)
      if (used > bytes) break
      out.push(m)
    }
    return out
  }

  // What this reader may read that shares words with the query, best first; with past, the ones
  // replaced or past their last day too (what was thought before), never a deleted one.
  search(reader: Reader, query: string, limit: number, past = false): Memory[] {
    return query
      ? all<MemoryRow>(
          this.db,
          `SELECT m.* FROM agent_memories_fts f JOIN agent_memories m ON m.rowid = f.rowid
           WHERE agent_memories_fts MATCH ? AND m.removed_at IS NULL
             AND (? OR (m.replaced_by IS NULL AND (m.until IS NULL OR m.until >= ?)))
             AND (m.row_id IS NULL OR m.row_id IN (SELECT id FROM records))
             AND (m.user_id IS NULL OR m.user_id = ?) AND (m.only_agent IS NULL OR m.only_agent = ?)
           ORDER BY bm25(agent_memories_fts) LIMIT ?`,
          query,
          past ? 1 : 0,
          this.today(),
          ...readArgs(reader),
          limit,
        ).map(toMemory)
      : []
  }

  // What this reader may read about one row, newest first.
  onRow(row: string, reader: Reader): Memory[] {
    return all<MemoryRow>(
      this.db,
      `SELECT * FROM agent_memories WHERE row_id = ? AND ${LIVE} AND ${READS}
       ORDER BY updated_at DESC, rowid DESC`,
      row,
      this.today(),
      ...readArgs(reader),
    ).map(toMemory)
  }

  // How many memories this reader may read on each of these rows (a list of many rows says only
  // that), by row.
  countOn(rows: string[], reader: Reader): Map<string, number> {
    const out = new Map<string, number>()
    for (let i = 0; i < rows.length; i += 500) {
      const part = rows.slice(i, i + 500)
      for (const r of all<{ row_id: string; n: number }>(
        this.db,
        `SELECT row_id, count(*) AS n FROM agent_memories WHERE row_id IN (${part.map(() => '?').join(', ')})
           AND ${LIVE} AND ${READS} GROUP BY row_id`,
        ...part,
        this.today(),
        ...readArgs(reader),
      ))
        out.set(r.row_id, r.n)
    }
    return out
  }

  // Rows gone for good (their trash emptied, their table removed): their memories go with them;
  // the journal keeps their words. Back come how many went.
  dropOnRows(where: string, ...args: (string | number)[]): number {
    const n = all(
      this.db,
      `SELECT id FROM agent_memories WHERE row_id IN (${where})`,
      ...args,
    ).length
    run(this.db, `DELETE FROM agent_memories WHERE row_id IN (${where})`, ...args)
    return n
  }

  // What this reader already knows that shares words with a memory about to be saved, closest
  // first: its own words again in the same place left out, since saving them changes nothing.
  near(
    reader: Reader,
    m: { text: string; user: string | null; onlyAgent: string | null },
    limit: number,
  ): Memory[] {
    const key = normal(m.text)
    return this.search(reader, ftsQuery(m.text), limit + 1)
      .filter((x) => !(normal(x.text) === key && x.user === m.user && x.onlyAgent === m.onlyAgent))
      .slice(0, limit)
  }

  // An agent removed: what it learned stays the firm's or the person's; the ones only it read go.
  // Back come how many went.
  dropAgent(agent: string): number {
    const n = all(this.db, 'SELECT id FROM agent_memories WHERE only_agent = ?', agent).length
    run(this.db, 'DELETE FROM agent_memories WHERE only_agent = ?', agent)
    return n
  }

  // A person removed from this Alpha: their own memories go with them; the firm's they gave stay.
  dropPerson(user: string): number {
    const n = all(this.db, 'SELECT id FROM agent_memories WHERE user_id = ?', user).length
    run(this.db, 'DELETE FROM agent_memories WHERE user_id = ?', user)
    return n
  }
}

// The connection a row came from, by its values' sources: the connector, the account and who
// connected it ("person:u_1"); none for a row no connection brought.
export function connectionOfRow(
  db: Db,
  row: string,
): { connector: string; account: string; madeBy: string } | null {
  const src = one<{ connector: string; account: string }>(
    db,
    `SELECT json_extract(source, '$.connector') AS connector, json_extract(source, '$.account') AS account
       FROM provenance WHERE record_id = ? AND json_extract(source, '$.connector') IS NOT NULL LIMIT 1`,
    row,
  )
  if (!src) return null
  const c = one<{ made_by: string }>(
    db,
    'SELECT made_by FROM connections WHERE connector = ? AND account = ?',
    src.connector,
    src.account,
  )
  return c ? { ...src, madeBy: c.made_by } : null
}

// A task's thread that is one run of a module's automation (no person asked for it): its work is
// the firm's, so it reads and saves the firm's memories alone (memory step 1, call 14). A person's
// own routine, or a task a person gave, is that person's.
export function firmWork(db: Db, lane: string | null): boolean {
  if (!lane) return false
  const a = one<{ made_by: string | null }>(
    db,
    `SELECT a.made_by FROM tasks t JOIN automations a ON a.id = t.automation_id WHERE t.id = ?`,
    lane,
  )
  return !!a && !a.made_by
}
