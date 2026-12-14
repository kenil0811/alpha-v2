// The three gates, the only gates: anything that leaves the tenant's world; deleting
// the person's own entries when they didn't ask for it; a sign-in. A gate makes a card and the
// call does not run; the person's yes on that card lets the same call through once. Before them,
// the firm's boundaries, every switched-on line covering the call wherever it is set, the most
// careful winning (rules K1): a Never refuses the call, with no card, quoting itself; an Ask first
// puts a card in its words even where no gate would ask (K3); a May lets a gated call through.
// What Alpha noticed is followed on a read or on rows that are not the person's own, and otherwise
// only said on the card.

import type { Effect } from '@alpha/connector-sdk'
import { config } from '../config.ts'
import { CHIEF } from '../world/agents/index.ts'
import type { Call, Card } from '../world/cards.ts'
import type { Actor } from '../world/journal.ts'
import { type CallFacts, callFacts, doesOf, type Rule } from '../world/rules.ts'
import { isHost } from '../world/visits.ts'
import type { World } from '../world/world.ts'

// `noticed`: a write to the person's own rows that what Alpha noticed says they may not want;
// `asks_first`: a call a boundary says to ask the person before
export type GateName = 'leaves_world' | 'deletes_own' | 'sign_in' | 'noticed' | 'asks_first'

export interface GateInput {
  call: Call
  effect: Effect | undefined // undeclared counts as leaving the world
  preview: string // what the card shows
  detail?: string | null // and in full: the message as it will go
  yes?: string // the yes in the card's own words (Send it); else by its gate
  restsOn?: string[]
  cannotUndo?: string | null
  ownEntries?: boolean // for a removal or a change: whether the rows are the person's own
  askedIn?: string | null // for a removal: the person's words asking for it...
  message?: string | null // ...which must be in their own message, in the desk's turn on it
  actor: Actor
  user?: string | null
  turn?: string | null
  module?: string | null // the card's module: the first the call is in
  modules?: string[] // the modules the call is in, for the boundaries (rules K4); else module
  run?: string | null // the automation's run that met it, which goes again on the yes
  table?: string | null // the table it writes, removes from or reads, by id
  fields?: string[] // the fields a change writes, by id
  automation?: string | null // the automation whose run makes the call, by id
  agent?: string | null // who acts: an agent's id, chief for the Chief of staff
  onItsOwn?: boolean // made by an automation's run or the task it woke, not asked by the person
  named?: string | null // what a boundary calls the tool, where its gate key differs (gmail.send)
}

// A refusal by a rule has no card: nothing the person can say yes to on the spot.
export type Verdict =
  | { pass: true; card?: Card }
  | { pass: false; card: Card | null; reason: string; rule?: Rule }

// What the model reads when a gated call did not run.
export const WAITS =
  "Not done yet: this waits for the person's yes on a card in their window. You will be told when they answer."

// The yes on a card, in words that say what happens.
const YES: Record<GateName, string> = {
  leaves_world: 'Go ahead',
  deletes_own: 'Remove them',
  sign_in: 'Sign in',
  noticed: 'Go ahead',
  asks_first: 'Yes',
}

export function gateOf(input: GateInput): GateName | null {
  switch (input.effect) {
    case 'read':
    case 'write':
      return null
    case 'remove':
      if (!input.ownEntries) return null
      return askedFor(input.askedIn ?? null, input.message ?? null) ? null : 'deletes_own'
    case 'sign_in':
      return 'sign_in'
    default:
      return 'leaves_world'
  }
}

// A removal the person asked for carries their words, and code finds them in their message:
// the quote must be in what they typed this turn, and must say removal in one of the words
// core/config/words.yaml lists; anything else is a card.
export function askedFor(words: string | null, message: string | null): boolean {
  if (!words || !message) return false
  const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim()
  const w = norm(words)
  if (w.length < 3 || !norm(message).includes(w)) return false
  return config
    .words()
    .removal.some((r) => new RegExp(`\\b${norm(r).replace(/ /g, '\\s+')}\\b`).test(w))
}

