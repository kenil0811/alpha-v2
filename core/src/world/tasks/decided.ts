// A decision's yes is its owner's task, due on its date: one task, the person's own act, in the
// answer's own transaction (the cards' answer hook, world.ts); a no writes nothing (rules C2).
import type { Card } from '../cards.ts'
import type { Actor } from '../journal.ts'
import type { Tasks } from './tasks.ts'

export function decided(tasks: Tasks, card: Card, by: Actor): void {
  const d = card.decision
  if (!d || card.state !== 'yes') return
  tasks.add(
    {
      title: d.what,
      due: d.by,
      owner: { kind: 'person', id: d.owner },
      notes: d.amount ? `Decided: ${d.amount}.` : null,
    },
    { actor: by, user: by.id ?? null, turn: card.turn },
  )
}
