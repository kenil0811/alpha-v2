// What Alpha remembers, as an agent saves, forgets and finds it (memory steps 1 to 3). Every save
// says whose it is, keeps secrets and orders out and names its days (memory-walls.ts), and answers
// with the closest memories the agent already has, so a fact that changes takes the old one's place
// (replaces) rather than sitting beside it. What a person wrote, an agent changes only on their
// Change it, on a card. Saved only when the turn finishes, so a turn that fails saves nothing, and
// a line in the conversation says so.
import { z } from 'zod'
import { config } from '../../config.ts'
import { CHIEF } from '../../world/agents/index.ts'
import { connectionOfRow, type Memory } from '../../world/agents/memory.ts'
import { agentSaveWalls } from '../../world/agents/memory-walls.ts'
import type { Card } from '../../world/cards.ts'
import { Refused } from '../../world/kinds.ts'
import { ftsQuery, type World } from '../../world/world.ts'
import { memoryWords, notedWords, rowName } from '../memory-words.ts'
import type { ToolEntry } from '../registry.ts'
import type { Tooling } from './common.ts'
import { guard, ok, tool } from './common.ts'

// The card an agent opens to change what a person wrote: their Change it changes it, as theirs.
export const CHANGE_MEMORY = 'change_memory'
export const CHANGE_ANSWERS = { yes: 'Change it', no: 'Leave it' } as const

// The near matches a save is answered with.
const NEAR = 3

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
    data: {
      memory: m.id,
      replaced: was.id,
      for: m.user ? 'me' : 'firm',
      memories: world.memories.changed,
    },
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
  const known = (m: Memory) => `- ${m.id}: ${memoryWords(world, m, true)}`
  // the row a memory is about: there, and not in the trash
  const rowOf = (id: string) => {
    if (!world.records.get(id))
      throw new Refused(`There is no row ${id}, or it is in the trash. Nothing was saved.`)
    return id
  }
  // a row from a person's own connection (their mail, their calendar, not a business system's):
  // what is learned about it is theirs, never the firm's
  const ownRow = (id: string): string | null => {
    const c = connectionOfRow(world.db, id)
    if (!c?.madeBy.startsWith('person:')) return null
    const known = t.connectors?.known().find((k) => k.manifest.name === c.connector)
    return known?.manifest.business ? null : c.madeBy.slice('person:'.length)
  }
  return tool(
    'memory',
    [
      'What Alpha remembers across conversations: every agent here reads the firm’s memories and this person’s, so what you save your teammates know too. save: one short fact that will still be true next time, written as a plain fact, never an order, and only from something actually said or seen; no guessed traits, no one-off requests, no progress on the task at hand. A value a table has a field for goes in the row; how the person wants things done goes in How to work (rule); how to do a kind of task is a skill (keep).',
      'for, on every save: firm (everyone here: facts about the firm, its clients and its work) or me (this person alone: facts about them). only_this_agent: true for a fact about your own work that no teammate needs. essential: true for the few facts every conversation needs; the rest are found with search.',
      'row: the id of the one row it is about (a client, a deal, a person), for a fact about that row that no field holds; it then comes along whenever that row does, and is the firm’s unless for says me.',
      'Write days as dates (7 to 13 December 2026), never "next week": it is read long after. until: the last day a fact holds, as 2026-12-13, for one that ends (someone away, an offer that runs out); after it, nothing reads it.',
      'A save answers with what you already know that is closest. When yours changes one of them, save it again with replaces: that one’s id, of the same whose; the old one is kept and no longer read. One a person wrote is theirs: replacing it asks them on a card.',
      'forget: by id, one you learned; what a person wrote stays. search: words to look for; with include: replaced, also the ones replaced or past their last day, for what was thought before.',
    ].join('\n'),
    {
      action: z.enum(['save', 'forget', 'search']),
      text: z.string().optional(),
      essential: z.boolean().optional(),
      for: z.enum(['me', 'firm']).optional(),
      row: z.string().optional(),
      only_this_agent: z.boolean().optional(),
      until: z.string().optional(),
      replaces: z.string().optional(),
      id: z.string().optional(),
      query: z.string().optional(),
      include: z.enum(['replaced']).optional(),
    },
    async (a) =>
      guard(() => {
        if (a.action === 'search') {
          const found = world.memories.search(
            reader(),
            ftsQuery(a.query ?? a.text ?? ''),
            config.limits().search_hits,
            a.include === 'replaced',
          )
          return ok(found.length ? found.map(known).join('\n') : 'Nothing remembered about that.')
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
              data: { memory: was.id, memories: world.memories.changed },
              user: ctx.user,
              turn: ctx.turn,
            })
          })
          return ok('It will be forgotten when this turn finishes.')
        }
        // whose it is has no default but on a row, the firm's: a teammate reads the firm's, never one
        // person's own (call 12); a module's automation's work is the firm's, and so is what it learns
        if (!a.for && !a.row && !here.firmOnly)
          throw new Refused(
            'Say whose it is: for: firm (everyone here) or me (this person alone). Nothing was saved.',
          )
        const text = world.memories.check(a.text ?? '')
        agentSaveWalls(text, world.memories.today())
        const row = a.row ? rowOf(a.row) : null
        const user = (row && ownRow(row)) ?? (a.for === 'me' && !here.firmOnly ? person() : null)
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
        // what it knows about that row first, then what is closest in words
        const onRow = row ? world.memories.onRow(row, reader()) : []
        const near = [
          ...onRow,
          ...world.memories
            .near(reader(), { text, user, onlyAgent }, NEAR + 1)
            .filter((m) => !onRow.some((x) => x.id === m.id)),
        ]
          .filter((m) => m.id !== old?.id)
          .slice(0, NEAR + onRow.length)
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
            row,
            replaces: old?.id ?? null,
          })
          world.line({
            actor: ctx.actor,
            kind: 'noted',
            words: notedWords(world, m, old),
            data: {
              memory: m.id,
              for: user ? 'me' : 'firm',
              memories: world.memories.changed,
              ...(row ? { row } : {}),
              ...(old ? { replaced: old.id } : {}),
            },
            user: ctx.user,
            turn,
          })
        })
        const about = row ? `, about ${rowName(world, row)}` : ''
        const saved = `Noted ${onlyAgent ? 'for your own work' : user ? 'for this person' : 'for everyone'}${about}${old ? `, in place of ${old.id}` : ''}, when this turn finishes.`
        return ok(
          near.length
            ? `${saved}\nYou already know these, closest first: when yours changes one, save it again with replaces: its id, so only yours is read from then on.\n${near.map(known).join('\n')}`
            : saved,
        )
      }),
    { alwaysLoad: true },
  )
}
