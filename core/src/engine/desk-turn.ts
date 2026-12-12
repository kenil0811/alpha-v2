// A running turn's own bookkeeping (split from desk.ts for its wall): the text and steps in the
// order they came, and how a teammate's ask it served is settled.
import { type AgentAsk, askOfTurn, OPEN } from '../world/agents/asks.ts'
import { CHIEF } from '../world/agents/index.ts'
import type { Card } from '../world/cards.ts'
import type { Actor } from '../world/journal.ts'
import type { User, World } from '../world/world.ts'
import { ACT, HAND, PRESS } from './acting.ts'
import type { DeskEvent, DeskOptions, Turn, TurnPart } from './desk-types.ts'
import { ASK_MORE } from './tools/agents.ts'
import type { TurnContext } from './tools/common.ts'

export type Running = Turn & {
  reply: string
  doing: string | null
  parts: TurnPart[]
  behind?: boolean // only its background work is going on: the agent itself is free to answer
}

// How long Stop waits for the model's own word that a turn ended, before it is ended here.
export const STOP_WAIT_MS = 3000

// A teammate's request, as the conversation it goes to says it.
export const askedLine = (ask: AgentAsk, fromName: string, user: string, agent: string | null) => ({
  actor: (ask.from === CHIEF ? { kind: 'alpha' } : { kind: 'alpha', id: ask.from }) as Actor,
  kind: 'asked' as const,
  words: `${ask.brief.direct ? 'You asked' : `${fromName} asks`}: ${ask.brief.objective}`,
  data: { ask: ask.id, from: ask.from, name: fromName, brief: ask.brief },
  user,
  agent,
})

// What the model wrote before a step, kept before the step that follows it.
export const alongLine = (actor: Actor, words: string, user: string, turn: string) => ({
  actor,
  kind: 'along' as const,
  words,
  user,
  turn,
})

// A session that ended by itself, in the middle of things.
export const brokeLine = (
  err: unknown,
  user: string,
  agent: string | null,
  turn: string | null,
) => ({
  actor: { kind: 'system' } as Actor,
  kind: 'error' as const,
  words: 'The desk stopped unexpectedly; your next message starts it again.',
  data: { error: err instanceof Error ? err.message : String(err) },
  user,
  agent,
  turn,
})

export const stoppedLine = (actor: Actor, user: string, turn: string) => ({
  actor,
  kind: 'replied' as const,
  words: 'Stopped.',
  data: { stopped: true },
  user,
  turn,
})

export const startTurn = (t: Turn): Running => ({ ...t, reply: '', doing: null, parts: [] })

export const liveOf = (r: Running): DeskEvent => ({
  type: 'live',
  turn: r.turn,
  text: r.reply,
  doing: r.doing,
  parts: r.parts,
})

export function addText(r: Running, delta: string): void {
  r.reply += delta
  const last = r.parts.at(-1)
  if (last?.kind === 'text') last.text += delta
  else r.parts.push({ kind: 'text', text: delta })
}

// A new message of the model with no step before it: a new paragraph of the same text.
export function addBreak(r: Running): void {
  if (r.reply) r.reply += '\n\n'
  const last = r.parts.at(-1)
  if (last?.kind === 'text') last.text += '\n\n'
}

export function addStep(r: Running, words: string): void {
  r.doing = words
  r.parts.push({ kind: 'step', words })
}

// What the model has written since its last step.
export function textSoFar(r: Running): string | null {
  const last = r.parts.at(-1)
  return last?.kind === 'text' ? last.text.trim() || null : null
}

// The usage window closed: said in the conversation, and the turn that picks up when it opens.
export function limitLine(
  e: { resetsAt: Date | null; info: unknown },
  user: string,
  agent: string | null,
  turn: string | null,
) {
  const at = e.resetsAt
  return {
    actor: { kind: 'system' as const },
    kind: 'limit',
    words: at
      ? `Your Claude usage window is closed until ${at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}. I'll carry on then.`
      : 'Your Claude usage window is closed for now.',
    data: { info: e.info },
    user,
    agent,
    turn,
  }
}

