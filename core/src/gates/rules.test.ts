// Boundaries: an approved Never refuses on every path, quoting itself; an approved May lets through
// only what it covers; only the person approves; what Alpha noticed is followed where little is at
// stake and only said where much is; a line switched off is kept, and holds again switched on.
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { exportedThrough } from '../engine/gate.ts'
import { worldTools } from '../engine/tools/index.ts'
import { Drafts } from '../modules/drafts.ts'
import { reach } from '../modules/runs/reach.ts'
import type { AutomationRunner } from '../modules/runs/runner.ts'
import { Refused } from '../world/kinds.ts'
import type { RuleSpec } from '../world/rules.ts'
import { SAVE_RULE } from '../world/rules.ts'
import { World } from '../world/world.ts'
import { decide, type GateInput } from './gates.ts'

const alpha = { kind: 'alpha' as const }
let home: string
let world: World
let person: { actor: { kind: 'person'; id: string }; user: string }

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-rules-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  const owner = world.owner('Kenil')
  person = { actor: { kind: 'person', id: owner.id }, user: owner.id }
})
afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

const send = (to: string): GateInput => ({
  call: { tool: 'gmail.send', input: { to, subject: 'CIM', body: 'Here it is' } },
  effect: 'outward',
  preview: `Send the CIM to ${to}?`,
  actor: alpha,
  user: person.user,
})

const places = { module: null, agent: null, user: null, automation: null }

const outside = (side: 'may' | 'never' = 'never'): RuleSpec => ({
  side,
  ...places,
  covers:
    side === 'never'
      ? { does: ['send'], to: { outside: ['avilo.com'] } }
      : { does: ['send'], to: { inside: ['avilo.com'] } },
  said: 'never email anyone outside the firm',
})

