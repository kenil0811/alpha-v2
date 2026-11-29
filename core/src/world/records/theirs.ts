// The person's value beats every machine (docs/rules.md, D2). A value they typed, answered on a
// card or stated on their words changes only by their hand: in the window, or from Alpha in a turn
// where they spoke, stated on their message, or stated on their yes to a card for that row's change
// (a boundary that asks first, K3). Alpha on its own, a subagent, an automation's script and a kit
// are refused, in words that say whose it is; a reader's and a connection's landing leave it
// before this (records.land).
import { type Db, one, parse } from '../db.ts'
import { isPersonsOwn, type Provenance, Refused } from '../kinds.ts'
import type { Table } from '../shape/index.ts'
import type { RecordCtx } from './types.ts'

export function mustBeTheirs(
  db: Db,
  table: Table,
  row: { id: string; name: string },
  was: Record<string, Provenance>,
  vals: Record<string, unknown>,
  prov: Record<string, Provenance>,
  ctx: RecordCtx,
): void {
  if (ctx.actor.kind === 'person') return
  for (const id of Object.keys(vals)) {
    const p = was[id]
    if (p?.kind !== 'stated' || !isPersonsOwn(p)) continue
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