// What a call is, as the rules read it.
export function factsOf(input: GateInput): CallFacts {
  const i = (input.call.input ?? {}) as Record<string, unknown>
  const site = input.call.tool === 'network' && typeof i.host === 'string' ? i.host : null
  const to = [i.to, i.cc]
    .filter((x): x is string => typeof x === 'string')
    .flatMap((x) => x.split(/[,;]/))
    .map((x) => x.trim())
    .filter(Boolean)
  return callFacts({
    effect: input.effect,
    tool: input.named ?? input.call.tool,
    to,
    site,
    table: input.table ?? null,
    fields: input.fields ?? [],
    modules: input.modules ?? (input.module ? [input.module] : []),
    automation: input.automation ?? null,
    agent: agentOf(input.actor, input.agent),
    user: input.user ?? null,
    onItsOwn: !!input.onItsOwn,
    own: !!input.ownEntries,
  })
}

// Who acts, as the boundaries name an agent: the one given, else Alpha's own voice (the Chief of
// staff when it names none); a person or an automation acting is no agent.
function agentOf(actor: Actor, agent: string | null | undefined): string | null {
  if (agent) return agent
  return actor.kind === 'alpha' ? (actor.id ?? CHIEF) : null
}

// The words the model reads when a boundary refused its call.
export const refusedBy = (r: Rule) =>
  `Refused by the person's boundary: “${r.words}” Do not try it another way. Tell them which boundary stopped it, and that they can switch it off in Settings › Boundaries.`

// The words the model reads when whoever runs a hosted Alpha asks, in someone's space, for what goes out
// as that person (rules A10).
export const theirsAlone = (world: World) =>
  `Not done: the one asking runs this Alpha and is in ${world.owner().name}'s space to help. Only ${world.owner().name} uses their accounts, signs in, or lets anything go out from here. Say so in a line.`

export function decide(world: World, input: GateInput): Verdict {
  // no yes of theirs, and no boundary, lets it through
  if (isHost(input.user) && input.call.tool !== 'network') {
    const gate = gateOf(input)
    if (gate === 'leaves_world' || gate === 'sign_in')
      return { pass: false, card: null, reason: theirsAlone(world) }
  }
  const facts = factsOf(input)
  const rules = world.rules.judge(facts)
  const ctx = {
    actor: input.actor,
    user: input.user ?? null,
    turn: input.turn ?? null,
    run: input.run ?? null,
  }
  const what = input.preview.replace(/\?$/, '')
  if (rules.never) {
    world.rules.used(
      rules.never,
      `Refused: ${what}. Your boundary: ${rules.never.words}`,
      ctx,
      true,
    )
    return { pass: false, card: null, reason: refusedBy(rules.never), rule: rules.never }
  }
  const ask = rules.ask
  const noticed = rules.noticed
  let gate = gateOf(input)
  // Ask first puts a card in its words even where no gate would ask (rules K3)
  if (ask) gate = 'asks_first'
  else if (!gate && noticed && noticed.side !== 'may') {
    // what Alpha noticed is followed where little is at stake, and asked about where it is not
    const low = facts.effect === 'read' || (doesOf(facts) === 'change' && !facts.own)
    if (low) {
      world.rules.used(
        noticed,
        `Did not ${input.preview.replace(/\?$/, '').toLowerCase()}: Alpha noticed “${noticed.words}”`,
        ctx,
        true,
      )
      return {
        pass: false,
        card: null,
        reason: `Not done: Alpha noticed the person keeps to “${noticed.words}” Say so in a line; they can approve or dismiss it in Settings › Boundaries.`,
        rule: noticed,
      }
    }
    gate = 'noticed'
  }
  if (!gate) return { pass: true }
  if (rules.may && !ask) {
    world.rules.used(rules.may, `Allowed by your boundary: ${what}`, ctx)
    return { pass: true }
  }
  const yes = world.cards.useYes(input.call, config.limits().yes_hours)
  if (yes) return { pass: true, card: yes }
  const card = world.cards.open({
    kind: 'permission',
    gate,
    options: [input.yes ?? YES[gate], 'Not now'],
    words: input.preview,
    detail: input.detail ?? null,
    restsOn: [
      ...(ask ? [`your boundary: “${ask.words}”`] : []),
      ...(input.restsOn ?? []),
      ...(noticed
        ? [
            `Alpha noticed you ${noticed.side === 'may' ? 'usually allow this' : 'may not want this'}: “${noticed.words}”`,
          ]
        : []),
    ],
    cannotUndo: input.cannotUndo ?? null,
    call: input.call,
    actor: input.actor,
    user: input.user ?? null,
    turn: input.turn ?? null,
    module: input.module ?? null,
    run: input.run ?? null,
  })
  return { pass: false, card, reason: WAITS }
}
