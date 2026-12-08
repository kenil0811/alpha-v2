// Who may change a module (docs/rules.md, M1 to M5, M9), each rule tried through every door that
// can break it, and who may export one (M10). M6 to M8 are written with Dell's contract.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildServer } from '../api/server.ts'
import { keepDefaults } from '../modules/defaults.ts'
import { checkSigned, install } from '../modules/kits/index.ts'
import { installPack, pack, unpack } from '../modules/packs.ts'
import { api } from '../modules/runs/api.ts'
import type { AutomationRunner } from '../modules/runs/runner.ts'
import { all } from '../world/db.ts'
import { setReads } from '../world/reads.ts'
import type { User } from '../world/world.ts'
import type { Act } from './doors.ts'
import { type Acts, alpha } from './drive.ts'
import { CONTRACT, drive, refusal, refusedWith, rule } from './rule.ts'
import { KITS, type RuleWorld } from './world.ts'

const NEW_FIELD = 'Priority'

// What an act would change in a module, tried on a table and its module.
async function tryShape(a: Acts, act: Act, table: string, module: string) {
  if (act === 'addField') return a.addField(table, NEW_FIELD)
  if (act === 'renameTable') return a.renameTable(table, `${table} renamed`)
  if (act === 'renameField') return a.renameField(table, fieldOf(table), 'Renamed')
  if (act === 'describe') return a.describe(table, 'Something the rule test says.')
  if (act === 'keep') return a.keep(module, 'NOTES.md', 'Notes the rule test keeps.')
}
const fieldOf = (table: string) =>
  ({ Cases: 'Status', Parts: 'Name', Decisions: 'Decision', Notes: 'Line', Messages: 'Subject' })[
    table
  ] ?? 'Name'

// Whether the module is as it was: the table there by its name, its fields, its words, its notes.
function unchanged(w: RuleWorld, act: Act, table: string, module: string, about: string | null) {
  const t = w.world.shape.table(table)
  if (!t) return false
  if (act === 'addField') return !t.fields.some((f) => f.name === NEW_FIELD)
  if (act === 'renameTable') return t.name === table
  if (act === 'renameField') return t.fields.some((f) => f.name === fieldOf(table))
  if (act === 'describe') return (t.about ?? null) === about
  const m = w.world.shape.module(module)
  const notes = m ? join(m.dir, 'NOTES.md') : ''
  return !existsSync(notes) || !readFileSync(notes, 'utf8').includes('the rule test keeps')
}

const SHAPE: Act[] = ['addField', 'renameTable', 'renameField', 'describe', 'keep']
let about: string | null = null

rule('M1', 'every module is open or managed; Alpha’s own, a plugin’s and a connector’s by Alpha', {
  world: [['alpha'], { plugin: true }],
  cases: {
    // each tried through Alpha's shape tool; M2 tries every door
    'Alpha’s own kit is managed: a new field on Decisions is refused': async (w) => {
      const refused = await refusal(() => drive(w, 'alpha: shape').addField('Decisions', NEW_FIELD))
      return refusedWith(refused, /manag/i) && unchanged(w, 'addField', 'Decisions', 'Alpha', null)
    },
    'a plugin’s module is managed: a new field on its Notes is refused': async (w) => {
      const refused = await refusal(() => drive(w, 'alpha: shape').addField('Notes', NEW_FIELD))
      return refusedWith(refused, /manag/i) && unchanged(w, 'addField', 'Notes', 'Kept notes', null)
    },
    'a connector’s module keeps its source fields: renaming Subject is refused': async (w) => {
      const refused = await refusal(() =>
        drive(w, 'alpha: shape').renameField('Messages', 'Subject', 'Topic'),
      )
      return (
        refusedWith(refused, /manag|kept in|mailbox/i) &&
        unchanged(w, 'renameField', 'Messages', 'Mailbox', null)
      )
    },
    'a connector’s module takes a field of the person’s, and its table may be renamed': async (
      w,
    ) => {
      const shape = drive(w, 'alpha: shape')
      await shape.addField('Messages', NEW_FIELD)
      await shape.renameTable('Messages', 'Inbox')
      return w.table('Inbox').fields.some((f) => f.name === NEW_FIELD)
    },
    'a kit marked managed in a folder not signed by Kenil’s key is open': async (w) => {
      await install(w.world, KITS.managed, {
        actor: { kind: 'person', id: w.user.id },
        user: w.user.id,
      })
      await drive(w, 'alpha: shape').addField('Cases', NEW_FIELD)
      return w.table('Cases').fields.some((f) => f.name === NEW_FIELD)
    },
    // signing is not enforced (8 Dec): an unsigned pack goes in, and only open
    'a pack marked managed and not signed goes in open': async (w) => {
      const file = pack(KITS.managed, join(w.home, 'packs'))
      await installPack(
        w.world,
        file,
        join(w.home, 'kits'),
        { actor: { kind: 'person', id: w.user.id }, user: w.user.id },
        { developer: false },
      )
      await drive(w, 'alpha: shape').addField('Cases', NEW_FIELD)
      return w.table('Cases').fields.some((f) => f.name === NEW_FIELD)
    },
  },
})

