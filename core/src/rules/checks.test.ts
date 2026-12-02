// A module's checks run again after any change to it (docs/rules.md, D21): a turn that broke one
// hears it before it ends, to tell the person first; a change with no turn puts a card on Home only
// when a check that passed now fails; a failing check never refuses the change.
import { applyShape } from '../engine/tools/index.ts'
import { CHECK_BROKE, checkChanged, runChecks, turnChecks } from '../modules/checks.ts'
import { rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

// The Bakery's checks as they stand, run once: its counter's check passes on two made-up orders.
async function baseline(w: RuleWorld) {
  const bakery = w.world.shape.module('Bakery')
  if (!bakery) throw new Error('The rule world has no Bakery.')
  const r = await runChecks(w.world, bakery, { after: 'a first run' })
  return { bakery, passed: r.passed.includes('count') }
}

const rename = (to: string) => ({ action: 'rename', table: 'Orders', field: 'Item', to }) as const

rule('D21', 'a module’s checks run again after any change to it, by any door', {
  timeout: 30_000,
  cases: {
    'a turn that broke a check hears it before it ends, and the change stands': async (w) => {
      const { passed } = await baseline(w)
      applyShape(w.world, rename('Product'), {
        actor: { kind: 'alpha' },
        user: w.user.id,
        turn: 't9',
      })
      const said = await turnChecks(w.world, 't9')
      return (
        passed &&
        /“count” no longer passes/.test(said ?? '') &&
        /Tell the person that first/.test(said ?? '') &&
        w.world.shape.table('Orders')?.fields.some((f) => f.name === 'Product') === true
      )
    },
    'a change outside a chat that broke a check puts a card on Home': async (w) => {
      const { passed } = await baseline(w)
      applyShape(w.world, rename('Article'), {
        actor: { kind: 'person', id: w.user.id },
        user: w.user.id,
      })
      const opened = await checkChanged(w.world, w.user.id)
      // run again with nothing changed since: no second card
      const again = await checkChanged(w.world, w.user.id)
      const cards = w.world.cards.waiting(w.user.id).filter((c) => c.call?.tool === CHECK_BROKE)
      return passed && opened && !again && cards.length === 1 && /count/.test(cards[0]?.words ?? '')
    },
  },
})
