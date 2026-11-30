// The calls a tab's maker uses (kit API 6, tabs on every row): one row by its values, and a few
// plain words the model writes from what it is given, with no tools. What the words cost is the run's.
import type { Ask } from '../../files/reading.ts'
import type { Field, Table } from '../../world/shape/index.ts'
import type { AutomationRunner } from './runner.ts'

export function tabCalls(d: {
  runner: AutomationRunner
  runId: string
  tableOf: (name: unknown) => Table
  readable: (t: Table) => Table
  named: (f: Field) => string
  spending: (ask: Ask) => Ask
  looking: (what: string) => void
}) {
  const { runner, runId, tableOf, readable, named, spending, looking } = d
  return {
    // one row by its values, for a tab's maker (kit API 6): a relation matches by the row it holds
    'rows.one': async (p: Record<string, unknown>) => {
      const t = readable(tableOf(p.table))
      const match = (p.match ?? {}) as Record<string, unknown>
      const fieldOf = (k: string) => t.fields.find((f) => f.key === k || f.name === k)
      const holds = (v: unknown, want: unknown) =>
        Array.isArray(v) ? v.includes(want) : String(v ?? '') === String(want ?? '')
      const r = runner.world.records.list(t.id).find((x) =>
        Object.entries(match).every(([k, want]) => {
          const f = fieldOf(k)
          return !!f && holds(x.values[f.slug], want)
        }),
      )
      if (!r) return null
      return {
        id: r.id,
        table: t.key ?? t.name,
        values: Object.fromEntries(t.fields.map((f) => [named(f), r.values[f.slug] ?? null])),
      }
    },
    // a few plain words from what it is given, by the model with no tools (kit API 6)
    words: async (p: Record<string, unknown>) => {
      looking('ask the model to write')
      const prompt = `${String(p.about ?? '')}\n\nWhat to write from, as data:\n${JSON.stringify(p.from ?? null).slice(0, 20_000)}`
      const out = await spending(runner.writeAsk)(prompt, {
        type: 'object',
        properties: { text: { type: 'string' } },
        required: ['text'],
      })
      runner.tokens.set(runId, (runner.tokens.get(runId) ?? 0) + out.tokens)
      return {
        value: String((out.answer as { text?: unknown })?.text ?? ''),
        source: { written: true },
      }
    },
  }
}
