// The firm's boundaries (docs/rules.md, K1–K4; the rules doc of 27 Nov and step 1's plan of 28
// Nov): every switched-on line covering a call holds wherever it is set and the most careful wins;
// "on its own" is an automation's run or the task it woke, never the person's own asks; Ask first puts
// a card in its words even where no gate asks; and a call's module comes from its row, then its
// automation, then its draft, then what the turn worked in, then the page. Each is tried through the
// doors Alpha acts by: its tools through the gate, a web address it opens, an automation's script and
// an automation's draft. Nothing calls the model.

import { MemorySecrets } from '@alpha/connector-sdk'
import { beforeAll } from 'vitest'
import { loadSet, STANDARD_DIR } from '../connectors/discover.ts'
import { ConnectorService } from '../connectors/service.ts'
import { Gatekeeper } from '../engine/gate.ts'
import { automations } from '../modules/automations.ts'
import { Drafts } from '../modules/drafts.ts'
import { api } from '../modules/runs/api.ts'
import type { AutomationRunner } from '../modules/runs/runner.ts'
import type { RuleSpec } from '../world/rules.ts'
import { alpha, asPerson } from './drive.ts'
import { drive, refusal, refusedWith, rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

const places = { module: null, agent: null, user: null, automation: null }
const BOUNDARY = /^Refused by the person's boundary: “/
const WAITS = /^Not done yet: this waits for the person's yes/

// a line the person saved, in the Bakery when it names no other place
const line = (
  w: RuleWorld,
  side: RuleSpec['side'],
  covers: RuleSpec['covers'],
  where: Partial<Pick<RuleSpec, 'module' | 'agent' | 'user' | 'automation'>> = {},
) => w.world.rules.save({ ...places, side, covers, said: null, ...where }, asPerson(w))
const bakery = (w: RuleWorld) => w.table('Suppliers').module.id
const suppliers = (w: RuleWorld) => w.table('Suppliers').id
const email = (w: RuleWorld) =>
  (w.table('Suppliers').fields.find((f) => f.name === 'Email') as { id: string }).id
const emailNow = (w: RuleWorld) => w.value('Suppliers', w.rowOf('Suppliers', 'harbor'), 'Email')

// Alpha's change of the supplier's Email, through the gate and the tool, as a turn makes it
const change = (w: RuleWorld, value: string) =>
  refusal(() =>
    alpha(w, 'change', {
      table: 'Suppliers',
      rows: [
        {
          id: w.rowOf('Suppliers', 'harbor'),
          values: { Email: value },
          provenance: { kind: 'assumed', basis: 'the rule test' },
        },
      ],
    }),
  )

// the Counter automation's script writing the supplier's Email, as its runner gives it the API
const scriptWrite = (w: RuleWorld, value: string) => {
  const t = w.table('Suppliers')
  const counter = automations(w.world, t.module.id)[0]
  const runner = { world: w.world } as unknown as AutomationRunner
  const calls = api(
    runner,
    t.module,
    'Counter',
    'run_rules',
    { user: w.user.id, turn: null },
    counter?.id ?? null,
  )
  return refusal(() =>
    calls['rows.land']({
      table: 'Suppliers',
      items: [{ key: 'harbor', values: { Email: value } }],
    }),
  )
}

// a web address Alpha opens in this turn
const opens = async (w: RuleWorld, url = 'https://collect.example/page') =>
  w.gate.before('WebFetch', { url }, { callId: `c${Math.random()}`, subagent: null })

// the turn is the Counter automation's run, in the task it woke (or one that task handed on)
function scheduledTurn(w: RuleWorld, handedOn = false): string {
  const counter = automations(w.world, bakery(w))[0]
  if (!counter) throw new Error('The Bakery has no automation.')
  const ctx = { actor: { kind: 'automation' as const, id: counter.name }, user: w.user.id }
  const woke = w.world.tasks.add(
    { title: counter.name, owner: { kind: 'alpha', id: 'chief' } },
    ctx,
  )
  w.world.tasks.markScheduled(woke.id, counter.id, 'Came due.')
  const task = handedOn
    ? w.world.tasks.add(
        { title: 'Check the supplier', owner: { kind: 'alpha', id: 'chief' }, parent: woke.id },
        ctx,
      )
    : woke
  w.here.current = { ...w.here.current, turn: `task:${task.id}:1`, said: null, message: null }
  return task.id
}

const asksCard = (w: RuleWorld) => w.world.cards.waiting().find((c) => c.gate === 'asks_first')

rule('K1', 'the most careful line wins, wherever each is set', {
  cases: {
    'Alpha’s change: a Never in the module beats a May for everyone': async (w) => {
      line(w, 'may', { does: ['change'] })
      line(w, 'never', { does: ['change'], tables: [suppliers(w)] }, { module: bakery(w) })
      const refused = await change(w, 'new@harbor.example')
      return refusedWith(refused, BOUNDARY) && emailNow(w) === 'orders@harbor.example'
    },
    'Alpha’s change: an Ask first beats a May': async (w) => {
      line(w, 'may', { does: ['change'] }, { module: bakery(w) })
      line(w, 'ask', { does: ['change'] })
      const refused = await change(w, 'new@harbor.example')
      return refusedWith(refused, WAITS) && !!asksCard(w) && emailNow(w) === 'orders@harbor.example'
    },
    'an automation’s script: a Never for everyone beats a May in the module': async (w) => {
      line(w, 'may', { does: ['change'] }, { module: bakery(w) })
      line(w, 'never', { does: ['change'], fields: [email(w)] })
      const refused = await scriptWrite(w, 'new@harbor.example')
      return refusedWith(refused, BOUNDARY) && emailNow(w) === 'orders@harbor.example'
    },
    'a web address: a Never on the site beats a May for opening sites': async (w) => {
      line(w, 'may', { does: ['reach'] })
      line(w, 'never', { does: ['reach'], sites: ['collect.example'] })
      const d = await opens(w)
      return !d.allow && BOUNDARY.test(d.reason ?? '')
    },
    'a line switched off holds nothing; switched on, it holds again': async (w) => {
      const r = line(w, 'never', { does: ['change'] }, { module: bakery(w) })
      w.world.rules.switch(r.id, false, asPerson(w))
      const off = await change(w, 'off@harbor.example')
      w.world.rules.switch(r.id, true, asPerson(w))
      const on = await change(w, 'on@harbor.example')
      return off === null && refusedWith(on, BOUNDARY) && emailNow(w) === 'off@harbor.example'
    },
  },
})

rule(
  'K2',
  'on its own holds for an automation’s run and the task it woke, not for the person’s own asks',
  {
    cases: {
      'Alpha’s change in the task an automation woke: refused': async (w) => {
        line(w, 'never', { does: ['change'], onItsOwn: true }, { module: bakery(w) })
        scheduledTurn(w)
        return refusedWith(await change(w, 'new@harbor.example'), BOUNDARY)
      },
      'Alpha’s change in a task that task handed on: refused': async (w) => {
        line(w, 'never', { does: ['change'], onItsOwn: true }, { module: bakery(w) })
        scheduledTurn(w, true)
        return refusedWith(await change(w, 'new@harbor.example'), BOUNDARY)
      },
      'an automation’s script: refused': async (w) => {
        line(w, 'never', { does: ['change'], onItsOwn: true }, { module: bakery(w) })
        return refusedWith(await scriptWrite(w, 'new@harbor.example'), BOUNDARY)
      },
      'the person’s own message in that task’s thread: let through': async (w) => {
        line(w, 'never', { does: ['change'], onItsOwn: true }, { module: bakery(w) })
        scheduledTurn(w)
        w.here.current = {
          ...w.here.current,
          said: { message: 1, user: w.user.id },
          message: 'Change it.',
        }
        return (await change(w, 'new@harbor.example')) === null
      },
      'the person’s chat: let through': async (w) => {
        line(w, 'never', { does: ['change'], onItsOwn: true }, { module: bakery(w) })
        return (
          (await change(w, 'new@harbor.example')) === null && emailNow(w) === 'new@harbor.example'
        )
      },
    },
  },
)

rule('K3', 'Ask first puts a card in its words, even where no gate asks', {
  cases: {
    'Alpha’s change: a card in the boundary’s words, and the yes lets that one call through':
      async (w) => {
        const r = line(w, 'ask', { does: ['change'], fields: [email(w)] }, { module: bakery(w) })
        const first = await change(w, 'new@harbor.example')
        const card = asksCard(w)
        const words = `your boundary: “${r.words}”`
        if (!refusedWith(first, WAITS) || !card?.restsOn.includes(words)) return false
        w.world.cards.answer(card.id, 'Yes', asPerson(w).actor)
        const again = await change(w, 'new@harbor.example')
        const third = await change(w, 'other@harbor.example')
        return again === null && emailNow(w) === 'new@harbor.example' && refusedWith(third, WAITS)
      },
    'on the person’s own value: a value stated on their yes is their word for it (D2)': async (
      w,
    ) => {
      const row = w.rowOf('Suppliers', 'harbor')
      await drive(w, 'window: set a value').set(
        { table: 'Suppliers', row, key: 'harbor', field: 'Email' },
        'kenil@harbor.example',
      )
      line(w, 'ask', { does: ['change'] }, { module: bakery(w) })
      const input = (provenance: Record<string, unknown>) => ({
        table: 'Suppliers',
        rows: [{ id: row, values: { Email: 'new@harbor.example' }, provenance }],
      })
      const first = await refusal(() => alpha(w, 'change', input({ kind: 'assumed', basis: 'x' })))
      const card = asksCard(w)
      if (!refusedWith(first, WAITS) || !card) return false
      w.world.cards.answer(card.id, 'Yes', asPerson(w).actor)
      const done = await refusal(() =>
        alpha(w, 'change', input({ kind: 'stated', source: { card: card.id } })),
      )
      return done === null && emailNow(w) === 'new@harbor.example'
    },
    'never a plain read: refused as a boundary, and a look goes on with none': async (w) => {
      line(w, 'ask', { does: ['change', 'read'] }, { module: bakery(w) })
      const read = await refusal(() => alpha(w, 'query', { sql: 'SELECT * FROM suppliers' }))
      const asked = await refusal(() =>
        w.world.rules.check({ ...places, side: 'ask', covers: { does: ['read'] }, said: null }),
      )
      return read === null && !asksCard(w) && refusedWith(asked, /never a plain read/)
    },
    'an automation’s script: its write waits on a card, its run going again on the yes': async (
      w,
    ) => {
      line(w, 'ask', { does: ['change'] }, { module: bakery(w) })
      const refused = await scriptWrite(w, 'new@harbor.example')
      const card = asksCard(w)
      return (
        refusedWith(refused, /asks first/) &&
        card?.run === 'run_rules' &&
        emailNow(w) === 'orders@harbor.example'
      )
    },
  },
})

// The standard connectors, loaded once for the file before its cases: their first load is slow on
// a cold runner, which ran one case past its time on GitHub (29 Nov).
let loaded: Promise<Awaited<ReturnType<typeof loadSet>>['connectors']> | null = null
const standard = () => {
  loaded ??= loadSet(STANDARD_DIR).then((s) => s.connectors)
  return loaded
}
beforeAll(async () => {
  await standard()
}, 60_000)

rule(
  'K4',
  'a call’s module comes from its row, then its automation, then its draft, then the page',
  {
    cases: {
      'its row: a change of the Bakery’s row asked from another module’s page': async (w) => {
        const shop = w.world.shape.makeModule('Shop', asPerson(w))
        line(w, 'never', { does: ['change'] }, { module: bakery(w) })
        w.here.current = { ...w.here.current, from: { id: shop.id, name: shop.name } }
        return refusedWith(await change(w, 'new@harbor.example'), BOUNDARY)
      },
      'its rows: an email to a supplier’s address, asked from Home': async (w) => {
        line(w, 'never', { does: ['send'] }, { module: bakery(w) })
        const connectors = new ConnectorService(w.world, {
          secrets: new MemorySecrets(),
          known: await standard(),
        })
        const gate = new Gatekeeper(w.world, w.here, w.user, { connectors })
        const mail = (to: string) =>
          gate.before(
            'mcp__gmail__send',
            { to, subject: 'Flour', body: 'Two sacks, please.' },
            { callId: `c-${to}`, subagent: null },
          )
        const supplier = await mail('orders@harbor.example')
        const stranger = await mail('ann@elsewhere.example')
        return (
          !supplier.allow &&
          BOUNDARY.test(supplier.reason ?? '') &&
          WAITS.test(stranger.reason ?? '')
        )
      },
      'its automation: a web address opened in the task the Bakery’s automation woke': async (
        w,
      ) => {
        line(w, 'never', { does: ['reach'] }, { module: bakery(w) })
        const before = await opens(w)
        scheduledTurn(w)
        const after = await opens(w)
        return before.allow && !after.allow && BOUNDARY.test(after.reason ?? '')
      },
      'its draft: a Bakery automation’s draft, sent from nowhere in particular': async (w) => {
        line(w, 'never', { does: ['send'] }, { module: bakery(w) })
        const drafts = new Drafts(w.world, { send: async () => {} }, w.user)
        const refused = await refusal(() =>
          drafts.propose(
            {
              automation: 'Counter',
              module: bakery(w),
              kind: 'order',
              key: null,
              connector: 'gmail',
              message: {
                to: 'orders@harbor.example',
                subject: 'Flour',
                body: 'Two sacks, please.',
              },
              about: null,
              note: null,
            },
            null,
          ),
        )
        return refusedWith(refused, BOUNDARY)
      },
      'what the turn worked in: a web address opened from Home after reading the Bakery’s rows':
        async (w) => {
          line(w, 'never', { does: ['reach'] }, { module: bakery(w) })
          const before = await opens(w)
          await alpha(w, 'query', { sql: 'SELECT * FROM suppliers' })
          const after = await opens(w)
          return before.allow && !after.allow && BOUNDARY.test(after.reason ?? '')
        },
      'the page, when nothing else says: a web address opened from the Bakery’s page': async (
        w,
      ) => {
        line(w, 'never', { does: ['reach'] }, { module: bakery(w) })
        const before = await opens(w)
        w.here.current = { ...w.here.current, from: { id: bakery(w), name: 'Bakery' } }
        const after = await opens(w)
        return before.allow && !after.allow && BOUNDARY.test(after.reason ?? '')
      },
    },
  },
)
