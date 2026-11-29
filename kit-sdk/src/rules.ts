// A kit's own lines (kit API 4; rules build step 4, 28 Nov): rules.yaml beside module.yaml holds
// the module's, and one in an agent's folder holds that agent's. A boundary is Never or Ask first
// only, since a May loosens the firm's gates and stays the firm's to give; it says what code
// matches, by the kit's own tables and fields. A How to work line is words Alpha follows. Each has
// a lasting key, by which an update replaces it.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import { z } from 'zod'

export const KIT_RULES = 'rules.yaml'
export const KIT_DOES = ['read', 'change', 'remove', 'send', 'reach', 'sign_in'] as const

const key = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'a key is lower case, digits and dashes')

export const KitBoundarySpec = z.strictObject({
  key,
  side: z.enum(['never', 'ask']), // a May is the firm's to give
  does: z.array(z.enum(KIT_DOES)).min(1),
  through: z.array(z.string()).optional(), // tools or connectors
  to_inside: z.array(z.string()).optional(), // domains
  to_outside: z.array(z.string()).optional(),
  to: z.array(z.string()).optional(), // whole addresses
  sites: z.array(z.string()).optional(),
  tables: z.array(z.string()).optional(), // the kit's own, by name
  fields: z.array(z.string()).optional(), // the kit's own, by name
  on_its_own: z.boolean().optional(),
})

export const KitHowSpec = z.strictObject({ key, words: z.string().trim().min(1) })

export const KitRules = z.strictObject({
  boundaries: z.array(KitBoundarySpec).default([]),
  how: z.array(KitHowSpec).default([]),
})

export type KitBoundarySpec = z.infer<typeof KitBoundarySpec>
export type KitRules = z.infer<typeof KitRules>

// One place's rules.yaml read, or what is wrong with it; none when there is no file.
export function readRules(dir: string, at = KIT_RULES): KitRules | string | null {
  const file = join(dir, KIT_RULES)
  if (!existsSync(file)) return null
  let raw: unknown
  try {
    raw = parse(readFileSync(file, 'utf8')) ?? {}
  } catch (err) {
    return `${at} is not YAML: ${err instanceof Error ? err.message : String(err)}`
  }
  const parsed = KitRules.safeParse(raw)
  return parsed.success ? parsed.data : `${at} is not right: ${z.prettifyError(parsed.error)}`
}

// The module's lines and each agent's, by the agent's folder (its key).
export function readKitRules(
  kitDir: string,
): { module: KitRules | null; agents: { key: string; rules: KitRules }[] } | string {
  const module = readRules(kitDir)
  if (typeof module === 'string') return module
  const agents: { key: string; rules: KitRules }[] = []
  const root = join(kitDir, 'agents')
  if (existsSync(root))
    for (const f of readdirSync(root).sort()) {
      if (f.startsWith('.') || !statSync(join(root, f)).isDirectory()) continue
      const r = readRules(join(root, f), `agents/${f}/${KIT_RULES}`)
      if (typeof r === 'string') return r
      if (r) agents.push({ key: f, rules: r })
    }
  return { module, agents }
}

// What is wrong with a kit's lines against its own tables: a field or table it does not have, a
// field on a boundary that does not change, a key twice in one place, or lines before api 4.
export function rulesProblems(
  kitDir: string,
  api: number,
  tables: { name: string; fields: { name: string }[] }[],
): string[] {
  const read = readKitRules(kitDir)
  if (typeof read === 'string') return [read]
  const places = [
    ...(read.module ? [{ at: KIT_RULES, rules: read.module }] : []),
    ...read.agents.map((a) => ({ at: `agents/${a.key}/${KIT_RULES}`, rules: a.rules })),
  ]
  if (!places.length) return []
  if (api < 4) return [`The kit ships ${places[0]?.at}, which needs api: 4.`]
  const problems: string[] = []
  for (const { at, rules } of places) {
    const keys = new Set<string>()
    for (const k of [...rules.boundaries.map((b) => b.key), ...rules.how.map((h) => h.key)]) {
      if (keys.has(k)) problems.push(`${at} has the key ${k} twice.`)
      keys.add(k)
    }
    for (const b of rules.boundaries) {
      const named = (b.tables ?? []).map((n) => tables.find((t) => t.name === n))
      for (const [i, t] of named.entries())
        if (!t)
          problems.push(
            `${at}'s ${b.key} names the table ${b.tables?.[i]}, which the kit does not make.`,
          )
      const within = named.filter((t) => !!t)
      for (const f of b.fields ?? []) {
        const holding = (within.length ? within : tables).filter((t) =>
          t?.fields.some((x) => x.name === f),
        )
        if (!holding.length)
          problems.push(`${at}'s ${b.key} names the field ${f}, which no table of the kit has.`)
        else if (holding.length > 1)
          problems.push(
            `${at}'s ${b.key} names the field ${f}, which more than one table has: name its table.`,
          )
      }
      if (b.fields?.length && !b.does.includes('change'))
        problems.push(`${at}'s ${b.key} names fields, which narrow a change: it says change.`)
      if (b.side === 'ask' && b.does.every((d) => d === 'read'))
        problems.push(`${at}'s ${b.key} asks first on a plain read, which never waits on a card.`)
    }
  }
  return problems
}