describe('a boundary', () => {
  it('is said in code’s own words, and plain words are not a boundary', () => {
    expect(world.rules.describe(outside())).toBe(
      'Alpha never sends to an address outside avilo.com, anywhere in Alpha.',
    )
    const m = world.shape.makeModule('DealPilot', { actor: alpha })
    const deals = world.shape.makeTable(m.id, 'Deals', [{ name: 'Name', kind: 'text' }], {
      actor: alpha,
    })
    expect(
      world.rules.describe({
        ...places,
        side: 'never',
        module: m.id,
        covers: { does: ['remove'], tables: [deals.id] },
      }),
    ).toBe('Alpha never deletes rows in Deals in DealPilot.')
    // a list's heading says the rest: what it is about alone, email said as email
    const send = {
      ...places,
      side: 'may' as const,
      user: person.user,
      covers: {
        does: ['send' as const],
        through: ['gmail.send', 'outlook.send'],
        to: { addresses: ['sam@example.com'] },
      },
    }
    expect(world.rules.act(send)).toEqual([
      { text: 'Send email to ', bold: false },
      { text: 'sam@example.com', bold: true },
    ])
    expect(world.rules.describe(send)).toBe(
      'Alpha may send email to sam@example.com for Kenil without asking.',
    )
    // in parts for Permissions' list: what differs from rule to rule in bold, today's names
    world.shape.rename({ table: deals.id }, 'Listings', { actor: alpha })
    expect(
      world.rules.parts({
        ...places,
        side: 'never',
        module: m.id,
        covers: { does: ['remove', 'send'], tables: [deals.id], to: { outside: ['avilo.com'] } },
      }),
    ).toEqual([
      { text: 'Alpha never deletes rows in ', bold: false },
      { text: 'Listings', bold: true },
      { text: ' or sends to an address outside ', bold: false },
      { text: 'avilo.com', bold: true },
      { text: ' in ', bold: false },
      { text: 'DealPilot', bold: true },
      { text: '.', bold: false },
    ])
    expect(
      world.rules.describe({
        ...places,
        side: 'may',
        agent: 'chief',
        covers: { does: ['send'], through: ['gmail'] },
      }),
    ).toBe('Chief of staff may send anything through Gmail without asking.')
    expect(
      world.rules.describe({
        ...places,
        side: 'ask',
        user: person.user,
        covers: { does: ['remove'], onItsOwn: true },
      }),
    ).toBe('Alpha asks you before deleting on its own for Kenil.')
    expect(() => world.rules.check({ ...outside(), covers: { does: [] } })).toThrow(
      /not a boundary; keep them in the module’s notes/,
    )
    // Ask first never holds up a plain read
    expect(() =>
      world.rules.check({ ...outside(), side: 'ask', covers: { does: ['read'] } }),
    ).toThrow(/never a plain read/)
    expect(
      world.rules.check({ ...outside(), side: 'ask', covers: { does: ['read', 'send'] } }).covers
        .does,
    ).toEqual(['send'])
    expect(() =>
      world.rules.check({
        ...outside(),
        covers: { does: ['send'], to: { addresses: ['*@example.com'] } },
      }),
    ).toThrow(/not one whole address/)
    expect(
      world.rules.check({
        ...outside(),
        covers: { does: ['send'], to: { inside: ['@example.com'] } },
      }).covers.to,
    ).toEqual({ inside: ['example.com'] })
  })

  it('is made only by the person: the tool opens a Save card, and the model can’t approve', async () => {
    const tools = worldTools(world, {
      current: { user: world.owner(), turn: '1', said: null, message: null },
      fromSubagent: false,
      touched: new Set(),
      afterTurn: [],
    })
    const tool = tools.find((t) => t.name === 'rule')
    const out = await tool?.handler({
      side: 'never',
      does: ['send'],
      to_outside: ['avilo.com'],
      words: 'never email anyone outside the firm',
    })
    expect(out?.content[0]).toMatchObject({ text: expect.stringMatching(/^Asked on a card/) })
    expect(world.rules.list()).toEqual([])
    // a newer wording in the same turn replaces the waiting card
    await tool?.handler({
      side: 'never',
      does: ['send'],
      to_outside: ['avilo.com'],
      words: 'never email anyone outside the firm',
    })
    expect(world.cards.waiting()).toHaveLength(1)
    const [card] = world.cards.waiting()
    expect(card?.words).toBe(
      'Save this boundary? Alpha never sends to an address outside avilo.com, anywhere in Alpha.',
    )
    expect(card?.call?.tool).toBe(SAVE_RULE)
    expect(() => world.rules.save(card?.call?.input as RuleSpec, { actor: alpha })).toThrow(Refused)
    const r = world.rules.save(card?.call?.input as RuleSpec, { ...person, card: card?.id ?? null })
    expect(r).toMatchObject({
      kind: 'approved',
      side: 'never',
      said: 'never email anyone outside the firm',
    })
    expect(world.rules.inForce().everyone).toEqual([r.words])
  })
})

