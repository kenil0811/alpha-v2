// What Alpha remembers (memory step 1, 1 Dec): short facts, each the firm's or one person's and read
// by every agent, saying which agent learned it, or that a person wrote it. One may be read by a
// single agent alone, a fact about its own work. A few essential ones are always loaded; the rest
// are found by search. What a person wrote or edited is theirs, and an agent cannot change it.
import { all, type Db, newId, now, one, run } from '../db.ts'
import { Refused } from '../kinds.ts'

export interface Memory {
  id: string
  user: string | null // whose: one person's; none, the firm's
  text: string
  essential: boolean
  origin: 'agent' | 'person'
  learnedBy: string | null // the agent that saved it; none when a person wrote it
  onlyAgent: string | null // read by this agent alone
  saidBy: string | null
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
}

// what is read at all: not deleted, not replaced
const LIVE = 'removed_at IS NULL AND replaced_by IS NULL'
// what this reader may read: the firm's, this person's, and its own only-this-agent ones
const READS = `(user_id IS NULL OR user_id = ?) AND (only_agent IS NULL OR only_agent = ?)`
const readArgs = (r: Reader) => [r.user ?? '', r.agent]

export class Memories {
  private db: Db
  private most: () => number

  constructor(db: Db, most: () => number) {
    this.db = db
    this.most = most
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

  // The same words again, for the same firm or person and the same agent's own, change only
  // whether it is essential: whoever learned them first stays the one who did.
  save(m: NewMemory): Memory {
    const text = this.check(m.text)
    const key = normal(text)
    const only = m.onlyAgent ?? null
    const twin = one<MemoryRow>(
      this.db,
      `SELECT * FROM agent_memories WHERE COALESCE(user_id, '') = ? AND COALESCE(only_agent, '') = ?
         AND normalized = ? AND ${LIVE}`,
      m.user ?? '',
      only ?? '',
      key,
    )
    if (twin) {
      run(
        this.db,
        'UPDATE agent_memories SET essential = ?, updated_at = ? WHERE id = ?',
        m.essential || twin.essential ? 1 : 0,
        now(),
        twin.id,
      )
      return this.get(twin.id) as Memory
    }
    const id = newId('mem')
    const at = now()
    run(
      this.db,
      `INSERT INTO agent_memories (id, user_id, text, normalized, essential, origin, learned_by,
         only_agent, said_by, turn_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      at,
      at,
    )
    return this.get(id) as Memory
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
  // is moves between the firm and this person; only a person who can see it changes it.
  edit(
    id: string,
    user: string,
    to: { text?: string; essential?: boolean; firm?: boolean },
  ): Memory {
    const was = this.of(id, user)
    const text = to.text === undefined ? was.text : this.check(to.text)
    const whose = to.firm === undefined ? was.user : to.firm ? null : user
    const clash = one<{ id: string }>(
      this.db,
      `SELECT id FROM agent_memories WHERE id <> ? AND COALESCE(user_id, '') = ?
         AND COALESCE(only_agent, '') = ? AND normalized = ? AND ${LIVE}`,
      id,
      whose ?? '',
      was.onlyAgent ?? '',
      normal(text),
    )
    if (clash) throw new Refused('The same memory is there already.')
    run(
      this.db,
      `UPDATE agent_memories SET text = ?, normalized = ?, essential = ?, user_id = ?, origin = 'person',
         updated_at = ? WHERE id = ?`,
      text,
      normal(text),
      (to.essential ?? was.essential) ? 1 : 0,
      whose,
      now(),
      id,
    )
    return this.get(id) as Memory
  }

  // An agent forgets only what it learned itself; a person forgets any they can see. It is kept,
  // marked deleted, so Undo brings it back (ui-rules R3); nothing reads it again.
  forget(id: string, by: { agent: string } | { user: string }): Memory {
    const was = this.get(id)
    if (!was || this.removed(id)) throw new Refused('That memory is not there.', 'gone')
    if ('agent' in by) {
      if (was.origin === 'person')
        throw new Refused('A person wrote that memory, so it stays until they change it.')
      if (was.learnedBy !== by.agent) throw new Refused('Another agent learned that memory.')
    } else this.of(id, by.user)
    run(this.db, 'UPDATE agent_memories SET removed_at = ? WHERE id = ?', now(), id)
    return was
  }

  // Undo of a delete: the memory as it was, unless the same words came back since.
  back(id: string, user: string): Memory {
    if (!this.removed(id)) throw new Refused('That memory is not deleted.')
    const was = this.get(id) as Memory
    if (was.user !== null && was.user !== user) throw new Refused('That memory is not there.')
    const twin = one<{ id: string }>(
      this.db,
      `SELECT id FROM agent_memories WHERE COALESCE(user_id, '') = ? AND COALESCE(only_agent, '') = ?
         AND normalized = ? AND ${LIVE}`,
      was.user ?? '',
      was.onlyAgent ?? '',
      normal(was.text),
    )
    if (twin) throw new Refused('That memory is there again already.')
    run(this.db, 'UPDATE agent_memories SET removed_at = NULL WHERE id = ?', id)
    return this.get(id) as Memory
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
      user,
    ).map(toMemory)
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

  search(reader: Reader, query: string, limit: number): Memory[] {
    return query
      ? all<MemoryRow>(
          this.db,
          `SELECT m.* FROM agent_memories_fts f JOIN agent_memories m ON m.rowid = f.rowid
           WHERE agent_memories_fts MATCH ? AND m.removed_at IS NULL AND m.replaced_by IS NULL
             AND (m.user_id IS NULL OR m.user_id = ?) AND (m.only_agent IS NULL OR m.only_agent = ?)
           ORDER BY bm25(agent_memories_fts) LIMIT ?`,
          query,
          ...readArgs(reader),
          limit,
        ).map(toMemory)
      : []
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
