// The world's full-text search, over the journal, the records and the documents, best first.
import { all, type Db } from './db.ts'
import type { Shape } from './shape/index.ts'
import type { Hit } from './world.ts'

// Full-text over the journal, records and documents, best first. For one person, the journal's
// lines are the firm's and theirs alone: another member's conversation and what Alpha noted for
// them never come up (memory step 1); null: the firm's alone, for a module's automation.
export function searchWorld(
  db: Db,
  shape: Shape,
  words: string,
  limit = 20,
  user?: string | null,
  leave: string[] = [], // the journal's kinds left out (the hint leaves out what Alpha noted)
): Hit[] {
  const q = ftsQuery(words)
  if (!q) return []
  const hits: (Hit & { rank: number })[] = []
  const whose =
    user === undefined
      ? ''
      : user === null
        ? 'AND j.user_id IS NULL'
        : 'AND (j.user_id IS NULL OR j.user_id = ?)'
  for (const r of all<{ id: number; words: string; kind: string; rank: number }>(
    db,
    `SELECT j.id, j.words, j.kind, bm25(journal_fts) AS rank FROM journal_fts
     JOIN journal j ON j.id = journal_fts.rowid WHERE journal_fts MATCH ? ${whose}
       ${leave.length ? `AND j.kind NOT IN (${leave.map(() => '?').join(', ')})` : ''} ORDER BY rank LIMIT ?`,
    q,
    ...(user ? [user] : []),
    ...leave,
    limit,
  ))
    hits.push({ what: 'journal', id: String(r.id), words: r.words, where: r.kind, rank: r.rank })
  for (const r of all<{ record_id: string; table_id: string; words: string; rank: number }>(
    db,
    `SELECT record_id, table_id, words, bm25(records_fts) AS rank FROM records_fts
     WHERE records_fts MATCH ? ORDER BY rank LIMIT ?`,
    q,
    limit,
  ))
    hits.push({
      what: 'record',
      id: r.record_id,
      words: r.words,
      where: shape.table(r.table_id)?.name ?? '',
      rank: r.rank,
    })
  for (const r of all<{
    document_id: string
    position: string
    words: string
    title: string
    rank: number
  }>(
    db,
    `SELECT c.document_id, c.position, c.words, d.title, bm25(chunks_fts) AS rank FROM chunks_fts
     JOIN chunks c ON c.id = chunks_fts.rowid JOIN documents d ON d.id = c.document_id
     WHERE chunks_fts MATCH ? ORDER BY rank LIMIT ?`,
    q,
    limit,
  ))
    hits.push({
      what: 'document',
      id: r.document_id,
      words: r.words,
      where: `${r.title} ${r.position}`,
      rank: r.rank,
    })
  return hits
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map(({ rank: _rank, ...h }) => h)
}

// The person's words as an FTS5 query: each word quoted, any of them.
export function ftsQuery(words: string): string {
  const tokens = words
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length > 1)
  return [...new Set(tokens)].map((t) => `"${t}"`).join(' OR ')
}
