// A journey's checks on agents: how many, what one remembers, its instructions,
// and the asks between them. Read from the world, never from the model's prose.
import { z } from 'zod'
import { rowName } from '../engine/memory-words.ts'
import { instructionsOf } from '../modules/agents.ts'
import { fromOf } from '../modules/shipped.ts'
import { CHIEF } from '../world/agents/index.ts'
import type { World } from '../world/world.ts'

type Saw = { check: string; ok: boolean; saw: string }

// how many agents, what one remembers, what its instructions say, where it came from
export const AgentChecks = [
  z.object({ agents: z.number() }),
  // a memory Alpha keeps (memory step 1): by its words; learned by an agent, or the firm's, when
  // said; as one person sees it (the owner unless as names another); never: no such memory. Step 2:
  // one another replaced, or one whose last day has passed, instead of one read; until: it has a
  // last day. Step 4: row, on the row of that name
  z.object({
    memory: z.object({
      matches: z.string(),
      agent: z.string().optional(),
      firm: z.boolean().optional(),
      as: z.string().optional(),
      never: z.boolean().optional(),
      replaced: z.boolean().optional(),
      ended: z.boolean().optional(),
      until: z.boolean().optional(),
      row: z.string().optional(),
    }),
  }),
  z.object({ instructions: z.object({ agent: z.string(), matches: z.string() }) }),
  z.object({ agent_from: z.object({ agent: z.string(), from: z.string() }) }), // its source's label
] as const

export function agentCheck(check: object, world: World, user: string): Saw | null {
  if ('agents' in check) {
    const want = check.agents as number
    const n = world.agents.list().length
    return { check: `agents: ${want}`, ok: n === want, saw: String(n) }
  }
  if ('memory' in check) {
    const m = check.memory as {
      matches: string
      agent?: string
      firm?: boolean
      as?: string
      never?: boolean
      replaced?: boolean
      ended?: boolean
      until?: boolean
      row?: string
    }
    const who = m.as ? world.users().find((u) => u.name === m.as)?.id : user
    const a = m.agent
      ? /^chief( of staff)?$/i.test(m.agent)
        ? { id: CHIEF }
        : world.agents.byName(m.agent)
      : undefined
    const past = who ? world.memories.past(who) : { replaced: [], ended: [] }
    const kept = (
      !who ? [] : m.replaced ? past.replaced : m.ended ? past.ended : world.memories.seen(who)
    )
      .filter((x) => !m.agent || (a && (x.learnedBy === a.id || x.onlyAgent === a.id)))
      .filter((x) => m.firm === undefined || (x.user === null) === m.firm)
      .filter((x) => !m.until || !!x.until)
      .filter((x) => !m.row || new RegExp(m.row, 'i').test(rowName(world, x.row) ?? ''))
    const found = kept.some((x) => new RegExp(m.matches, 'i').test(x.text))
    const which = m.replaced ? ' replaced' : m.ended ? ' ended' : ''
    return {
      check: `${m.as ?? 'the owner'} ${m.never ? 'sees no' : 'sees a'}${which}${m.firm ? ' firm' : ''} memory${m.until ? ' with a last day' : ''}${m.row ? ` on ${m.row}` : ''}${m.agent ? ` ${m.agent} learned` : ''} matching ${m.matches}`,
      ok: m.never ? !found : found,
      saw:
        kept.map((x) => `${x.text}${x.until ? ` (until ${x.until})` : ''}`).join(' | ') ||
        'nothing',
    }
  }
  if ('instructions' in check) {
    const m = check.instructions as { agent: string; matches: string }
    const a = world.agents.byName(m.agent)
    const text = a ? instructionsOf(world, a.id) : ''
    return {
      check: `${m.agent}'s instructions say ${m.matches}`,
      ok: new RegExp(m.matches, 'i').test(text),
      saw: text.slice(0, 200) || 'nothing',
    }
  }
  if ('agent_from' in check) {
    const m = check.agent_from as { agent: string; from: string }
    const label = fromOf(world, world.agents.byName(m.agent)).label
    return {
      check: `${m.agent} comes from ${m.from}`,
      ok: new RegExp(`^${m.from}`, 'i').test(label),
      saw: label,
    }
  }
  if ('asks' in check) {
    const m = check.asks as { count: number; status?: string }
    const every = (['answered', 'failed', 'stopped', 'unknown'] as const).flatMap((s) =>
      world.asks.inState(s),
    )
    const n = every.filter((a) => !m.status || a.answer?.status === m.status).length
    return {
      check: `asks${m.status ? ` ${m.status}` : ''}: ${m.count}`,
      ok: n === m.count,
      saw: String(n),
    }
  }
  return null
}
