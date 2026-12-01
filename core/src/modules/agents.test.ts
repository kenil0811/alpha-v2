// Agents as a row and a folder: made and changed through keep, its memory, and undoing a change to
// its instructions.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CHIEF } from '../world/agents/index.ts'
import { World } from '../world/world.ts'
import {
  builderId,
  INSTRUCTIONS,
  instructionsOf,
  keepAgent,
  keepAgentFile,
  removeAgent,
  undoAgentChange,
} from './agents.ts'
import { keepAlphaAgents } from './shipped.ts'

let home: string
let world: World
const ctx = { actor: { kind: 'alpha' as const }, user: 'u_1' }
const scout = {
  title: 'Finds deals',
  description: 'Ask it to find businesses for sale.',
  instructions: 'Look widely.',
}

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-agents-'))
  world = await World.open(home)
})
afterEach(() => {
  world.close()
  rmSync(home, { recursive: true, force: true })
})

describe('an agent', () => {
  it('is made with a title, a description and instructions, and only by the Chief of staff', async () => {
    await expect(keepAgent(world, 'Scout', { title: 'x' }, ctx, null)).rejects.toThrow(
      /needs a title/,
    )
    await keepAgent(world, 'Scout', scout, ctx, null)
    const a = world.agents.byName('scout')
    expect(a?.title).toBe('Finds deals')
    expect(instructionsOf(world, a?.id as string)).toBe('Look widely.')
    await expect(keepAgent(world, 'Other', scout, ctx, a?.id as string)).rejects.toThrow(
      /Only the Chief of staff makes/,
    )
    await expect(keepAgent(world, 'Chief of staff', scout, ctx, null)).rejects.toThrow(
      /already has that name/,
    )
  })

  it('changes itself, and only the Chief of staff changes another', async () => {
    await keepAgent(world, 'Scout', scout, ctx, null)
    await keepAgent(world, 'Reader', scout, ctx, null)
    const a = world.agents.byName('Scout')?.id as string
    await keepAgent(world, 'Scout', { title: 'Finds more' }, ctx, a)
    expect(world.agents.get(a)?.title).toBe('Finds more')
    await expect(keepAgent(world, 'Reader', { title: 'y' }, ctx, a)).rejects.toThrow(
      /changes another/,
    )
  })

  it('refuses a model the config does not list', async () => {
    await expect(
      keepAgent(world, 'Scout', { ...scout, model: 'gpt-9' }, ctx, null),
    ).rejects.toThrow(/not a model an agent can use/)
  })

  it('can undo a change to its instructions', async () => {
    await keepAgent(world, 'Scout', scout, ctx, null)
    const a = world.agents.byName('Scout')?.id as string
    await keepAgent(world, 'Scout', { instructions: 'Look narrowly.' }, ctx, a)
    const line = world.lines({ kinds: ['agent_changed'] }).at(-1)
    expect(instructionsOf(world, a)).toBe('Look narrowly.')
    await undoAgentChange(world, a, line?.data.commit as string, INSTRUCTIONS, ctx)
    expect(instructionsOf(world, a)).toBe('Look widely.')
  })

  it('keeps a skill in its folder, with a name and a description', async () => {
    await keepAgent(world, 'Scout', scout, ctx, null)
    await expect(
      keepAgentFile(world, 'Scout', 'skills/a/SKILL.md', 'no front', ctx, null),
    ).rejects.toThrow(/needs front matter/)
    await expect(keepAgentFile(world, 'Scout', '../x', 'x', ctx, null)).rejects.toThrow(
      /keeps files under/,
    )
    const words = await keepAgentFile(
      world,
      'Scout',
      'skills/a/SKILL.md',
      '---\nname: a\ndescription: b\n---\nSteps',
      ctx,
      null,
    )
    expect(words).toMatch(/Kept skills\/a\/SKILL.md/)
  })

  it('goes, keeping what it learned and taking what only it read; the Chief of staff never goes', async () => {
    await keepAgent(world, 'Scout', scout, ctx, null)
    const a = world.agents.byName('Scout')?.id as string
    const learned = {
      learnedBy: a,
      user: null,
      essential: true,
      origin: 'agent' as const,
      saidBy: null,
      turn: null,
    }
    world.memories.save({ ...learned, text: 'They sign annual' })
    world.memories.save({ ...learned, text: 'The census is the second sheet', onlyAgent: a })
    removeAgent(world, a, ctx)
    expect(world.agents.get(a)).toBeUndefined()
    expect(world.memories.list({ agent: CHIEF, user: 'u_1' }).map((m) => m.text)).toEqual([
      'They sign annual',
    ])
    expect(world.memories.seen('u_1').map((m) => m.text)).toEqual(['They sign annual'])
    expect(() => removeAgent(world, CHIEF, ctx)).toThrow(/always here/)
  })
})