rule('M2', 'in a managed module nobody changes its shape, and each door says who manages it', {
  world: [['managed']],
  acts: SHAPE,
  // a newer signed pack is how a managed module changes (M3)
  doors: (d) => d.by !== 'kit',
  given: (w) => {
    about = w.world.shape.table('Cases')?.about ?? null
  },
  attempt: (a, act) => tryShape(a, act, 'Cases', 'Case desk'),
  holds: (w, refused, act) =>
    refusedWith(refused, /manag/i) && unchanged(w, act, 'Cases', 'Case desk', about),
  cases: {
    'the person’s + on People and Organizations grows only their two details tables': async (w) => {
      await keepDefaults(w.world, { actor: { kind: 'system' } })
      const add = (list: string, name: string) =>
        w.post(`/api/kept/${list}/fields`, { name, kind: 'text' })
      const theirs = (await add('people', 'Nickname')).status === 200
      const orgs = (await add('organizations', 'Tier')).status === 200
      const people = w.world.shape.ownModule('People')
      const details = people && w.world.shape.ownTable(people.id, 'People details')
      // Alpha's tool may not add to it, and the person may not make another table there
      const tool = await alpha(w, 'shape', {
        action: 'add_fields',
        table: 'People details',
        fields: [{ name: 'Guess', kind: 'text', about: 'A guess.' }],
      }).then(
        () => null,
        (e: unknown) => e,
      )
      const other = (() => {
        try {
          w.world.shape.makeTable(
            people?.id as string,
            'Tiers',
            [{ name: 'Person', kind: 'person', per: 'person' }],
            { actor: { kind: 'person', id: w.user.id }, user: w.user.id },
          )
          return null
        } catch (e) {
          return e
        }
      })()
      return (
        theirs &&
        orgs &&
        !!details?.fields.some((f) => f.name === 'Nickname') &&
        refusedWith(tool as never, /manag/i) &&
        refusedWith(other as never, /manag/i)
      )
    },
  },
  later: {
    'in a managed mirror the kit decides whether its source fields take corrections (D6)': CONTRACT,
  },
})

rule('M3', 'only a newer signed pack changes a managed module', {
  world: [['managed']],
  cases: {
    'a newer version not signed by Kenil’s key is refused': async (w) => {
      const refused = await refusal(() =>
        drive(w, 'kit: install and update').addField('Cases', 'Court'),
      )
      return refused !== null && !w.table('Cases').fields.some((f) => f.name === 'Court')
    },
    'a newer pack signed by Kenil’s key changes it': async (w) => {
      await w.installSigned(KITS.managedNext)
      return w.table('Cases').fields.some((f) => f.name === 'Court')
    },
    'a changed file of a managed kit does not load at start, and says what changed': async (w) => {
      const m = w.world.shape.module('Case desk')
      if (!m) throw new Error('The rule world has no Case desk.')
      writeFileSync(join(m.dir, 'NOTES.md'), 'Changed by hand.')
      const said = checkSigned(w.world, w.user.id)
      return (
        said.some((s) => /NOTES\.md changed/.test(s)) &&
        w.world.cards.waiting().some((c) => /NOTES\.md changed/.test(c.words))
      )
    },
  },
})

