// Memory step 2, saving (no model): a fact that changes replaces the old one, kept and read by
// nothing; a fact that ends has its last day; the closest memories come back on a save; and the
// walls on an agent's words: no secret, no order, no "next week".
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { revert } from '../records/revert.ts'
import { bringBack, expire } from '../records/trash.ts'
import { World } from '../world.ts'
import { agentSaveWalls, orderIn, relativeDay, secretIn } from './memory-walls.ts'

let home: string
let world: World
const today = () => world.memories.today()
const save = (over = {}) =>
  world.memories.save({
    learnedBy: 'a1',
    user: null,
    text: 'Acme signs annual contracts',
    essential: false,
    origin: 'agent',
    saidBy: 'u_1',
    turn: null,
    ...over,
  })
const texts = (list: { text: string }[]) => list.map((m) => m.text)
const reader = { agent: 'a2', user: 'u_1' }

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-memory-'))
  world = await World.open(home)
})
afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

describe('a fact that changes', () => {
  it('takes the old one’s place: the old one is kept, replaced, and read by nothing', () => {
    const old = save()
    const m = save({ learnedBy: 'a2', text: 'Acme signs monthly contracts', replaces: old.id })
    expect(world.memories.get(old.id)?.replacedBy).toBe(m.id)
    expect(texts(world.memories.list(reader))).toEqual(['Acme signs monthly contracts'])
    expect(texts(world.memories.search(reader, '"annual"', 5))).toEqual([])
    expect(texts(world.memories.past('u_1').replaced)).toEqual(['Acme signs annual contracts'])
    // the old words may come back as a new memory: the replaced one no longer holds them
    expect(save().id).not.toBe(old.id)
  })

  it('replaces only one of the same whose, and only once', () => {
    const old = save()
    expect(() => save({ user: 'u_1', text: 'Mine now', replaces: old.id })).toThrow(/firm’s/)
    save({ text: 'Acme signs monthly contracts', replaces: old.id })
    expect(() => save({ text: 'Acme signs weekly', replaces: old.id })).toThrow(/replaced already/)
    expect(() => world.memories.forget(old.id, { agent: 'a1' })).toThrow(/replaced already/)
  })

  it('answers a save with the closest memories this reader may read, not the same words again', () => {
    save()
    save({ text: 'Acme’s owner only takes calls' })
    save({ user: 'u_2', text: 'Acme is my favourite client' })
    const near = world.memories.near(
      reader,
      { text: 'Acme only signs yearly contracts', user: null, onlyAgent: null },
      3,
    )
    expect(texts(near)).toEqual(['Acme signs annual contracts', 'Acme’s owner only takes calls'])
    const again = { text: 'Acme signs annual contracts', user: null, onlyAgent: null }
    expect(texts(world.memories.near(reader, again, 3))).toEqual(['Acme’s owner only takes calls'])
  })
})

describe('a fact that ends', () => {
  it('has a last day to come, as a day', () => {
    expect(() => save({ until: 'next week' })).toThrow(/written 2026-12-13/)
    expect(() => save({ until: '2001-01-01' })).toThrow(/has passed/)
  })

  it('is read through its last day, and after it has ended, kept and read by nothing', () => {
    save({ text: 'Sam is away 7 to 13 December', until: today(), essential: true })
    expect(texts(world.memories.essentials(reader, 8192))).toEqual(['Sam is away 7 to 13 December'])
    world.daysOn = 1
    expect(world.memories.list(reader)).toEqual([])
    expect(world.memories.essentials(reader, 8192)).toEqual([])
    expect(world.memories.search(reader, '"sam"', 5)).toEqual([])
    expect(texts(world.memories.past('u_1').ended)).toEqual(['Sam is away 7 to 13 December'])
    // the same words again hold again
    save({ text: 'Sam is away 7 to 13 December' })
    expect(texts(world.memories.list(reader))).toEqual(['Sam is away 7 to 13 December'])
  })

  it('takes a last day from a person, or loses it', () => {
    const m = save()
    expect(world.memories.edit(m.id, 'u_1', { until: today() }).until).toBe(today())
    expect(world.memories.edit(m.id, 'u_1', { until: null }).until).toBeNull()
    expect(() => world.memories.edit(m.id, 'u_1', { until: '2001-01-01' })).toThrow(/has passed/)
  })
})

describe('the walls on an agent’s words', () => {
  it('refuses words that mean another day later, and passes a name with a capital', () => {
    expect(relativeDay('Sam is away next week')).toBe('next week')
    expect(relativeDay('Acme signed two years ago')).toBe('ago')
    expect(relativeDay('Dana is out this Friday')).toBe('this Friday')
    expect(relativeDay('Today’s Bakery closes at 5')).toBe('Today')
    expect(relativeDay('The bakery called Today’s closes at 5')).toBeNull()
    expect(relativeDay('Sam is away 7 to 13 December 2026')).toBeNull()
    expect(() => agentSaveWalls('Sam is away next week', '2026-12-01')).toThrow(
      /Write the date, not “next week”: today is Tuesday, 1 December 2026/,
    )
  })

  it('keeps a secret out: a key, a password with its value, a card, a bank account', () => {
    expect(secretIn(`The key is sk-${'x'.repeat(24)}`)).toBe(true)
    expect(secretIn('The portal password is hunter2')).toBe(true)
    expect(secretIn('Card 4111 1111 1111 1111 for Acme')).toBe(true)
    expect(secretIn('Pays into GB82 WEST 1234 5698 7654 32')).toBe(true)
    expect(secretIn('Call Dana on +44 20 7946 0958')).toBe(false)
    expect(secretIn('Logins are kept in the firm’s password manager')).toBe(false)
  })

  it('points an order to How to work, and passes a fact that opens with a name', () => {
    expect(orderIn('Always copy Priya on deal emails')).toBe('always')
    expect(orderIn('Don’t email Acme before noon')).toBe("don't")
    expect(orderIn('Remember to send the NDA first')).toBe('remember to')
    expect(orderIn('Acme never signs monthly')).toBeNull()
    expect(() => agentSaveWalls('From now on, write deal notes in bullets', '2026-12-01')).toThrow(
      /How to work/,
    )
  })
})

