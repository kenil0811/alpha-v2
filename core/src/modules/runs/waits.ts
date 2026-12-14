// What a workflow waits on before it runs by itself again, read from the cards kept in the world:
// the person's answer on its Run again card (a run that did not finish, rules W6), or their yes on
// a card a run of it opened (a sign-in, a site to reach). The runner holds it while either waits,
// after a restart too, and its view says so in place of a next run that will not come. A run of it
// that goes to the end leaves no Run again card waiting.
import { one } from '../../world/db.ts'
import type { World } from '../../world/world.ts'
import { looksDue } from '../first-look.ts'
import type { AutomationRunner } from './runner.ts'
import { RUN_AGAIN } from './types.ts'

export interface Waits {
  on: 'answer' | 'yes' // Run again or Leave it; a yes on a run's card
  card: string
}

export function waitsOf(world: World, automation: string): Waits | null {
  const again = one<{ id: string }>(
    world.db,
    `SELECT id FROM cards WHERE state = 'waiting' AND json_extract(call, '$.tool') = ?
       AND json_extract(call, '$.input.automation') = ? ORDER BY rowid DESC LIMIT 1`,
    RUN_AGAIN,
    automation,
  )
  if (again) return { on: 'answer', card: again.id }
  const yes = one<{ id: string }>(
    world.db,
    `SELECT c.id FROM cards c JOIN runs r ON r.id = c.run_id
       WHERE r.automation_id = ? AND c.kind = 'permission' AND c.state = 'waiting'
       ORDER BY c.rowid DESC LIMIT 1`,
    automation,
  )
  return yes ? { on: 'yes', card: yes.id } : null
}

// A run that went to the end (the person's Run now, a row's button, a Run again) answers what its
// Run again card asked: the card is withdrawn, saying so, and the workflow runs by itself again.
// A build whose first real look waited on rows that have come now: its builder is woken, once.
export function wakeLooks(runner: AutomationRunner, module: string | null): void {
  if (!module || !runner.give) return
  for (const task of looksDue(runner.world, module)) {
    runner.world.line({
      actor: { kind: 'system' },
      kind: 'noted',
      words: 'Rows came in to compare with their pages: the build is woken to look.',
      data: { looking: task },
      module,
    })
    runner.give(runner.owner ?? '', task)
  }
}

export function ranThrough(runner: AutomationRunner, automation: { id: string; name: string }) {
  runner.failures.delete(automation.id)
  runner.held.delete(automation.id)
  const waits = waitsOf(runner.world, automation.id)
  if (waits?.on === 'answer')
    runner.world.cards.withdraw(
      waits.card,
      { kind: 'automation', id: automation.name },
      `${automation.name} ran to the end since.`,
    )
}