// A turn that failed, said for the person: when Claude refused this install, why, and where that is
// fixed (Settings › Models, which only the owner sees); otherwise that it went wrong.
export function failedOf(
  e: { text: string; data: Record<string, unknown> },
  user: User,
): { words: string; data: Record<string, unknown> } {
  if (!e.data.refused || !e.text)
    return { words: 'Something went wrong, and nothing more was done.', data: {} }
  if (user.role !== 'owner')
    return { words: `${e.text} The firm’s owner can fix it in Settings › Models.`, data: {} }
  return {
    words: e.text,
    data: { fix: { at: '#/settings/model', words: 'Open Settings › Models' } },
  }
}

export const turnAfterLimit = (turn: string): Turn => ({
  turn,
  text: 'The usage window is open again: carry on with what was asked.',
  said: null,
  message: null,
})

// A teammate's ask this turn served: answered with the answer tool, or by its last words; left
// open while the answers to what this turn asked, or a card it raised, are still to come.
export function settleAsk(
  world: World,
  bus: DeskOptions['bus'],
  user: User,
  running: Turn,
  e: { ok: boolean; text: string },
  stopped: boolean,
  spent: number | null,
): void {
  if (!running.ask) return
  const asks = world.asks
  const row = asks.get(running.ask)
  if (!row) return
  const waiting =
    asks.ofTurn(running.turn).some((x) => OPEN.includes(x.state)) ||
    world.cards.waiting(user.id).some((c) => askOfTurn(c.turn) === row.id)
  if (row.state === 'running' && !waiting)
    asks.settle(
      row.id,
      stopped ? 'stopped' : e.ok ? 'answered' : 'failed',
      stopped ? null : { status: e.ok ? 'done' : 'failed', result: e.text || 'Nothing to say.' },
    )
  const now = asks.get(row.id) as AgentAsk
  if (now.state !== 'running') bus?.settled(user, now, spent)
  // named by the person and still waiting on a card: what it has so far goes to them now
  else if (now.brief.direct && e.text) bus?.interim(user, now, e.text)
}

// The request the turn after a card's answer serves: the one that asked for more asks, the
// teammate's ask the card was raised under, or, for a yes to act in the browser, the piece of work
// it was for, so that work's tab and its yes are found again.
// Where the desk is for a turn it starts: whose, on which of their words, serving whom.
export function currentOf(t: Turn, user: User, agent: string | null): TurnContext {
  return {
    user,
    turn: t.turn,
    said: t.said,
    message: t.message,
    from: t.from ?? null,
    agent,
    ask: t.ask ?? null,
    root: t.root ?? t.turn,
    named: t.named ?? [],
    answered: t.answered ?? null,
  }
}

// The person's answer on a question card of their own conversation, which the turn it starts
// carries as their word (a file they ask for, Export): never a teammate's turn or a run's card.
export function answeredOf(
  card: Card,
  serving: string | null,
  user: string,
): { answered?: { card: string; words: string } } {
  const own =
    card.kind === 'question' && !serving && !card.run && card.decidedBy === `person:${user}`
  return own && card.answer ? { answered: { card: card.id, words: card.answer } } : {}
}

export function servesOf(
  card: Card,
  ask: AgentAsk | undefined,
): { root?: string; ask?: string | null } {
  const input = (card.call?.input ?? {}) as { root?: string; ask?: string | null; work?: string }
  if (card.call?.tool === ASK_MORE && input.root)
    return { root: input.root, ask: input.ask ?? null }
  if (ask) return { root: ask.root, ask: ask.id }
  const acting = [ACT, PRESS, HAND].includes(card.call?.tool ?? '')
  return acting && input.work && !input.work.startsWith('task:') ? { root: input.work } : {}
}
