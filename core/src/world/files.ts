// Files by hash beside the world, and documents with chunks and positions.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { all, type Db, json, newId, now, one, parse, run, tx } from './db.ts'
import { append } from './journal.ts'
import { Refused } from './kinds.ts'
import { actorName, type WriteCtx } from './shape/index.ts'

export interface Position {
  sheet?: string
  cell?: string
  row?: number
  line?: number
  page?: number
  box?: [number, number, number, number]
}

export interface ChunkInput {
  position: Position
  words: string
}

export interface FileOut {
  hash: string
  name: string
  size: number
  mime: string
}

export interface DocumentOut {
  id: string
  fileHash: string
  title: string
  kind: string
  chunks: number
}

export class Files {
  private db: Db
  private dir: string

  constructor(db: Db, dir: string) {
    this.db = db
    this.dir = dir
  }

  hashOf(bytes: Uint8Array): string {
    return createHash('sha256').update(bytes).digest('hex')
  }

  path(hash: string): string {
    return join(this.dir, hash.slice(0, 2), hash)
  }

  // A browse step's picture, by its hash: its step's own line names it, so it has no row or line.
  keepPicture(bytes: Uint8Array): string {
    const hash = this.hashOf(bytes)
    mkdirSync(join(this.dir, hash.slice(0, 2)), { recursive: true })
    if (!existsSync(this.path(hash))) writeFileSync(this.path(hash), bytes)
    return hash
  }

  // A file kept by its hash: the same bytes twice are one file. One made for a person (Export)
  // is theirs alone (rules F1); the same bytes kept before stay as they were, and the same bytes
  // brought in for everyone (a drop, a folder) are everyone's from then on: no one's secret, as
  // whoever brought them holds them.
  take(
    bytes: Uint8Array,
    name: string,
    mime: string,
    ctx: WriteCtx,
    madeFor: string | null = null,
  ): { file: FileOut; isNew: boolean } {
    const hash = createHash('sha256').update(bytes).digest('hex')
    return tx(this.db, () => {
      const known = this.file(hash)
      if (known && madeFor === null && this.madeFor(hash) !== null)
        run(this.db, 'UPDATE files SET made_for = NULL WHERE hash = ?', hash)
      if (known) return { file: known, isNew: false }
      const p = this.path(hash)
      mkdirSync(join(this.dir, hash.slice(0, 2)), { recursive: true })
      if (!existsSync(p)) writeFileSync(p, bytes)
      run(
        this.db,
        'INSERT INTO files (hash, name, size, mime, added_by, added_at, made_for) VALUES (?, ?, ?, ?, ?, ?, ?)',
        hash,
        name,
        bytes.byteLength,
        mime,
        actorName(ctx.actor),
        now(),
        madeFor,
      )
      append(this.db, {
        actor: ctx.actor,
        kind: 'filed',
        words: `Kept the file ${name}.`,
        data: { file: hash, name, size: bytes.byteLength, mime },
        user: ctx.user ?? null,
        turn: ctx.turn ?? null,
        run: ctx.run ?? null,
      })
      return { file: this.file(hash) as FileOut, isNew: true }
    })
  }

  // A file kept for a look and not wanted (an attachment declined): gone with its bytes, when
  // nothing holds it (no document read from it, no row it sits on). The journal says it was here.
  removeUnheld(hash: string, why: string, ctx: WriteCtx): boolean {
    return tx(this.db, () => {
      const f = this.file(hash)
      if (!f) return false
      const held =
        one(this.db, 'SELECT 1 FROM documents WHERE file_hash = ?', hash) ??
        one(this.db, 'SELECT 1 FROM row_files WHERE file_hash = ?', hash)
      if (held) return false
      run(this.db, 'DELETE FROM files WHERE hash = ?', hash)
      rmSync(this.path(hash), { force: true })
      append(this.db, {
        actor: ctx.actor,
        kind: 'removed',
        words: `Let go of ${f.name}: ${why}`,
        data: { file: hash, name: f.name },
        user: ctx.user ?? null,
        turn: ctx.turn ?? null,
        run: ctx.run ?? null,
      })
      return true
    })
  }

  file(hash: string): FileOut | undefined {
    return one<FileOut>(this.db, 'SELECT hash, name, size, mime FROM files WHERE hash = ?', hash)
  }

  // A file by its hash or its name (the newest of that name). Given who asks, a file made for
  // someone else is not there for them (rules F1).
  findFile(nameOrHash: string, user?: string): FileOut | undefined {
    return one<FileOut>(
      this.db,
      `SELECT hash, name, size, mime FROM files WHERE (hash = ? OR name = ?)${user === undefined ? '' : ' AND (made_for IS NULL OR made_for = ?)'} ORDER BY added_at DESC, rowid DESC`,
      nameOrHash,
      nameOrHash,
      ...(user === undefined ? [] : [user]),
    )
  }

  // Who a file was made for (Export): none for every other file, which anyone here may open.
  madeFor(hash: string): string | null {
    return (
      one<{ m: string | null }>(this.db, 'SELECT made_for AS m FROM files WHERE hash = ?', hash)
        ?.m ?? null
    )
  }

  // Whether this person may open the file: any file but one made for someone else (rules F1).
  mayOpen(hash: string, user: string): boolean {
    const m = this.madeFor(hash)
    return m === null || m === user
  }