describe('an approved Never', () => {
  it('refuses a send outside, quoting itself, with no card; a send inside still asks', () => {
    world.rules.save(outside(), person)
    const no = decide(world, send('bob@gmail.com'))
    expect(no).toMatchObject({ pass: false, card: null })
    if (no.pass) return
    expect(no.reason).toMatch(
      /^Refused by the person's boundary: “Alpha never sends to an address outside avilo.com, anywhere in Alpha.”/,
    )
    expect(world.cards.waiting()).toEqual([])
    expect(world.lines({ kinds: ['refused'] }).at(-1)?.words).toBe(
      'Refused: Send the CIM to bob@gmail.com. Your boundary: Alpha never sends to an address outside avilo.com, anywhere in Alpha.',
    )
    const inside = decide(world, send('amy@avilo.com'))
    expect(inside.pass).toBe(false)
    if (!inside.pass) expect(inside.card?.state).toBe('waiting')
    // a send to the firm and outside at once is still outside
    expect(decide(world, send('amy@avilo.com, bob@gmail.com'))).toMatchObject({ card: null })
  })

  it('on addresses at a domain covers a send with any one of them; a May needs every one', () => {
    world.rules.save(
      {
        ...places,
        side: 'never',
        covers: { does: ['send'], to: { inside: ['example.com'] } },
        said: null,
      },
      person,
    )
    expect(world.rules.list()[0]?.words).toBe(
      'Alpha never sends to addresses at example.com, anywhere in Alpha.',
    )
    expect(decide(world, send('ann@example.com, bob@gmail.com'))).toMatchObject({ card: null })
    expect(decide(world, send('bob@gmail.com')).pass).toBe(false)
    world.rules.save(outside('may'), person)
    expect(decide(world, send('amy@avilo.com, bob@gmail.com'))).toMatchObject({
      card: expect.objectContaining({ state: 'waiting' }),
    })
  })

  it('refuses a removal even when the person asked for it, and holds nothing while switched off', () => {
    const m = world.shape.makeModule('DealPilot', { actor: alpha })
    const deals = world.shape.makeTable(m.id, 'Deals', [{ name: 'Name', kind: 'text' }], {
      actor: alpha,
    })
    const r = world.rules.save(
      {
        ...places,
        side: 'never',
        module: m.id,
        covers: { does: ['remove'], tables: [deals.id] },
        said: null,
      },
      person,
    )
    const removal: GateInput = {
      call: { tool: 'change', input: { table: 'Deals', remove: ['r_1'] } },
      effect: 'remove',
      preview: 'Remove a row from Deals?',
      actor: alpha,
      ownEntries: true,
      askedIn: 'remove the deal',
      message: 'remove the deal',
      module: m.id,
      table: deals.id,
    }
    expect(decide(world, removal)).toMatchObject({ pass: false, card: null })
    // elsewhere it does not reach
    expect(decide(world, { ...removal, table: null, module: null }).pass).toBe(true)
    expect(() => world.rules.switch(r.id, false, { actor: alpha })).toThrow(Refused)
    world.rules.switch(r.id, false, person)
    expect(decide(world, removal).pass).toBe(true)
    expect(world.rules.get(r.id)?.offAt).not.toBeNull()
    expect(world.rules.list().map((x) => x.id)).toEqual([r.id]) // kept
    world.rules.switch(r.id, true, person)
    expect(decide(world, removal)).toMatchObject({ pass: false, card: null })
    expect(world.lines({ kinds: ['rule_switched'] }).map((l) => l.words)).toEqual([
      `Switched off a boundary: ${r.words}`,
      `Switched on a boundary: ${r.words}`,
    ])
  })

  it('refuses an automation’s draft, and the person’s own Send of it', async () => {
    const owner = world.owner()
    const m = world.shape.makeModule('Desk', { actor: alpha })
    const sent: unknown[] = []
    const drafts = new Drafts(world, { send: async (_c, msg) => void sent.push(msg) }, owner)
    const draft = (to: string) => ({
      automation: 'Outreach',
      module: m.id,
      kind: 'quote request',
      key: null,
      connector: 'gmail',
      message: { to, subject: 'Quote', body: 'Could you quote it?' },
      about: null,
      note: null,
    })
    const waiting = await drafts.propose(draft('amy@avilo.com'), null)
    world.rules.save(outside(), person)
    await expect(drafts.propose(draft('bob@gmail.com'), null)).rejects.toThrow(
      /^Refused by the person's boundary/,
    )
    await expect(
      drafts.send(
        waiting.card as string,
        { to: 'bob@gmail.com', subject: 'Quote', body: 'Could you quote it?' },
        owner,
      ),
    ).rejects.toThrow(/^Refused by the person's boundary/)
    expect(sent).toEqual([])
  })

  it('closes a site to an automation’s reader even on its module’s list', () => {
    const m = world.shape.makeModule('DealPilot', { actor: alpha })
    mkdirSync(m.dir, { recursive: true })
    world.rules.save(
      {
        ...places,
        side: 'never',
        covers: { does: ['reach'], sites: ['crexi.com'] },
        said: null,
      },
      person,
    )
    const runner = { world } as unknown as AutomationRunner
    expect(() =>
      reach(runner, m, 'https://www.crexi.com/listings', 'run_1', { user: null, turn: null }),
    ).toThrow(/^Refused by the person's boundary: “Alpha never opens crexi.com/)
  })
})

describe('an approved May', () => {
  it('lets through only what it covers, counted', () => {
    const r = world.rules.save(outside('may'), person)
    expect(decide(world, send('amy@avilo.com')).pass).toBe(true)
    expect(world.rules.get(r.id)?.uses).toBe(1)
    expect(world.lines({ kinds: ['allowed'] }).at(-1)?.words).toBe(
      'Allowed by your boundary: Send the CIM to amy@avilo.com',
    )
    const bob = decide(world, send('bob@gmail.com'))
    expect(bob.pass).toBe(false)
    if (!bob.pass) expect(bob.card?.state).toBe('waiting')
  })
})

describe('an export', () => {
  it('is its own thing a boundary covers, named by the connection it reads', () => {
    const never = world.rules.save(
      { ...places, side: 'never', covers: { does: ['export'], through: ['ledger'] }, said: 'x' },
      person,
    )
    expect(world.rules.describe(never)).toBe(
      'Alpha never exports files through Ledger, anywhere in Alpha.',
    )
    const exporting = (tool: string): GateInput => ({
      call: { tool, input: {} },
      effect: 'write',
      preview: 'Export every customer?',
      actor: alpha,
      user: person.user,
    })
    expect(decide(world, exporting('ledger.export'))).toMatchObject({ pass: false, card: null })
    // another connection's export, a file the agent wrote, and a change through Ledger are not it
    expect(decide(world, exporting('books.export')).pass).toBe(true)
    expect(decide(world, exporting('export')).pass).toBe(true)
    expect(exportedThrough({ files: [{ sheets: [{ connector: 'mcp__Ledger__list' }] }] })).toEqual([
      'ledger.export',
    ])
    expect(exportedThrough({ files: [{ from: 'notes.md' }] })).toEqual(['export'])
  })
})

describe('what Alpha noticed', () => {
  it('is followed on a read, asked about on a change of the person’s rows, and only said on a send', () => {
    const m = world.shape.makeModule('Shop', { actor: alpha })
    const t = world.shape.makeTable(m.id, 'Orders', [{ name: 'Name', kind: 'text' }], {
      actor: alpha,
    })
    const line = world.line({ actor: person.actor, kind: 'said', words: 'leave orders alone' })
    const r = world.rules.infer(
      {
        ...places,
        side: 'never',
        covers: { does: ['read', 'change', 'send'] },
        said: null,
      },
      [line.id],
      { actor: alpha },
    )
    expect(r.kind).toBe('inferred')
    expect(world.rules.inForce().everyone).toEqual([])
    const read = decide(world, {
      call: { tool: 'query', input: {} },
      effect: 'read',
      preview: 'Read the orders?',
      actor: alpha,
      table: t.id,
    })
    expect(read).toMatchObject({ pass: false, card: null })
    if (!read.pass) expect(read.reason).toMatch(/^Not done: Alpha noticed/)
    const mine = decide(world, {
      call: { tool: 'change', input: { table: 'Orders' } },
      effect: 'write',
      preview: 'Change an order?',
      actor: alpha,
      ownEntries: true,
      table: t.id,
    })
    expect(mine.pass).toBe(false)
    if (!mine.pass)
      expect(mine.card).toMatchObject({ gate: 'noticed', options: ['Go ahead', 'Not now'] })
    const out = decide(world, send('bob@gmail.com'))
    expect(out.pass).toBe(false)
    if (!out.pass)
      expect(out.card?.restsOn).toContain(
        'Alpha noticed you may not want this: “Alpha never reads, changes or sends anything, anywhere in Alpha.”',
      )
    // approved, it is a wall like any other
    world.rules.approve(r.id, person)
    expect(decide(world, send('bob@gmail.com'))).toMatchObject({ pass: false, card: null })
    expect(() => world.rules.approve(r.id, { actor: alpha })).toThrow(Refused)
  })
})
