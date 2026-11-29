// A boundary changed where it shows (the rules doc, call 13; step 2's plan, 28 Nov): its words
// rewritten and saved over it, its side picked, deleted and brought back. Each is the person's
// own act, journaled with who made it; everyone signed in may do it for now (call 14).
import type { Rule, RuleSpec, Side } from './boundary.ts'
import { type Db, json, now, one, run } from './db.ts'
import { append } from './journal.ts'
import { Refused } from './kinds.ts'
import { refuseKitLine } from './kit-lines.ts'
import type { WriteCtx } from './shape/index.ts'

const person = (ctx: WriteCtx) => {
  if (ctx.actor.kind !== 'person') throw new Refused('Only a person changes a boundary.')
}

// A rewritten boundary saved over the old one: its id, switch, uses and history stay.
export function replaced(db: Db, was: Rule, s: RuleSpec, words: string, ctx: WriteCtx): Rule {
  refuseKitLine(db, was.kit, 'rewrite')
  run(
    db,
    `UPDATE rules SET words = ?, said = ?, side = ?, module_id = ?, agent = ?, user_id = ?,
       automation_id = ?, covers = ?, kind = 'approved' WHERE id = ?`,
    words,
    s.said,
    s.side,
    s.module,
    s.agent,
    s.user,
    s.automation,
    json(s.covers),
    was.id,
  )
  append(db, {
    actor: ctx.actor,
    kind: 'rule_saved',
    words: `Changed a boundary: “${was.words}” is now “${words}”`,
    data: { rule: was.id, was: was.words },
    user: ctx.user ?? null,
    module: s.module,
  })
  return { ...was, ...s, words, kind: 'approved' }
}

// Its side picked on its line: Never, Ask first or May, at once; Undo picks the old one again.
export function setSide(
  db: Db,
  r: Rule,
  side: Side,
  describe: (s: RuleSpec) => string,
  ctx: WriteCtx,
): void {
  person(ctx)
  if (r.side === side) return
  refuseKitLine(db, r.kit, 'rewrite')
  if (side === 'ask' && r.covers.does.every((d) => d === 'read'))
    throw new Refused('Ask first never holds up a plain read: this one only reads.')
  const covers =
    side === 'ask' ? { ...r.covers, does: r.covers.does.filter((d) => d !== 'read') } : r.covers
  const words = describe({ ...r, side, covers })
  run(
    db,
    'UPDATE rules SET side = ?, covers = ?, words = ? WHERE id = ?',
    side,
    json(covers),
    words,
    r.id,
  )
  append(db, {
    actor: ctx.actor,
    kind: 'rule_saved',
    words: `Changed a boundary: “${r.words}” is now “${words}”`,
    data: { rule: r.id, was: r.words, side: { was: r.side, now: side } },
    user: ctx.user ?? null,
    module: r.module,
  })
}

// Deleted from its line: gone, the journal keeping the whole of it for Bring back.
export function removeLine(db: Db, id: string, ctx: WriteCtx): void {
  person(ctx)
  const row = one<Record<string, unknown>>(db, 'SELECT * FROM rules WHERE id = ?', id)
  if (!row) throw new Refused('That line is not there.')
  if (row.kit_module)
    refuseKitLine(db, { module: String(row.kit_module), key: String(row.kit_key) }, 'delete')
  run(db, 'DELETE FROM rules WHERE id = ?', id)
  const how = row.type === 'how'
  append(db, {
    actor: ctx.actor,
    kind: how ? 'forgot' : 'rule_removed',
    words: how ? `Will no longer remember: ${row.words}` : `Deleted a boundary: ${row.words}`,
    data: { rule: id, row },
    user: ctx.user ?? null,
    module: (row.module_id as string | null) ?? null,
  })
}

// A line deleted from its line, brought back as it was, from what the journal kept.
export function bringBack(db: Db, id: string, ctx: WriteCtx): void {
  person(ctx)
  if (one(db, 'SELECT 1 FROM rules WHERE id = ?', id)) return
  const line = one<{ data: string }>(
    db,
    `SELECT data FROM journal WHERE kind IN ('rule_removed', 'forgot')
       AND json_extract(data, '$.rule') = ? ORDER BY id DESC LIMIT 1`,
    id,
  )
  const row = line ? (JSON.parse(line.data) as { row?: Record<string, unknown> }).row : undefined
  if (!row) throw new Refused('There is nothing kept to bring back.')
  const cols = Object.keys(row)
  run(
    db,
    `INSERT INTO rules (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
    ...cols.map((c) => row[c] as never),
  )
  append(db, {
    actor: ctx.actor,
    kind: 'rule_saved',
    words: `Brought back: ${row.words}`,
    data: { rule: id, at: now() },
    user: ctx.user ?? null,
    module: (row.module_id as string | null) ?? null,
  })
}
