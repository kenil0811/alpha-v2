// What Alpha remembers, as an agent saves, forgets and finds it (memory steps 1 and 2). Every save
// says whose it is, keeps secrets and orders out and names its days (memory-walls.ts), and answers
// with the closest memories the agent already has, so a fact that changes takes the old one's place
// (replaces) rather than sitting beside it. What a person wrote, an agent changes only on their
// Change it, on a card. Saved only when the turn finishes, so a turn that fails saves nothing, and
// a line in the conversation says so.
import { z } from 'zod'
import { config } from '../../config.ts'
import { CHIEF, CHIEF_CARD } from '../../world/agents/index.ts'
import type { Memory } from '../../world/agents/memory.ts'
import { agentSaveWalls } from '../../world/agents/memory-walls.ts'
import type { Card } from '../../world/cards.ts'
import { Refused } from '../../world/kinds.ts'
import { ftsQuery, type World } from '../../world/world.ts'
import type { ToolEntry } from '../registry.ts'
import type { Tooling } from './common.ts'
import { guard, ok, tool } from './common.ts'

// The card an agent opens to change what a person wrote: their Change it changes it, as theirs.
export const CHANGE_MEMORY = 'change_memory'
export const CHANGE_ANSWERS = { yes: 'Change it', no: 'Leave it' } as const

// The near matches a save is answered with.
const NEAR = 3

const agentName = (world: World, id: string) =>
  id === CHIEF ? CHIEF_CARD.name : (world.agents.get(id)?.name ?? 'an agent')

// A day a memory was noted or ends, as it reads: 12 Nov 2026.
const shortDay = (at: string) =>
  new Date(at.length === 10 ? `${at}T12:00:00Z` : at).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(at.length === 10 ? { timeZone: 'UTC' } : {}),
  })

// Its Noted line, saying whose it is ("Noted for everyone: …"), its last day, and what it replaced.
export function notedWords(world: World, m: Memory, replaced?: Memory | null): string {
  const whose = m.onlyAgent
    ? `for ${agentName(world, m.onlyAgent)}’s own work`
    : m.user
      ? 'for you'
      : 'for everyone'
  const until = m.until ? ` (until ${shortDay(m.until)})` : ''
  // its own words without their full stop, so what follows reads on
  const bare = (t: string) => t.replace(/[.\s]+$/, '')
  return `Noted ${whose}: ${bare(m.text)}${until}${replaced ? `, in place of: ${bare(replaced.text)}` : ''}`
}

// A person's Change it on that card: the new words theirs, the old ones kept, replaced.
export function changeFromCard(world: World, card: Card, user: string): void {
  const i = card.call?.input as {
    memory: string
    text: string
    essential: boolean
    until: string | null
  }
  const was = world.memories.get(i.memory)
  if (!was) throw new Refused('That memory is not there any more.')
  const m = world.memories.save({
    user: was.user,
    text: i.text,
    essential: i.essential || was.essential,
    origin: 'person',
    learnedBy: null,
    onlyAgent: was.onlyAgent,
    saidBy: user,
    turn: card.turn,
    until: i.until,
    replaces: was.id,
  })
  world.line({
    actor: { kind: 'person', id: user },
    kind: 'noted',
    words: notedWords(world, m, was),
    data: { memory: m.id, replaced: was.id, for: m.user ? 'me' : 'firm' },
    user,
    turn: card.turn,
  })
}