  // Every file this person may open, the newest first, with who or what brought it, when, and
  // whether it was made for them; with nobody named, only the files everyone here may open.
  list(user?: string): (FileOut & { addedBy: string; addedAt: string; madeFor: string | null })[] {
    return all<FileOut & { addedBy: string; addedAt: string; madeFor: string | null }>(
      this.db,
      `SELECT hash, name, size, mime, added_by AS addedBy, added_at AS addedAt, made_for AS madeFor FROM files WHERE made_for IS NULL${user === undefined ? '' : ' OR made_for = ?'} ORDER BY added_at DESC, rowid DESC`,
      ...(user === undefined ? [] : [user]),
    )
  }

  // A file made for this person, deleted on their word (Settings › Files, Delete): gone with its
  // bytes. The journal keeps that it was made and that it was deleted, never what was in it.
  removeMade(hash: string, user: string, ctx: WriteCtx): void {
    tx(this.db, () => {
      const f = this.file(hash)
      if (!f || this.madeFor(hash) !== user) throw new Refused('That file is not there.')
      run(this.db, 'DELETE FROM files WHERE hash = ?', hash)
      rmSync(this.path(hash), { force: true })
      append(this.db, {
        actor: ctx.actor,
        kind: 'removed',
        words: `Deleted ${f.name}, a file made for them.`,
        data: { file: hash, name: f.name },
        user: ctx.user ?? null,
        turn: ctx.turn ?? null,
        run: ctx.run ?? null,
      })
    })
  }

  // The modules each file belongs to, through the rows it sits on: a file on rows of two modules
  // belongs to both, one on no row (a drop, mail not filed) to none. Nothing of it is stored.
  modules(): Map<string, string[]> {
    const out = new Map<string, string[]>()
    for (const r of all<{ hash: string; module: string }>(
      this.db,
      `SELECT DISTINCT rf.file_hash AS hash, t.module_id AS module
       FROM row_files rf JOIN records r ON r.id = rf.record_id JOIN tables t ON t.id = r.table_id`,
    ))
      out.set(r.hash, [...(out.get(r.hash) ?? []), r.module])
    return out
  }

  // The files on a module's own rows, the newest placed first: each with the row it sits on.
  onModule(
    module: string,
    limit: number,
  ): { files: (FileOut & { record: string; at: string })[]; count: number } {
    const from = `FROM row_files rf JOIN files f ON f.hash = rf.file_hash
      JOIN records r ON r.id = rf.record_id JOIN tables t ON t.id = r.table_id
      WHERE t.module_id = ? AND r.gone_at IS NULL`
    return {
      files: all<FileOut & { record: string; at: string }>(
        this.db,
        `SELECT f.hash, f.name, f.size, f.mime, rf.record_id AS record, rf.placed_at AS at ${from}
         ORDER BY rf.placed_at DESC LIMIT ?`,
        module,
        limit,
      ),
      count: one<{ n: number }>(this.db, `SELECT COUNT(*) AS n ${from}`, module)?.n ?? 0,
    }
  }

  bytes(hash: string): Buffer {
    if (!this.file(hash)) throw new Refused('That file is not there.')
    return readFileSync(this.path(hash))
  }

  document(fileHash: string): DocumentOut | undefined {
    const d = one<{ id: string; file_hash: string; title: string; kind: string }>(
      this.db,
      'SELECT id, file_hash, title, kind FROM documents WHERE file_hash = ?',
      fileHash,
    )
    if (!d) return undefined
    const n = Number(
      one<{ n: number }>(this.db, 'SELECT count(*) AS n FROM chunks WHERE document_id = ?', d.id)
        ?.n ?? 0,
    )
    return { id: d.id, fileHash: d.file_hash, title: d.title, kind: d.kind, chunks: n }
  }

  addDocument(
    fileHash: string,
    title: string,
    kind: string,
    chunks: ChunkInput[],
    ctx: WriteCtx,
  ): DocumentOut {
    return tx(this.db, () => {
      if (!this.file(fileHash)) throw new Refused('That file is not there.')
      const known = this.document(fileHash)
      if (known) return known
      const id = newId('d')
      run(
        this.db,
        'INSERT INTO documents (id, file_hash, title, kind, made_by, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        id,
        fileHash,
        title,
        kind,
        actorName(ctx.actor),
        now(),
      )
      const insert = this.db.prepare(
        'INSERT INTO chunks (document_id, position, words) VALUES (?, ?, ?)',
      )
      for (const c of chunks) insert.run(id, json(c.position), c.words)
      append(this.db, {
        actor: ctx.actor,
        kind: 'filed',
        words: `Read ${title}: ${chunks.length} ${kind === 'sheet' ? 'cells' : 'lines'} with their places.`,
        data: { document: id, file: fileHash, kind, chunks: chunks.length },
        user: ctx.user ?? null,
        turn: ctx.turn ?? null,
        run: ctx.run ?? null,
      })
      return this.document(fileHash) as DocumentOut
    })
  }

  chunks(documentId: string): { position: Position; words: string }[] {
    return all<{ position: string; words: string }>(
      this.db,
      'SELECT position, words FROM chunks WHERE document_id = ? ORDER BY id',
      documentId,
    ).map((c) => ({ position: parse(c.position, {}), words: c.words }))
  }

  documents(): DocumentOut[] {
    return all<{ file_hash: string }>(
      this.db,
      'SELECT file_hash FROM documents ORDER BY created_at',
    ).map((d) => this.document(d.file_hash) as DocumentOut)
  }
}