describe('what Alpha remembers', () => {
  const save = (over = {}) =>
    world.memories.save({
      learnedBy: 'a1',
      user: 'u_1',
      text: 'They sign annual',
      essential: false,
      origin: 'agent',
      saidBy: 'u_1',
      turn: null,
      ...over,
    })

  it('is one short fact, and the same fact twice is one, whichever agent learned it', () => {
    expect(() => save({ text: 'x'.repeat(501) })).toThrow(/one short fact/)
    const a = save()
    const b = save({ learnedBy: 'a2', text: '  they   SIGN annual ', essential: true })
    expect(b.id).toBe(a.id)
    expect(b.essential).toBe(true)
    expect(b.learnedBy).toBe('a1')
  })

  it('is read by every agent: the firm’s and this person’s, never another person’s', () => {
    save()
    save({ user: null, text: 'Dana approves' })
    save({ user: 'u_2', text: 'Likes it short' })
    for (const agent of ['a1', 'a2', CHIEF])
      expect(
        world.memories
          .list({ agent, user: 'u_1' })
          .map((m) => m.text)
          .sort(),
      ).toEqual(['Dana approves', 'They sign annual'])
    // a module's automation reads the firm's alone
    expect(world.memories.list({ agent: 'a2', user: null }).map((m) => m.text)).toEqual([
      'Dana approves',
    ])
  })

  it('keeps an agent’s own facts to that agent', () => {
    save({ text: 'The census is the second sheet', onlyAgent: 'a1' })
    expect(world.memories.list({ agent: 'a1', user: 'u_1' }).map((m) => m.text)).toEqual([
      'The census is the second sheet',
    ])
    expect(world.memories.list({ agent: 'a2', user: 'u_1' })).toEqual([])
    expect(world.memories.ofAgent('a1', 'u_1')).toHaveLength(1)
  })

  it('loads essentials within the budget, newest first, and finds the rest by search', () => {
    save({ text: 'Old essential', essential: true })
    save({ text: 'New essential', essential: true })
    save({ text: 'Searchable pricing fact' })
    const reader = { agent: 'a2', user: 'u_1' }
    expect(world.memories.essentials(reader, 13).map((m) => m.text)).toEqual(['New essential'])
    expect(world.memories.search(reader, '"pricing"', 5).map((m) => m.text)).toEqual([
      'Searchable pricing fact',
    ])
  })

  it('leaves what a person wrote alone, and an agent forgets only what it learned', () => {
    const m = save({ origin: 'person' })
    expect(() => world.memories.forget(m.id, { agent: 'a1' })).toThrow(/person wrote/)
    const e = save({ text: 'Agent wrote this' })
    expect(() => world.memories.forget(e.id, { agent: 'a2' })).toThrow(/Another agent/)
    world.memories.edit(e.id, 'u_1', { text: 'A person changed this' })
    expect(world.memories.get(e.id)?.origin).toBe('person')
    expect(world.memories.forget(m.id, { user: 'u_1' }).id).toBe(m.id)
  })

  it('is never another person’s to see or change', () => {
    const theirs = save({ user: 'u_2', text: 'Likes it short' })
    expect(() => world.memories.edit(theirs.id, 'u_1', { text: 'x' })).toThrow(/not there/)
    expect(() => world.memories.forget(theirs.id, { user: 'u_1' })).toThrow(/not there/)
    expect(world.memories.seen('u_1')).toEqual([])
  })

  it('keeps another person’s lines out of a search for this person', () => {
    const say = (user: string | null, words: string) =>
      world.line({ actor: { kind: 'person', id: user ?? 'x' }, kind: 'said', words, user })
    say('u_2', 'My daughter Mira starts school')
    say(null, 'The firm moved to Mira Street')
    const words = (user?: string | null) =>
      world
        .search('Mira', 20, user)
        .filter((h) => h.what === 'journal')
        .map((h) => h.words)
    expect(words('u_1')).toEqual(['The firm moved to Mira Street'])
    expect(words('u_2').sort()).toEqual([
      'My daughter Mira starts school',
      'The firm moved to Mira Street',
    ])
    expect(words(null)).toEqual(['The firm moved to Mira Street'])
  })

  it('moves between the firm and a person on their word', () => {
    const m = save()
    expect(world.memories.edit(m.id, 'u_1', { firm: true }).user).toBeNull()
    expect(world.memories.list({ agent: 'a9', user: 'u_2' }).map((x) => x.id)).toEqual([m.id])
  })
})

describe('the Module builder', () => {
  it('is Alpha’s own, kept from core/agents/ at every start, and stays deleted once deleted', async () => {
    const owner = world.owner('Kenil')
    const c = { actor: { kind: 'system' as const }, user: owner.id }
    expect(await keepAlphaAgents(world, c)).toEqual(['Module builder came with Alpha.'])
    const id = builderId(world) as string
    expect(world.agents.get(id)?.title).toBe('Builds new modules')
    expect(instructionsOf(world, id)).toMatch(/business case/)
    expect(await keepAlphaAgents(world, c)).toEqual([])
    removeAgent(world, id, ctx)
    expect(await keepAlphaAgents(world, c)).toEqual([])
    expect(builderId(world)).toBeNull()
  })
})
