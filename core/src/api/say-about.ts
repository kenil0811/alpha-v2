// What a message is about, read by the model behind the person's own words (Kenil, 29 Nov: never
// words put in the person's box). Each kind names what it is about by id; code finds it, refuses
// one that is not there, and fills config/about.yaml's line with today's names.
import { z } from 'zod'
import { config } from '../config.ts'
import { memoryWords } from '../engine/memory-words.ts'
import { agentName } from '../modules/automations.ts'
import { choosersFor, tabDef } from '../modules/tabs.ts'
import { CHIEF } from '../world/agents/index.ts'
import { Refused } from '../world/kinds.ts'
import { currentOf, shownValues, versionsOf } from '../world/tabs/results.ts'
import { tabsOn } from '../world/tabs/store.ts'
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
  z.object({
    kind: z.literal('tab'),
    row: z.string(),
    tab: z.string(),
    choice: z.record(z.string(), z.string()).optional(),
    version: z.string().optional(),
  }),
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

// What is remembered about a row, as this person's work reads it (memory step 4): after a row's
// or a tab's line, or nothing.
function rememberedOn(world: World, row: string, me: string | null): string {
  const found = world.memories.onRow(row, { agent: CHIEF, user: me })
  return found.length
    ? `\n${fill(config.about().memories, {
        memories: found.map((m) => `- ${memoryWords(world, m)}`).join('\n'),
      })}`
    : ''
}

// The line the model reads after the person's words.
export function aboutLine(world: World, a: SayAbout, me: string | null = null): string {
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
      return (
        fill(lines.row, {
          row: world.records.describe(r.table, r.record.values) || a.row,
          table: r.table.name,
          id: a.row,
          card: card ? `, on the card “${card.words}”` : '',
        }) + rememberedOn(world, a.row, me)
      )
    }
    case 'tab': {
      // the tab as the person sees it: its result (or the saved version shown), with their own
      // edits not saved yet, every value with its source (Kenil's answer 9, tabs step 4)
      const r = world.records.get(a.row)
      const t = tabDef(world, a.tab)
      if (!r || !t || !tabsOn(world, a.row).some((x) => x.id === a.tab))
        throw new Refused('That tab is not on this row.')
      const { choice } = choosersFor(world, t, a.row, a.choice ?? {})
      const version = a.version
        ? versionsOf(world.db, t.id, a.row, choice).find((v) => v.id === a.version)
        : undefined
      const shown = shownValues(world.db, t.id, a.row, choice, version?.id ?? null, me)
      const made = currentOf(world.db, t.id, a.row, choice)
      return (
        fill(lines.tab, {
          tab: t.title,
          row: world.records.describe(r.table, r.record.values) || a.row,
          table: r.table.name,
          id: a.row,
          version: [
            Object.keys(choice).length ? `for ${Object.values(choice).join(', ')}` : '',
            version
              ? `the saved version “${version.name}”`
              : made
                ? `as of ${made.madeAt}`
                : 'not made yet',
          ]
            .filter(Boolean)
            .join(', '),
          values: JSON.stringify(
            Object.fromEntries(
              Object.entries(shown ?? {}).flatMap(([k, v]) =>
                typeof v === 'object'
                  ? [
                      [
                        k,
                        {
                          value: v.value,
                          ...(v.source ? { source: v.source } : {}),
                          ...(v.edited ? { edited: v.edited } : {}),
                        },
                      ],
                    ]
                  : [],
              ),
            ),
          ).slice(0, 12_000),
        }) + rememberedOn(world, a.row, me)
      )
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
