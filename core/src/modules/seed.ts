// Made-up rows put into the world of a try or of a kit's test.
import type { TextSpec } from '@alpha/kit-sdk'
import { newId } from '../world/db.ts'
import { Refused } from '../world/kinds.ts'
import type { Table } from '../world/shape/index.ts'
import { textSpecOf } from '../world/text.ts'
import { kitLine } from '../world/text-kit.ts'
import type { World } from '../world/world.ts'

export type Values = Record<string, unknown>
const CTX = { actor: { kind: 'alpha' as const } }

// A made-up line of a table written as text, under the heading its row names.
function seedLine(world: World, t: Table, spec: TextSpec, v: Values): void {
  const words = String(v[spec.words ?? 'Line'] ?? '').trim()
  const named = v[spec.heading ?? '']
  const heads = Object.entries(spec.headings)
  const under = heads.find(([k, c]) => named === c || named === k)?.[0] ?? heads[0]?.[0]
  if (words && under) kitLine(world, t, spec, newId('l'), under, words, v, false, CTX)
}

// The made-up rows, each table's after the tables its relations point at; a relation's value by
// the name of a made-up row there (or its id), a list for a relation holding several. A kit's test
// seeds its case's rows the same way (kittest.ts), `by` saying whose rows they are.
export function seed(
  world: World,
  rows: Record<string, Values[]>,
  by: 'try' | 'test' = 'try',
): Map<string, string> {
  const ids = new Map<string, string>() // table:name → id
  const pending = Object.entries(rows)
  for (let pass = 0; pending.length && pass <= pending.length; pass++)
    for (let i = 0; i < pending.length; i++) {
      const [name, list] = pending[i] as [string, Values[]]
      const t = world.shape.table(name)
      if (!t)
        throw new Refused(
          by === 'test'
            ? `The case seeds rows in ${name}, which the kit has no table called.`
            : `The try gives rows for ${name}, which the module has no table called.`,
        )
      const targets = t.fields.filter((f) => f.kind === 'relation' && f.relatesTo)
      const waits = targets.some(
        (f) =>
          f.relatesTo !== t.id &&
          pending.some(([n]) => world.shape.table(n)?.id === f.relatesTo) &&
          list.some((r) => r[f.name] != null),
      )
      if (waits && pass < pending.length) continue
      const named = (f: (typeof targets)[number], v: unknown): unknown => {
        const one = (x: unknown) => {
          const there = world.shape.table(f.relatesTo as string)
          return ids.get(`${there?.name}:${String(x).toLowerCase()}`) ?? x
        }
        return Array.isArray(v) ? v.map(one) : one(v)
      }
      const values = list.map((r) =>
        Object.fromEntries(
          Object.entries(r).map(([k, v]) => {
            const f = targets.find((x) => x.name.toLowerCase() === k.toLowerCase())
            return [k, f && v != null ? named(f, v) : v]
          }),
        ),
      )
      // a line of a table written as text is kept as one, so what judges it finds it
      const text = textSpecOf(t)
      if (text) for (const v of values) seedLine(world, t, text, v)
      else if (values.length) {
        const made = world.records.add(
          t.id,
          values.map((v) => ({
            values: v,
            provenance: {
              kind: 'estimated',
              basis: by === 'test' ? 'the test' : 'made up for a try',
            },
          })),
          CTX,
        )
        const now = world.shape.table(t.id) ?? t
        for (const id of made) {
          const r = world.records.get(id)
          const n = r ? world.rowName(now, r.record.values) : ''
          if (n) ids.set(`${t.name}:${n.toLowerCase()}`, id)
        }
      }
      pending.splice(i, 1)
      i--
    }
  return ids
}
