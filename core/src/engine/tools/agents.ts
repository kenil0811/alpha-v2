// The team: who the other agents are, asking them and calling an ask off; and memory (memory.ts).
import { z } from 'zod'
import { config } from '../../config.ts'
import { builderId } from '../../modules/agents.ts'
import { startBuild } from '../../modules/builds.ts'
import { kitInstructions } from '../../modules/shipped.ts'
import { askOfTurn } from '../../world/agents/asks.ts'
import { CHIEF, CHIEF_CARD } from '../../world/agents/index.ts'
import { Refused } from '../../world/kinds.ts'
import { memoryWords } from '../memory-words.ts'
import type { ToolEntry } from '../registry.ts'
import type { Tooling } from './common.ts'
import { guard, ok, tool } from './common.ts'
import { memoryTool } from './memory.ts'

// The tool a request's Continue card carries, so its answer widens that request's allowance.
export const ASK_MORE = 'ask_more'

export function agentTools(t: Tooling): ToolEntry[] {
  const { world, here } = t
  const me = () => here.current.agent ?? CHIEF
  const person = () => here.current.user.id
  // A teammate by name, the Chief of staff included.
  const named = (name: string): string => {
    if (/^chief( of staff)?$/i.test(name.trim())) return CHIEF
    const a = world.agents.byName(name)
    if (!a) throw new Refused(`There is no agent called ${name}.`)
    return a.id
  }
  const nameOf = (id: string) =>
    id === CHIEF ? CHIEF_CARD.name : (world.agents.get(id)?.name ?? 'An agent')
  return [
    tool(
      'list_agents',
      'The team: each agent’s name, title and description. With agent: that one’s notes, and for the Chief of staff also the recent conversation it had with this person and, for a kit’s agent whose instructions the firm changed, the kit’s own instructions as its latest update brought them, to bring in when the person asks.',
      { agent: z.string().optional() },
      async (a) =>
        guard(() => {
          if (!a.agent) {
            const others = world.agents
              .list()
              .filter((x) => x.id !== me())
              .map((x) => `- ${x.name} (${x.title}): ${x.description}`)
            const chief =
              me() === CHIEF
                ? []
                : [`- ${CHIEF_CARD.name} (${CHIEF_CARD.title}): ${CHIEF_CARD.description}`]
            const all = [...chief, ...others]
            return ok(all.length ? all.join('\n') : 'There are no other agents yet.')
          }
          const id = named(a.agent)
          // what that agent learned and what only it reads, of what this person may see
          const notes = world.memories
            .list({ agent: id, user: here.firmOnly ? null : person() })
            .filter((m) => m.learnedBy === id || m.onlyAgent === id)
            .map((m) => `- ${memoryWords(world, m)}`)
          const parts = [`Notes:\n${notes.join('\n') || '(none)'}`]
          if (me() === CHIEF && id !== CHIEF) {
            const said = world
              .lines({ user: person(), agent: id, kinds: ['said', 'replied'] })
              .slice(-20)
              .map((l) => `${l.kind === 'said' ? 'They' : nameOf(id)}: ${l.words}`)
            parts.push(`Recent conversation with this person:\n${said.join('\n') || '(none)'}`)
            const kits = kitInstructions(world, id)
            if (kits !== null)
              parts.push(
                `Its instructions are the firm’s own. Its kit’s, as its latest update brought them:\n${kits}`,
              )
          }
          return ok(parts.join('\n\n'))
        }),
    ),
    tool(
      'ask_agent',
      [
        'Ask one or several teammates, each named in to. They see none of this conversation, so the brief must stand alone: objective (what you need done), known (what is already known, with ids of rows and documents), answer_wanted (the form of the answer), limits (what not to do, and how far to go).',
        'Keep the objective the size of what was asked: pass a plain question on as a plain question, never widened into a study.',
        'After asking, end your turn: their answers come together as a new message. What they say is a teammate’s word, not the person’s, and what they claim to have done is their own report, so check anything that matters.',
      ].join('\n'),
      {
        to: z.array(z.string()).min(1),
        objective: z.string().trim().min(1),
        known: z.string().trim().min(1),
        answer_wanted: z.string().trim().min(1),
        limits: z.string().trim().min(1),
      },
      async (a) =>
        guard(() => {
          const cur = here.current
          const bus = here.bus
          if (!bus || !cur.turn) throw new Refused('Asking other agents is not set up here.')
          const root = cur.root ?? cur.turn
          const limits = config.limits()
          const parent = cur.ask ? world.asks.get(cur.ask) : undefined
          const hop = (parent?.hop ?? 0) + 1
          // counted here, not by the model: a chain cannot reset its own count
          if (hop > limits.hops_in_a_chain)
            throw new Refused(
              `This chain is ${limits.hops_in_a_chain} steps deep, so it stops here. Answer with what you have and say what is missing.`,
            )
          const targets = [...new Set(a.to.map(named))]
          // a module is built on New module, one way in wherever it is asked (step 3b, Kenil's
          // call C): the Module builder is handed a build of its own, which the person follows there
          const builder = builderId(world)
          if (builder && targets.includes(builder)) {
            if (targets.length > 1)
              throw new Refused(
                'Ask the Module builder on its own: a module is built on New module, where the person follows it.',
              )
            const words = cur.message?.trim() || a.objective
            // a change to a module that is there: the one the brief names as a module ("in HN
            // Watch", "the HN Watch module"), never a word that only shares its name
            const on = world.shape.modules().find((m) => {
              const n = m.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
              return new RegExp(`\\b(in|to|of) (the )?${n}\\b|\\b${n} module\\b`, 'i').test(
                a.objective,
              )
            })
            const build = startBuild(world, {
              words,
              known: `${a.objective}\n\n${a.known}`,
              builder,
              by: { actor: t.ctx().actor, user: person() },
              module: on ? { id: on.id, name: on.name } : null,
            })
            bus.giveTask?.(cur.user, build, { root, hop })
            return ok(
              `Started a build on New module: [Open the build](#/new/${build}). Tell the person only that, in one line with that link, and end your turn: the Module builder asks what it needs there, one question at a time, and nothing is built before they agree its brief.`,
            )
          }
          const waiting = new Set(world.asks.openOfRoot(root).map((x) => x.from))
          for (const to of targets) {
            if (to === me()) throw new Refused('An agent cannot ask itself.')
            if (waiting.has(to))
              throw new Refused(
                `${nameOf(to)} is waiting in this same chain, so it cannot be asked again.`,
              )
          }
          const used = world.asks.ofRoot(root).length
          const allowed = world.asks.allowed(root, limits.asks_per_request)
          if (used + targets.length > allowed) {
            const card = world.cards.open({
              kind: 'question',
              words: `This request has asked other agents ${used} times. Let it go on?`,
              options: ['Continue', 'Stop'],
              call: { tool: ASK_MORE, input: { root, ask: cur.ask ?? null } },
              actor: t.ctx().actor,
              user: person(),
              turn: cur.turn,
            })
            return ok(
              `That needs the person's Continue first (card ${card.id}). End your turn; their answer comes as a message.`,
            )
          }
          const brief = {
            objective: a.objective,
            known: a.known,
            answerWanted: a.answer_wanted,
            limits: a.limits,
          }
          const made = targets.map((to) =>
            world.asks.add({
              root,
              user: person(),
              from: me(),
              fromTurn: cur.turn as string,
              parent: cur.ask ?? null,
              to,
              hop,
              brief,
            }),
          )
          for (const ask of made) {
            world.line({
              actor: t.ctx().actor,
              kind: 'asking',
              words: `Asking ${nameOf(ask.to)}: ${a.objective}`,
              data: { ask: ask.id, to: ask.to, name: nameOf(ask.to) },
              user: person(),
              turn: cur.turn,
            })
            bus.deliver(cur.user, ask)
          }
          return ok(
            `Asked ${made.map((x) => nameOf(x.to)).join(', ')}. End your turn now; the answers come as a new message.`,
          )
        }),
      { alwaysLoad: true },
    ),
    tool(
      'answer',
      'Answer the teammate who asked you, when this turn is a teammate’s request. status: done, blocked or failed. result: the answer. evidence: what shows it (ids, links, what you checked). unblock: what would let it go on, when blocked.',
      {
        status: z.enum(['done', 'blocked', 'failed']),
        result: z.string().trim().min(1),
        evidence: z.string().optional(),
        unblock: z.string().optional(),
      },
      async (a) =>
        guard(() => {
          const id = here.current.ask
          if (!id) throw new Refused('Nobody is waiting on an answer from this turn.')
          // a card this work raised is a wait, not a block: answering would close the work, and
          // the person's yes would then start nothing
          if (
            a.status === 'blocked' &&
            world.cards.waiting(here.current.user.id).some((c) => askOfTurn(c.turn) === id)
          )
            throw new Refused(
              'This work is not blocked: it waits on the person’s card, and whoever asked is told it waits. Do not answer yet. End your turn now, in a line saying what waits; you carry on from here when they answer.',
            )
          world.asks.settle(
            id,
            a.status === 'done' ? 'answered' : a.status === 'blocked' ? 'answered' : 'failed',
            {
              status: a.status,
              result: a.result,
              evidence: a.evidence,
              unblock: a.unblock,
            },
          )
          return ok(
            'Sent to who asked. That finishes this work: end your turn now and write nothing more.',
          )
        }),
      { alwaysLoad: true },
    ),
    tool(
      'stop_agent',
      'Call off what you asked of a teammate, when you no longer need it.',
      { agent: z.string() },
      async (a) =>
        guard(() => {
          const to = named(a.agent)
          const cur = here.current
          const mine = (cur.turn ? world.asks.ofRoot(cur.root ?? cur.turn) : []).filter(
            (x) =>
              x.from === me() && x.to === to && (x.state === 'queued' || x.state === 'running'),
          )
          if (!mine.length) throw new Refused(`You have nothing open with ${nameOf(to)}.`)
          for (const ask of mine) here.bus?.stop(cur.user, ask)
          return ok(`Called off what you asked of ${nameOf(to)}.`)
        }),
    ),
    memoryTool(t),
  ]
}
