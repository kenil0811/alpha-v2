// A workflow's script acting through a connection (docs/rules.md L4, core plan A1): only where its
// file names the effect; on its own, each act asks on a card first, the yes lets that one through,
// three unchanged yeses offer Always and Always lets them go; a Never refuses; each act is in Logs.
// The script's API is driven as its runner gives it, on a made-up connector that only counts.
import { actAlways, actAnswered, SCRIPT_ACT } from '../modules/runs/acts.ts'
import { api } from '../modules/runs/api.ts'
import type { AutomationRunner } from '../modules/runs/runner.ts'
import type { Walls } from '../modules/runs/walls.ts'
import { asPerson } from './drive.ts'
import { refusal, refusedWith, rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

const RUN = 'run_acts'
const WAITS = /waits for your yes on a card/
const BOUNDARY = /^Refused by the person's boundary: “/

// a runner whose connections post through a made-up ledger, counting what was posted
function bench(w: RuleWorld, effects = ['connections.act', 'rows.remove']) {
  const conn = w.world.connections.add('ledger', 'Harbor CPA', null, 'ledger', asPerson(w))
  const posted: unknown[] = []
  const runner = {
    world: w.world,
    notify: () => {},
    connections: {
      list: () => [],
      read: async () => null,
      says: async (_c: string, tool: string) =>
        tool === 'post'
          ? {
              connector: 'ledger',
              title: 'Ledger',
              effect: 'outward',
              words: 'Posted a journal entry',
              preview: { words: 'Post a journal entry', detail: null },
              final: true,
            }
          : null,
      act: async (_c: string, _t: string, input: Record<string, unknown>) => {
        posted.push(input)
        return { result: { posted: true }, undo: null }
      },
    },
  } as unknown as AutomationRunner
  const t = w.table('Suppliers')
  const walls: Walls = {
    kind: 'file',
    touches: new Set(['suppliers']),
    reads: null,
    effects: new Set(effects),
    connectors: new Set(['ledger']),
  }
  const calls = api(runner, t.module, 'Counter', RUN, { user: w.user.id, turn: null }, null, walls)
  const post = () =>
    refusal(() =>
      calls['connections.act']({ connection: conn.id, tool: 'post', input: { amount: 10 } }),
    )
  const card = () =>
    w.world.cards.waiting().find((c) => c.call?.tool === SCRIPT_ACT && c.state === 'waiting')
  const yes = (always = false) => {
    const c = card()
    if (!c) return false
    const answered = w.world.cards.answer(c.id, 'Yes', asPerson(w).actor)
    actAnswered(w.world, answered, always, w.user)
    return true
  }
  return { calls, post, card, yes, posted }
}

rule('L4', 'A workflow’s script acts through a connection only on a yes, or Always after three', {
  cases: {
    'the first act waits on a card in the connector’s words, and the yes lets that one through':
      async (w) => {
        const b = bench(w)
        const first = await b.post()
        const c = b.card()
        if (
          !refusedWith(first, WAITS) ||
          !c ||
          c.run !== RUN ||
          !/post a journal entry/i.test(c.words)
        )
          return false
        b.yes()
        const again = await b.post()
        const third = await b.post()
        const logged = w.world.lines({ kinds: ['called'], limit: 10 }).some((l) => l.run === RUN)
        return again === null && refusedWith(third, WAITS) && b.posted.length === 1 && logged
      },
    'three unchanged yeses offer Always, and with it each act goes without a card': async (w) => {
      const b = bench(w)
      for (let i = 0; i < 3; i++) {
        await b.post()
        b.yes()
        await b.post()
      }
      await b.post()
      const c = b.card()
      if (!c || !actAlways(w.world, c)) return false
      b.yes(true)
      await b.post()
      const without = await b.post()
      return without === null && !b.card() && b.posted.length === 5
    },
    'a Never refuses it, and a file that does not name the effect is refused before anything':
      async (w) => {
        const unnamed = await bench(w, []).post()
        w.world.rules.save(
          {
            module: null,
            agent: null,
            user: null,
            automation: null,
            side: 'never',
            covers: { does: ['send'] },
            said: null,
          },
          asPerson(w),
        )
        const never = await bench(w).post()
        return refusedWith(unnamed, /names no such effect/) && refusedWith(never, BOUNDARY)
      },
    'a row of its own goes to the trash, where Revert brings it back': async (w) => {
      const b = bench(w)
      const row = w.rowOf('Suppliers', 'harbor')
      const out = await refusal(() => b.calls['rows.remove']({ table: 'Suppliers', row }))
      return out === null && !w.world.records.get(row)
    },
  },
})
