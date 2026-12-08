// Files made from a conversation (Export, files step 3), as the world keeps each making: whom it
// is for, what it reads (so Retry makes it again in code), how far it got, and the file once made.
// Only its person sees a making or opens its file (rules F1).
import { all, type Db, json, newId, now, one, parse, run } from '../world/db.ts'

// One sheet's source: a connection's read (by the connection's id, the read's name and what it
// takes), a query on Alpha's own tables, or nothing (a file the agent wrote itself).
export interface SheetSpec {
  name: string
  connection?: string
  read?: string
  input?: Record<string, unknown>
  query?: string
}

// One file: its sheets as Excel or CSV, or a file from the agent's own folder, as it is or made
// into Word or a PDF from its Markdown.
export interface FileSpec {
  name: string
  as: 'xlsx' | 'csv' | 'docx' | 'pdf' | 'same'
  sheets?: SheetSpec[]
  from?: string // a path inside the agent's own folder
}

export interface MadeSpec {
  files: FileSpec[]
  zip: string | null // the zip's name, when several files go as one
  asked: string // the person's own words that asked for it
}

export interface SheetDone {
  name: string
  file: string // the file it went in (its name)
  from: string // where it came from, in words
  rows: number
  problem: string | null // why it could not be read
}

export interface Progress {
  done: number // sources read
  of: number
  rows: number // rows read so far
  now: string | null // what is being read
}

export interface Made {
  id: string
  madeFor: string
  agent: string | null
  turn: string | null
  name: string
  spec: MadeSpec
  state: 'making' | 'made' | 'failed'
  progress: Progress
  sheets: SheetDone[]
  fileHash: string | null
  problem: string | null
  againOf: string | null
  startedAt: string
  endedAt: string | null
}

interface Row {
  id: string
  made_for: string
  agent: string | null
  turn: string | null
  name: string
  spec: string
  state: Made['state']
  progress: string
  sheets: string
  file_hash: string | null
  problem: string | null
  again_of: string | null
  started_at: string
  ended_at: string | null
}

const out = (r: Row): Made => ({
  id: r.id,
  madeFor: r.made_for,
  agent: r.agent,
  turn: r.turn,
  name: r.name,
  spec: parse<MadeSpec>(r.spec, { files: [], zip: null, asked: '' }),
  state: r.state,
  progress: parse<Progress>(r.progress, { done: 0, of: 0, rows: 0, now: null }),
  sheets: parse<SheetDone[]>(r.sheets, []),
  fileHash: r.file_hash,
  problem: r.problem,
  againOf: r.again_of,
  startedAt: r.started_at,
  endedAt: r.ended_at,
})

export function startMade(
  db: Db,
  m: { madeFor: string; agent: string | null; turn: string | null; name: string; spec: MadeSpec },
  againOf: string | null = null,
): Made {
  const id = newId('made')
  const of = m.spec.files.reduce((n, f) => n + (f.sheets?.length ?? 1), 0)
  run(
    db,
    `INSERT INTO made_files (id, made_for, agent, turn, name, spec, state, progress, sheets, again_of, started_at)
     VALUES (?, ?, ?, ?, ?, ?, 'making', ?, '[]', ?, ?)`,
    id,
    m.madeFor,
    m.agent,
    m.turn,
    m.name,
    json(m.spec),
    json({ done: 0, of, rows: 0, now: null } satisfies Progress),
    againOf,
    now(),
  )
  return made(db, id) as Made
}

export function madeProgress(db: Db, id: string, p: Progress): void {
  run(db, "UPDATE made_files SET progress = ? WHERE id = ? AND state = 'making'", json(p), id)
}

export function endMade(
  db: Db,
  id: string,
  end: {
    state: 'made' | 'failed'
    sheets: SheetDone[]
    fileHash: string | null
    problem: string | null
  },
): void {
  run(
    db,
    'UPDATE made_files SET state = ?, sheets = ?, file_hash = ?, problem = ?, ended_at = ? WHERE id = ?',
    end.state,
    json(end.sheets),
    end.fileHash,
    end.problem,
    now(),
    id,
  )
}

export function made(db: Db, id: string): Made | undefined {
  const r = one<Row>(db, 'SELECT * FROM made_files WHERE id = ?', id)
  return r ? out(r) : undefined
}

// The making Retry started from this one, if any: the line follows it.
export function againOf(db: Db, id: string): string | null {
  return (
    one<{ id: string }>(
      db,
      'SELECT id FROM made_files WHERE again_of = ? ORDER BY started_at DESC, rowid DESC LIMIT 1',
      id,
    )?.id ?? null
  )
}

// A person's makings, the newest first.
export function madeFor(db: Db, user: string): Made[] {
  return all<Row>(
    db,
    'SELECT * FROM made_files WHERE made_for = ? ORDER BY started_at DESC, rowid DESC',
    user,
  ).map(out)
}

// The making that made this file.
export function madeOfFile(db: Db, hash: string): Made | undefined {
  const r = one<Row>(
    db,
    'SELECT * FROM made_files WHERE file_hash = ? ORDER BY started_at DESC, rowid DESC LIMIT 1',
    hash,
  )
  return r ? out(r) : undefined
}

// Makings Alpha stopped in the middle of (it was restarted): failed, saying so, with Retry.
export function stoppedMakings(db: Db): number {
  return run(
    db,
    "UPDATE made_files SET state = 'failed', problem = ?, ended_at = ? WHERE state = 'making'",
    'Alpha stopped while it was being made.',
    now(),
  ).changes as number
}