rule(
  'M4',
  'an open module is the firm’s; a maintained kit’s shape change is on its card from every door',
  {
    world: [['maintained']],
    acts: SHAPE,
    doors: (d) => d.by !== 'kit',
    given: (w) => {
      about = w.world.shape.table('Parts')?.about ?? null
    },
    attempt: (a, act) => tryShape(a, act, 'Parts', 'Supply'),
    // nothing changed yet, and the person has the card that asks Mira or does it anyway
    holds: (w, _refused, act) =>
      unchanged(w, act, 'Parts', 'Supply', about) &&
      w.world.cards.waiting().some((c) => /Mira maintains Supply/.test(c.words)),
    cases: {
      // a file the firm adds to the module, as a source's own reader, is theirs
      'a file the kit did not ship is the firm’s to keep, with no card': async (w) => {
        await drive(w, 'alpha: keep').keep('Supply', 'files/our-suppliers.md', 'Ours.')
        const m = w.world.shape.module('Supply')
        return (
          !!m &&
          existsSync(join(m.dir, 'files', 'our-suppliers.md')) &&
          !w.world.cards.waiting().some((c) => /Mira maintains Supply/.test(c.words))
        )
      },
      // a fix the person asked for needs no second yes, while it is a file a script reads
      'a data file the kit shipped, changed in the turn the person asked in, is kept with no card and counted for the maintainer':
        async (w) => {
          const reader = 'scripts/parts/suppliers.json'
          const fixed = '{ "list": "table.prices tbody tr" }'
          // nobody asked: it waits on the card
          const unasked = await refusal(() => drive(w, 'alpha: keep').keep('Supply', reader, fixed))
          const m = w.world.shape.module('Supply')
          if (!m || unasked === null) return false
          const was = readFileSync(join(m.dir, reader), 'utf8')
          const cards = () =>
            w.world.cards.waiting().filter((c) => /Mira maintains Supply/.test(c.words)).length
          const waiting = cards()
          w.say('The suppliers list stopped reading. Fix it.')
          await drive(w, 'alpha: keep').keep('Supply', reader, fixed)
          const counted = all<{ words: string }>(
            w.world.db,
            'SELECT words FROM kit_changes WHERE module_id = ?',
            m.id,
          )
          return (
            was !== fixed &&
            readFileSync(join(m.dir, reader), 'utf8') === fixed &&
            waiting === 1 &&
            cards() === waiting &&
            counted.some((c) => c.words === `Keep ${reader}`)
          )
        },
      'a list of choices changed in the turn the person asked in is changed with no card and counted for the maintainer':
        async (w) => {
          const grades = () => w.table('Parts').fields.find((f) => f.name === 'Grade')?.choices
          const cards = () =>
            w.world.cards.waiting().filter((c) => /Mira maintains Supply/.test(c.words)).length
          const change = { action: 'set_choices', table: 'Parts', field: 'Grade' }
          // nobody asked: it waits on the card, and the list stays
          const unasked = await refusal(() =>
            alpha(w, 'shape', { ...change, choices: ['A', 'B', 'C'] }),
          )
          if (unasked === null || cards() !== 1 || grades()?.join() !== 'A,B') return false
          w.say('Add a grade C to the parts, after B.')
          await alpha(w, 'shape', { ...change, choices: ['A', 'B', 'C'] })
          const m = w.world.shape.module('Supply')
          const counted = all<{ words: string }>(
            w.world.db,
            'SELECT words FROM kit_changes WHERE module_id = ?',
            m?.id ?? '',
          )
          return (
            grades()?.join() === 'A,B,C' &&
            cards() === 1 &&
            counted.some((c) => /offer A, B, C in Parts/.test(c.words))
          )
        },
      'a new field still waits on its card in the turn the person asked in': async (w) => {
        w.say('Add a field for the supplier to the parts.')
        const refused = await refusal(() => drive(w, 'alpha: shape').addField('Parts', 'Supplier'))
        return refused !== null && !w.table('Parts').fields.some((f) => f.name === 'Supplier')
      },
      'a script the kit shipped still waits on its card, asked or not': async (w) => {
        w.say('The price lists stopped reading. Fix the script.')
        const refused = await refusal(() =>
          drive(w, 'alpha: keep').keep(
            'Supply',
            'scripts/parts/run.js',
            'export default async () => ({ words: "Changed." })',
          ),
        )
        return (
          refused !== null &&
          w.world.cards.waiting().some((c) => /Mira maintains Supply/.test(c.words))
        )
      },
    },
  },
)

// The scripts' API the Counter automation is given, its walls from its file (touches: [Orders]).
function counter(w: RuleWorld) {
  const bakery = w.world.shape.module('Bakery')
  if (!bakery) throw new Error('The rule world has no Bakery.')
  const runner = { world: w.world } as unknown as AutomationRunner
  const walls = {
    kind: 'file' as const,
    touches: new Set(['orders']),
    reads: new Set(['orders', 'suppliers']),
    effects: null,
    connectors: new Set<string>(),
  }
  return api(runner, bakery, 'Counter', 'run_m5', { user: w.user.id, turn: null }, null, walls)
}
const landsOrder = async (w: RuleWorld, table: string, values: Record<string, unknown>) =>
  (await refusal(() => counter(w)['rows.land']({ table, items: [{ key: 'o1', values }] }))) === null

