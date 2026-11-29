// What a message is about, read by the model behind the person's own words (Kenil, 29 Nov: never
// words put in the person's box). Each kind names what it is about by id; code finds it, refuses
// one that is not there, and fills config/about.yaml's line with today's names.
import { z } from 'zod'
import { config } from '../config.ts'
import { agentName } from '../modules/automations.ts'
import { Refused } from '../world/kinds.ts'
import type { World } from '../world/world.ts'
import type { SayAbout } from './say-types.ts'

export const About = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('boundary'),
    module: z.string().optional(),
    agent: z.string().optional(),
  }),
  z.object({ kind: z.literal('automation'), module: z.string() }),
  z.object({ kind: z.literal('row'), row: z.string(), card: z.string().optional() }),
  z.object({ kind: z.literal('person'), person: z.string() }),
  z.object({ kind: z.literal('card'), card: z.string() }),
  z.object({
    kind: z.literal('files'),
    module: z.string(),
    files: z.array(z.string().min(1)).min(1).max(50),
  }),
  z.object({ kind: z.literal('choice'), table: z.string(), field: z.string() }),
]) satisfies z.ZodType<SayAbout>

const fill = (line: string, v: Record<string, string>) =>
  Object.entries(v).reduce((s, [k, x]) => s.replaceAll(`{${k}}`, x), line)

// The line the model reads after the person's words.
export function aboutLine(world: World, a: SayAbout): string {
  const lines = config.about()
  const moduleOf = (id: string) => {
    const m = world.shape.module(id)
    if (!m) throw new Refused('That module is not there.')
    return m
  }
  const cardOf = (id: string) => {
    const c = world.cards.get(id)
    if (!c) throw new Refused('That card is not there.')
    return c
  }
  switch (a.kind) {
    case 'boundary': {
      const m = a.module ? moduleOf(a.module) : null
      if (a.agent && a.agent !== 'chief' && !world.agents.get(a.agent))
        throw new Refused('That agent is not there.')
      const agent = a.agent ? agentName(world, a.agent) : null
      return fill(lines.boundary, {
        where: m ? m.name : agent ? agent : 'Settings',
        place: m ? `, module ${m.name}` : agent ? `, agent ${agent}` : '',
      })
    }
    case 'automation':
      return fill(lines.automation, { module: moduleOf(a.module).name })
    case 'row': {
      const r = world.records.get(a.row)
      if (!r) throw new Refused('That row is not there.')
      const card = a.card ? cardOf(a.card) : null
      return fill(lines.row, {
        row: world.records.describe(r.table, r.record.values) || a.row,
        table: r.table.name,
        id: a.row,
        card: card ? `, on the card “${card.words}”` : '',
      })
    }
    case 'person': {
      const p = world.people.get(a.person)
      if (!p) throw new Refused('That one is not there.')
      return fill(lines.person, { name: p.name, id: p.id })
    }
    case 'card': {
      const c = cardOf(a.card)
      return fill(lines.card, { card: c.words, id: c.id })
    }
    case 'files':
      return fill(lines.files, { module: moduleOf(a.module).name, files: a.files.join(', ') })
    case 'choice': {
      const t = world.shape.table(a.table)
      const f = t?.fields.find((x) => x.name === a.field || x.id === a.field)
      if (!t || !f) throw new Refused('That field is not there.')
      return fill(lines.choice, { field: f.name, table: t.name })
    }
  }
}