export function memoryTool(t: Tooling): ToolEntry {
  const { world, here } = t
  const me = () => here.current.agent ?? CHIEF
  const person = () => here.current.user.id
  // who reads memory here: this agent, for this person, or for the firm alone in a module's
  // automation's work (memory step 1)
  const reader = () => ({ agent: me(), user: here.firmOnly ? null : person() })
  const known = (m: Memory) =>
    `- ${m.id} · noted ${shortDay(m.updatedAt)}${m.until ? ` · until ${shortDay(m.until)}` : ''} · ${m.onlyAgent ? 'your own work' : m.user ? 'this person’s' : 'everyone’s'}: ${m.text}`
  return tool(
    'memory',
    [
      'What Alpha remembers across conversations: every agent here reads the firm’s memories and this person’s, so what you save your teammates know too. save: one short fact that will still be true next time, written as a plain fact, never an order, and only from something actually said or seen; no guessed traits, no one-off requests, no progress on the task at hand. A value a table has a field for goes in the row; how the person wants things done goes in How to work (rule); how to do a kind of task is a skill (keep).',
      'for, on every save: firm (everyone here: facts about the firm, its clients and its work) or me (this person alone: facts about them). only_this_agent: true for a fact about your own work that no teammate needs. essential: true for the few facts every conversation needs; the rest are found with search.',
      'Write days as dates (7 to 13 December 2026), never "next week": it is read long after. until: the last day a fact holds, as 2026-12-13, for one that ends (someone away, an offer that runs out); after it, nothing reads it.',
      'A save answers with what you already know that is closest. When yours changes one of them, save it again with replaces: that one’s id, of the same whose; the old one is kept and no longer read. One a person wrote is theirs: replacing it asks them on a card.',
      'forget: by id, one you learned; what a person wrote stays. search: words to look for.',
    ].join('\n'),
    {
      action: z.enum(['save', 'forget', 'search']),
      text: z.string().optional(),
      essential: z.boolean().optional(),
      for: z.enum(['me', 'firm']).optional(),
      only_this_agent: z.boolean().optional(),
      until: z.string().optional(),
      replaces: z.string().optional(),
      id: z.string().optional(),
      query: z.string().optional(),
    },
    async (a) =>
      guard(() => {
        if (a.action === 'search') {
          const found = world.memories.search(
            reader(),
            ftsQuery(a.query ?? a.text ?? ''),
            config.limits().search_hits,
          )
          return ok(
            found.length
              ? found.map((m) => `${m.id}: ${m.text}`).join('\n')
              : 'Nothing remembered about that.',
          )
        }
        const ctx = t.ctx()
        if (a.action === 'forget') {
          const was = a.id ? world.memories.get(a.id) : undefined
          if (!was) throw new Refused('That memory is not there.')
          if (was.replacedBy)
            throw new Refused('That memory was replaced already; nothing reads it.')
          if (was.origin === 'person')
            throw new Refused('A person wrote that memory, so it stays until they change it.')
          if (was.learnedBy !== me())
            throw new Refused('Another agent learned that memory; only it forgets it.')
          here.afterTurn.push(() => {
            world.memories.forget(was.id, { agent: me() })
            world.line({
              actor: ctx.actor,
              kind: 'noted',
              words: `Forgot: ${was.text}`,
              data: { memory: was.id },
              user: ctx.user,
              turn: ctx.turn,
            })
          })
          return ok('It will be forgotten when this turn finishes.')
        }
        // whose it is has no default: a teammate reads the firm's, never one person's own (call
        // 12); a module's automation's work is the firm's, and so is what it learns
        if (!a.for && !here.firmOnly)
          throw new Refused(
            'Say whose it is: for: firm (everyone here) or me (this person alone). Nothing was saved.',
          )
        const text = world.memories.check(a.text ?? '')
        agentSaveWalls(text, world.memories.today())
        const user = a.for === 'firm' || here.firmOnly ? null : person()
        const onlyAgent = a.only_this_agent ? me() : null
        const until = world.memories.untilOf(a.until)
        const old = a.replaces ? world.memories.replaceable(a.replaces, { user, onlyAgent }) : null
        // what a person wrote is theirs: changed only on their Change it
        if (old?.origin === 'person') {
          const card = world.cards.open({
            kind: 'question',
            words: `Change “${old.text}” to “${text}”?`,
            help: 'A person wrote it, so only a person changes it. The old words are kept, and nothing reads them again.',
            options: [CHANGE_ANSWERS.yes, CHANGE_ANSWERS.no],
            call: {
              tool: CHANGE_MEMORY,
              input: { memory: old.id, text, essential: !!a.essential, until },
            },
            actor: ctx.actor,
            user: here.current.user.id,
            turn: here.current.turn,
          })
          return ok(
            `A person wrote that memory, so it is theirs to change: asked on a card (${card.id}). Only their Change it changes it; the answer comes as a message.`,
          )
        }
        const near = world.memories
          .near(reader(), { text, user, onlyAgent }, NEAR + 1)
          .filter((m) => m.id !== old?.id)
          .slice(0, NEAR)
        const turn = ctx.turn
        here.afterTurn.push(() => {
          const m = world.memories.save({
            user,
            text,
            essential: !!a.essential,
            origin: 'agent',
            learnedBy: me(),
            onlyAgent,
            saidBy: person(),
            turn,
            until,
            replaces: old?.id ?? null,
          })
          world.line({
            actor: ctx.actor,
            kind: 'noted',
            words: notedWords(world, m, old),
            data: {
              memory: m.id,
              for: user ? 'me' : 'firm',
              ...(old ? { replaced: old.id } : {}),
            },
            user: ctx.user,
            turn,
          })
        })
        const saved = `Noted ${onlyAgent ? 'for your own work' : user ? 'for this person' : 'for everyone'}${old ? `, in place of ${old.id}` : ''}, when this turn finishes.`
        return ok(
          near.length
            ? `${saved}\nYou already know these, closest first: when yours changes one, save it again with replaces: its id, so only yours is read from then on.\n${near.map(known).join('\n')}`
            : saved,
        )
      }),
    { alwaysLoad: true },
  )
}
