// The person's value beats every machine (docs/rules.md, D2). A value they typed, answered on a
// card or stated on their words changes only by their hand: in the window, or from Alpha in a turn
// where they spoke, stated on their message, or stated on their yes to a card for that row's change
// (a boundary that asks first, K3). Alpha on its own, a subagent, an automation's script and a kit
// are refused, in words that say whose it is; a reader's and a connection's landing leave it
// before this (records.land). One exception (W16): a state a workflow's step sets as one of its
// outcomes moves theirs on, only forward in its field's choices.
import { type Db, one, parse } from '../db.ts'
import { isPersonsOwn, type Provenance, Refused } from '../kinds.ts'
import type { Table } from '../shape/index.ts'
import type { RecordCtx } from './types.ts'

export function mustBeTheirs(
  db: Db,
  table: Table,
  row: { id: string; name: string },
  was: { prov: Record<string, Provenance>; vals: Record<string, unknown> },
  vals: Record<string, unknown>,
  prov: Record<string, Provenance>,
  ctx: RecordCtx,
): void {
  if (ctx.actor.kind === 'person') return
  for (const id of Object.keys(vals)) {
    const p = was.prov[id]
    if (p?.kind !== 'stated' || !isPersonsOwn(p)) continue
    if (movesOn(table, id, was.vals[id], vals[id], ctx.moves)) continue
    if (
      (ctx.said || onYes(db, prov[id], row.id)) &&
      (vals[id] === null || prov[id]?.kind === 'stated')
    )
      continue
    const name = table.fields.find((f) => f.id === id)?.name ?? 'A value'
    throw new Refused(
      `${name} on ${row.name} in ${table.name} is the person's own value, so it changes only when they ask for it in their message, stated on their words. It is left as it is: tell them what you would change it to, and why.`,
    )
  }
}

// A state one of a workflow step's outcomes sets (W16): it moves the person's on when it is later
// in its field's choices than theirs, never back. `moves` is the step's: by field, the states it sets.
export function movesOn(
  table: Table,
  field: string,
  from: unknown,
  to: unknown,
  moves: Record<string, string[]> | undefined,
): boolean {
  const f = table.fields.find((x) => x.id === field)
  if (!f || f.kind !== 'choice' || f.tags || !moves || typeof to !== 'string') return false
  const may = moves[f.name.toLowerCase()] ?? (f.key ? moves[f.key.toLowerCase()] : undefined)
  if (!may?.includes(to.toLowerCase())) return false
  const at = (v: unknown) =>
    f.choices.findIndex((c) => c.toLowerCase() === String(v ?? '').toLowerCase())
  return at(to) > at(from)
}

// A value stated on the person's yes to a permission card raised for this row's change.
function onYes(db: Db, p: Provenance | undefined, row: string): boolean {
  const card = p?.kind === 'stated' ? p.source.card : undefined
  if (!card) return false
  const c = one<{ call: string | null }>(
    db,
    "SELECT call FROM cards WHERE id = ? AND kind = 'permission' AND state = 'yes'",
    card,
  )
  const rows = parse<{ input?: { rows?: { id?: string }[] } }>(c?.call ?? null, {}).input?.rows
  return !!rows?.some((r) => r.id === row)
}