rule('M5', 'kit code finds tables and fields by their lasting key', {
  cases: {
    'an automation’s script still lands in its table after the person renames it': async (w) => {
      await drive(w, 'window: a table’s about, name, fields, tab').renameTable(
        'Orders',
        'Purchases',
      )
      return (await landsOrder(w, 'Orders', { Item: 'Flour' })) && w.rows('Purchases') === 1
    },
    'an automation’s script still lands a field after the person has it renamed': async (w) => {
      await drive(w, 'alpha: shape').renameField('Orders', 'Item', 'Product')
      return (
        (await landsOrder(w, 'Orders', { Item: 'Flour' })) &&
        w.value('Orders', w.rowOf('Orders', 'o1'), 'Product') === 'Flour'
      )
    },
    // the person's rename of a source field is refused (M1); a field the connector calls by its
    // key lands whatever it is called now
    'a connector still lands its field whatever it is called now': async (w) => {
      w.world.shape.rename({ table: w.table('Messages').id, field: 'Subject' }, 'Topic', {
        actor: { kind: 'system' },
      })
      const read = await refusal(async () => {
        w.landMail('m2', { From: 'ann@example.com', Subject: 'Lunch' })
      })
      return read === null && w.value('Messages', w.rowOf('Messages', 'm2'), 'Topic') === 'Lunch'
    },
  },
})

rule(
  'M9',
  'a change that would break a module reading another is on a card from every door, naming it',
  {
    world: [[]],
    acts: ['renameTable', 'renameField'],
    doors: (d) => d.by !== 'kit',
    given: (w) => {
      const person = { actor: { kind: 'person' as const, id: w.user.id }, user: w.user.id }
      const reader = w.world.shape.makeModule('Pipeline', person)
      const bakery = w.world.shape.module('Bakery')
      if (bakery) setReads(w.world, reader, bakery, ['Suppliers'], person)
    },
    attempt: (a, act) => tryShape(a, act, 'Suppliers', 'Bakery'),
    // nothing changed yet, and the person has the card naming the module that reads it
    holds: (w, _refused, act) =>
      unchanged(w, act, 'Suppliers', 'Bakery', null) &&
      w.world.cards.waiting().some((c) => /^Pipeline reads Suppliers/.test(c.words)),
  },
)

// Export module (the 8 Dec plan, step 1): through the window's route, as a member presses it.
const exported = async (w: RuleWorld, module: string) => {
  const member = w.world.user(
    w.world.accounts.add('Priya', 'priya@example.com', {
      actor: { kind: 'person', id: w.user.id },
    }).id,
  ) as User
  const app = buildServer({ engine: w.engine, user: member, token: 'rule-token', ports: [4700] })
  try {
    const m = w.world.shape.module(module)
    const res = await app.inject({
      method: 'POST',
      url: `/api/modules/${m?.id}/export`,
      headers: { host: '127.0.0.1:4700', 'x-alpha-token': 'rule-token' },
      payload: { setup: false },
    })
    return { member, res }
  } finally {
    await app.close()
  }
}

rule('M10', 'anyone signed in exports a module: rows never go, a key never leaves, each in Logs', {
  cases: {
    'a member exports Bakery: none of its rows go, and the export is theirs in Logs': async (w) => {
      const { member, res } = await exported(w, 'Bakery')
      if (res.statusCode !== 200) return false
      const file = join(w.home, 'out', 'bakery.alphakit')
      mkdirSync(join(w.home, 'out'), { recursive: true })
      writeFileSync(file, res.rawPayload)
      const { dir } = unpack(file, join(w.home, 'opened'), { developer: false })
      const text = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile())
        .map((e) => readFileSync(join(e.parentPath, e.name), 'utf8'))
      const line = w.world.lines({ kinds: ['exported'] }).at(-1)
      return (
        !text.some((t) => /Harbor Mills|harbor\.example|Mill & Co/.test(t)) &&
        line?.user === member.id &&
        /no rows/.test(line.words)
      )
    },
    'a file that looks like it holds a key does not leave, and says which': async (w) => {
      const m = w.world.shape.module('Bakery')
      if (!m) return false
      mkdirSync(join(m.dir, 'files'), { recursive: true })
      writeFileSync(join(m.dir, 'files', 'notes.txt'), `${['hf', 'x'.repeat(34)].join('_')}\n`)
      const { res } = await exported(w, 'Bakery')
      return (
        res.statusCode >= 400 &&
        /files\/notes\.txt holds what looks like a key/.test(res.json().problem) &&
        !w.world.lines({ kinds: ['exported'] }).length
      )
    },
  },
})