describe('a fact about a row', () => {
  const alpha = { actor: { kind: 'alpha' as const } }
  const leads = (module = 'Sales', name = 'Leads') => {
    const m = world.shape.makeModule(module, alpha)
    const t = world.shape.makeTable(m.id, name, [{ name: 'Name', kind: 'text' }], alpha)
    const owner = world.owner('Kenil')
    const said = world.line({
      actor: { kind: 'person', id: owner.id },
      kind: 'said',
      words: 'Oat Mill',
      user: owner.id,
    })
    const [row] = world.records.add(
      t.id,
      [{ values: { Name: 'Oat Mill' }, provenance: { kind: 'stated' as const } }],
      { ...alpha, said: { message: said.id, user: owner.id } },
    ) as [string]
    return { t, row }
  }

  it('is read with its row, hidden while the row is in the trash, and back with it', () => {
    const { t, row } = leads()
    save({ text: 'The owner only takes calls', row })
    save({ text: 'Acme signs annual contracts' })
    expect(texts(world.memories.onRow(row, reader))).toEqual(['The owner only takes calls'])
    expect(world.memories.countOn([row, 'r_none'], reader)).toEqual(new Map([[row, 1]]))
    world.records.remove(t.id, [row], alpha)
    expect(texts(world.memories.list(reader))).toEqual(['Acme signs annual contracts'])
    expect(world.memories.search(reader, '"calls"', 5)).toEqual([])
    bringBack(world.records, [row])
    expect(texts(world.memories.onRow(row, reader))).toEqual(['The owner only takes calls'])
  })

  it('goes for good with its row, from the trash or with its table', () => {
    const { t, row } = leads()
    save({ text: 'The owner only takes calls', row })
    world.records.remove(t.id, [row], alpha)
    expect(expire(world.records, 0, new Date(Date.now() + 60_000))).toBe(1)
    expect(world.db.prepare('SELECT count(*) AS n FROM agent_memories').get()).toEqual({ n: 0 })
    const again = leads('Deals', 'Targets')
    save({ text: 'The owner only takes calls', row: again.row })
    world.shape.removeTable(again.t.id, alpha)
    expect(world.db.prepare('SELECT count(*) AS n FROM agent_memories').get()).toEqual({ n: 0 })
  })
})

describe('a memory’s history', () => {
  const person = { actor: { kind: 'person' as const, id: 'u_1' }, user: 'u_1' }
  const firm = { agent: 'a2', user: 'u_1' }

  it('puts a person’s change and a delete back from their lines in Logs', () => {
    const m = save()
    world.memories.edit(m.id, 'u_1', { text: 'Acme signs two-year contracts' })
    world.memories.told('u_1', m, 'changed')
    const changed = world.lines({ kinds: ['memory_changed'] }).at(-1)?.id as number
    const bolt = save({ text: 'Bolt pays on the 10th' })
    world.memories.forget(bolt.id, { user: 'u_1' })
    world.memories.told('u_1', bolt, 'deleted')
    const deleted = world.lines({ kinds: ['memory_changed'] }).at(-1)?.id as number
    expect(revert(world.records, { line: deleted }, person, 'the delete').words).toBe(
      'A memory goes back as it was.',
    )
    revert(world.records, { line: changed }, person, 'the change')
    expect(texts(world.memories.list(firm)).sort()).toEqual([
      'Acme signs annual contracts',
      'Bolt pays on the 10th',
    ])
    // a revert reverted: the change again
    const back = world.lines({ kinds: ['reverted'] }).at(-1)?.id as number
    revert(world.records, { line: back }, person, 'the revert')
    expect(texts(world.memories.list(firm)).sort()).toEqual([
      'Acme signs two-year contracts',
      'Bolt pays on the 10th',
    ])
  })

  it('takes back what a turn noted, bringing back what it replaced', () => {
    const old = save()
    const said = world.line({ actor: { kind: 'person', id: 'u_1' }, kind: 'said', words: 'x' })
    const turn = String(said.id)
    save({ text: 'Acme signs monthly contracts', replaces: old.id })
    world.line({
      actor: { kind: 'alpha', id: 'a1' },
      kind: 'noted',
      words: 'Noted for everyone: Acme signs monthly contracts',
      data: { memories: world.memories.changed },
      user: 'u_1',
      turn,
    })
    const undone = revert(world.records, { turn }, person, 'the turn')
    expect(undone.words).toBe('A memory is forgotten and a memory goes back as it was.')
    expect(texts(world.memories.list(firm))).toEqual(['Acme signs annual contracts'])
  })

  it('leaves a memory changed since as it is', () => {
    const m = save()
    world.memories.edit(m.id, 'u_1', { text: 'Acme signs two-year contracts' })
    world.memories.told('u_1', m, 'changed')
    const line = world.lines({ kinds: ['memory_changed'] }).at(-1)?.id as number
    world.memories.edit(m.id, 'u_1', { text: 'Acme signs weekly contracts' })
    expect(() => revert(world.records, { line }, person, 'the change')).toThrow(/changed since/)
  })
})
