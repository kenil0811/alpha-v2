// A kit's own lines (kit API 4; rules build step 4, 28 Nov): the boundaries and How to work lines
// its rules.yaml ships, for its module or one of its agents, each by a lasting key. An install puts
// them in, switched on; an update replaces each by its key, keeping its switch and uses, puts a new
// one in and takes out one the kit no longer ships. The firm's own lines are never touched. A kit's
// line is not deleted or rewritten here, since its next update would bring it back as the kit
// wrote it: switching it off is how the firm drops it, and in a managed module it stays on.
import type { KitLine, RuleSpec } from './boundary.ts'
import { all, type Db, json, newId, now, one, run, tx } from './db.ts'
import { append } from './journal.ts'
import { Refused } from './kinds.ts'
import type { WriteCtx } from './shape/index.ts'

export interface KitBoundary {
  key: string
  spec: RuleSpec // checked by the boundaries, in its module or agent's place
  words: string // in code's own words
}

export interface KitHow {
  key: string
  words: string
  agent: string | null // one of the kit's agents, or the module itself
}

export interface KitLinesKept {
  added: number
  changed: number
  dropped: number
}

interface Row {
  id: string
  type: 'boundary' | 'how'
  words: string
  side: string | null
  module_id: string | null
  agent: string | null
  covers: string
  kit_key: string
}

// The kit's lines, as this version ships them, in place of what the last one shipped.
export function keepKitLines(
  db: Db,
  module: { id: string; name: string },
  kit: string, // its name and version, as the journal says it
  lines: { boundaries: KitBoundary[]; how: KitHow[] },
  ctx: WriteCtx,
): KitLinesKept {
  return tx(db, () => {
    const out: KitLinesKept = { added: 0, changed: 0, dropped: 0 }
    const was = new Map(
      all<Row>(
        db,
        'SELECT id, type, words, side, module_id, agent, covers, kit_key FROM rules WHERE kit_module = ?',
        module.id,
      ).map((r) => [r.kit_key, r]),
    )
    const by = `kit:${kit}`
    const put = (
      key: string,
      type: 'boundary' | 'how',
      v: { words: string; side: string | null; module: string | null; agent: string | null },
      covers: string,
    ) => {
      const r = was.get(key)
      was.delete(key)
      if (
        r &&
        r.type === type &&
        r.words === v.words &&
        r.side === v.side &&
        r.module_id === v.module &&
        r.agent === v.agent &&
        r.covers === covers
      )
        return
      if (r) {
        run(
          db,
          `UPDATE rules SET type = ?, words = ?, side = ?, module_id = ?, agent = ?, covers = ?,
             kind = 'approved' WHERE id = ?`,
          type,
          v.words,
          v.side,
          v.module,
          v.agent,
          covers,
          r.id,
        )
        out.changed++
        return
      }
      run(
        db,
        `INSERT INTO rules (id, type, words, side, kind, module_id, agent, covers, source, made_by,
           made_at, kit_module, kit_key) VALUES (?, ?, ?, ?, 'approved', ?, ?, ?, ?, ?, ?, ?, ?)`,
        newId('rule'),
        type,
        v.words,
        v.side,
        v.module,
        v.agent,
        covers,
        json({ kit }),
        by,
        now(),
        module.id,
        key,
      )
      out.added++
    }
    for (const b of lines.boundaries)
      put(
        b.key,
        'boundary',
        { words: b.words, side: b.spec.side, module: b.spec.module, agent: b.spec.agent },
        json(b.spec.covers),
      )
    for (const h of lines.how)
      put(
        h.key,
        'how',
        { words: h.words, side: null, module: h.agent ? null : module.id, agent: h.agent },
        '{"does":[]}',
      )
    // what the kit no longer ships goes, whatever its switch: it was never the firm's
    for (const r of was.values()) {
      run(db, 'DELETE FROM rules WHERE id = ?', r.id)
      out.dropped++
    }
    if (out.added || out.changed || out.dropped)
      append(db, {
        actor: ctx.actor,
        kind: 'kit_lines',
        words: `${kit}'s own lines: ${[
          out.added ? `${out.added} new` : '',
          out.changed ? `${out.changed} changed` : '',
          out.dropped ? `${out.dropped} it no longer ships taken out` : '',
        ]
          .filter(Boolean)
          .join(', ')}.`,
        data: { module: module.id, ...out },
        user: ctx.user ?? null,
        module: module.id,
      })
    return out
  })
}

// The kit a line came with, by name, when it is a kit's own; none for the firm's.
export function kitOf(db: Db, kit: KitLine | null): string | null {
  if (!kit) return null
  return (
    one<{ kit: string }>(db, 'SELECT kit FROM kits WHERE module_id = ?', kit.module)?.kit ?? null
  )
}

// Whether a kit's line may be switched off: never in a module its maintainer manages (M2).
export function managedBy(db: Db, kit: KitLine | null): string | null {
  if (!kit) return null
  return (
    one<{ managed: string | null }>(db, 'SELECT managed FROM kits WHERE module_id = ?', kit.module)
      ?.managed ?? null
  )
}

// A kit's line is changed only by its kit: an update would undo a rewrite or bring back a delete.
export function refuseKitLine(db: Db, kit: KitLine | null, what: 'delete' | 'rewrite'): void {
  const name = kitOf(db, kit)
  if (!kit || !name) return
  throw new Refused(
    what === 'delete'
      ? `This line is ${name}'s own: its next update would bring it back. Switch it off instead.`
      : `This line is ${name}'s own: its next update would undo a change made here. Switch it off and write your own.`,
  )
}

// Switching a kit's line off, refused where its maintainer manages the module.
export function refuseKitSwitch(db: Db, kit: KitLine | null, on: boolean): void {
  if (on) return
  const by = managedBy(db, kit)
  if (by)
    throw new Refused(
      `${kitOf(db, kit) ?? 'This module'} is managed by ${by}: its own lines stay on.`,
    )
}
