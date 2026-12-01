// A memory's history (memory step 5): every change kept on the line that says it, as the memory
// was and is, so Revert in Logs puts it back: a person's change, what an agent noted or forgot in a
// turn, a revert's own changes (so it can be reverted too).
import { type Db, now, one, run } from '../db.ts'
import { type Line, lines, read } from '../journal.ts'

// A memory as a change left it, every part a revert puts back (memory step 5).
export type Snap = Record<string, string | number | null>
// One memory changed: as it was (none: the change made it) and as it is after.
export interface MemoryChange {
  id: string
  was: Snap | null
  is: Snap | null
}
const SNAP = [
  'text',
  'normalized',
  'user_id',
  'only_agent',
  'essential',
  'origin',
  'learned_by',
  'until',
  'row_id',
  'replaced_by',
  'replaced_at',
  'removed_at',
]
export const snapOf = (db: Db, id: string): Snap | null =>
  one<Snap>(db, `SELECT ${SNAP.join(', ')} FROM agent_memories WHERE id = ?`, id) ?? null
export const same = (a: Snap | null, b: Snap | null) => JSON.stringify(a) === JSON.stringify(b)

// Changes put back, in the order given (newest first): each only where the memory is still as the
// change left it; one a change made is forgotten, and one it changed goes back as it was. Back come
// how many of each, what was left and why, and the changes this made, so it can be reverted too.
export function restoreMemories(
  db: Db,
  changes: MemoryChange[],
): { forgot: number; back: number; left: string[]; changes: MemoryChange[] } {
  const out = { forgot: 0, back: 0, left: [] as string[], changes: [] as MemoryChange[] }
  for (const c of changes) {
    const was = snapOf(db, c.id)
    const text = String((was ?? c.is ?? c.was)?.text ?? 'A memory')
    if (!same(was, c.is)) {
      out.left.push(`The memory “${text}” changed since, so it stays as it is.`)
      continue
    }
    try {
      if (!c.was) run(db, 'UPDATE agent_memories SET removed_at = ? WHERE id = ?', now(), c.id)
      else
        run(
          db,
          `UPDATE agent_memories SET ${SNAP.map((f) => `${f} = ?`).join(', ')}, updated_at = ? WHERE id = ?`,
          ...SNAP.map((f) => (c.was as Snap)[f] ?? null),
          now(),
          c.id,
        )
    } catch {
      out.left.push(`The memory “${text}” is there again already, so it stays as it is.`)
      continue
    }
    if (c.was) out.back++
    else out.forgot++
    out.changes.push({ id: c.id, was, is: snapOf(db, c.id) })
  }
  return out
}

// The lines that changed memories in a run, a turn or one line, newest first: what an agent noted
// or forgot, a person's change, a revert's.
export function memoryLinesOf(
  db: Db,
  target: { run: string } | { turn: string } | { line: number },
): Line[] {
  const has = (l: Line) => Array.isArray(l.data.memories) && l.data.memories.length > 0
  if ('line' in target) {
    const l = read(db, target.line)
    return l && has(l) ? [l] : []
  }
  const where = 'run' in target ? { run: target.run } : { turn: target.turn }
  return lines(db, { ...where, kinds: ['noted'] })
    .filter(has)
    .reverse()
}
