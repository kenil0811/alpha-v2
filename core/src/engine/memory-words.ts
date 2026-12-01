// A memory in words, as an agent reads it and as the chat's Noted line says it (memory steps 2 to
// 4): its words, when it was noted and who learned or wrote it, the row it is about, its last day,
// and what replaced it.
import { CHIEF, CHIEF_CARD } from '../world/agents/index.ts'
import type { Memory } from '../world/agents/memory.ts'
import type { World } from '../world/world.ts'

export const agentName = (world: World, id: string) =>
  id === CHIEF ? CHIEF_CARD.name : (world.agents.get(id)?.name ?? 'an agent')

// A day a memory was noted or ends, as it reads: 12 Nov 2026.
export const shortDay = (at: string) =>
  new Date(at.length === 10 ? `${at}T12:00:00Z` : at).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(at.length === 10 ? { timeZone: 'UTC' } : {}),
  })

// A row by its name: Oat Mill; none when it is not there (in the trash, or gone).
export function rowName(world: World, id: string | null): string | null {
  const r = id ? world.records.get(id) : undefined
  return r ? world.rowName(r.table, r.record.values) || id : null
}

// its own words without their full stop, so what follows reads on
const bare = (t: string) => t.replace(/[.\s]+$/, '')

// Its Noted line, saying whose it is ("Noted for everyone: …"), its last day, and what it replaced.
export function notedWords(world: World, m: Memory, replaced?: Memory | null): string {
  const whose = m.onlyAgent
    ? `for ${agentName(world, m.onlyAgent)}’s own work`
    : m.user
      ? 'for you'
      : 'for everyone'
  const until = m.until ? ` (until ${shortDay(m.until)})` : ''
  const row = rowName(world, m.row)
  return `Noted ${whose}${row ? `, about ${row}` : ''}: ${bare(m.text)}${until}${replaced ? `, in place of: ${bare(replaced.text)}` : ''}`
}

// As an agent reads it, wherever it comes up (memory step 3, its date and who learned it in every
// read): "Acme signs monthly contracts (noted 12 Nov 2026 by Chief of staff; until 5 Dec 2026)".
// With whose: everyone's or this person's, where a save must match it (replaces).
export function memoryWords(world: World, m: Memory, whose = false): string {
  const by = m.learnedBy
    ? agentName(world, m.learnedBy)
    : (world.user(m.saidBy ?? '')?.name ?? 'a person')
  const today = world.memories.today()
  const by2 = m.replacedBy ? world.memories.get(m.replacedBy) : undefined
  const row = rowName(world, m.row)
  return `${bare(m.text)} (${[
    `noted ${shortDay(m.updatedAt)} by ${by}`,
    row ? `about ${row}${whose ? ` (${m.row})` : ''}` : '',
    whose ? (m.onlyAgent ? 'your own work' : m.user ? 'this person’s' : 'everyone’s') : '',
    m.until ? `${m.until < today ? 'ended after' : 'until'} ${shortDay(m.until)}` : '',
    m.replacedAt ? `replaced ${shortDay(m.replacedAt)}${by2 ? ` by: ${bare(by2.text)}` : ''}` : '',
  ]
    .filter(Boolean)
    .join('; ')})`
}
