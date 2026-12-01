// A kit's own lines (kit API 4; rules build step 4, 28 Nov): rules.yaml beside module.yaml holds
// the module's, and one in an agent's folder holds that agent's. A boundary is Never or Ask first
// only, since a May loosens the firm's gates and stays the firm's to give; it says what code
// matches, by the kit's own tables and fields. A How to work line is words Alpha follows. Each has
// a lasting key, by which an update replaces it.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import { z } from 'zod'
import { key, part } from './words.ts'

export const KIT_RULES = 'rules.yaml'
export const KIT_DOES = ['read', 'change', 'remove', 'send', 'reach', 'sign_in'] as const

const lineKey = key(
  z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'a key is lower case, digits and dashes'),
  'Its lasting name, by which an update replaces it.',
)

const names = (what: string) => key(z.array(z.string()).optional(), what)

export const KitBoundarySpec = part(
  z.strictObject({
    key: lineKey,
    side: key(
      z.enum(['never', 'ask']),
      "never: refused before it runs, naming the line. ask: a card in its words first, even where no gate would ask (never for a plain read). A May stays the firm's to give.",
    ),
    does: key(
      z.array(z.enum(KIT_DOES)).min(1),
      'What it covers: read, change, remove, send, reach (open a site), sign_in (sign in to an account).',
    ),
    through: names('The tools or connectors it covers (gmail, browse); left out, any.'),
    to_inside: names('Domains inside the firm it covers, for a send.'),
    to_outside: names('Domains outside the firm it covers, for a send.'),
    to: names('Whole addresses it covers, for a send.'),
    sites: names('Sites it covers, by host.'),
    tables: names("The kit's own tables it covers, by name."),
    fields: names("The kit's own fields it covers, by name: a change to them alone (does change)."),
    on_its_own: key(
      z.boolean().optional(),
      "Only what Alpha does on its own: an automation's run, its script, the task it woke and any task that one handed on; never the person's own asks.",
      'the person may do it when they ask, but Alpha should not do it unasked.',
    ),
  }),
  {
    title: 'A boundary',
    description:
      "One of the kit's lines in rules.yaml: Never or Ask first, for what code can match of a call (what it does, through what, to whom, which sites, tables and fields, and whether on its own). It never names a row's values: that is a rule of the module.",
    when: 'the module does something that leaves the firm or cannot be undone (sends mail, pays, deletes), and the person should be asked first or it should never happen.',
  },
)

export const KitHowSpec = part(
  z.strictObject({
    key: lineKey,
    words: key(z.string().trim().min(1), 'The line, in plain words Alpha follows.'),
  }),
  {
    title: 'A How to work line',
    description:
      "One of the kit's lines in rules.yaml: how the work is done, in words Alpha follows in that place. Nothing in code holds it.",
    when: "the module's work has a way the firm wants it done that no table or check can say: a tone for letters, what to look at first.",
  },
)

export const KitRules = part(
  z.strictObject({
    boundaries: key(z.array(KitBoundarySpec).default([]), 'Its boundaries: see A boundary.'),
    how: key(z.array(KitHowSpec).default([]), 'Its How to work lines: see A How to work line.'),
  }),
  {
    title: 'rules.yaml',
    description:
      "A kit's own lines (kit API 4), beside module.yaml for the module and in an agent's folder for that agent. An install puts them in, switched on; an update replaces each by its key and never touches the firm's own; the firm switches one off, never deletes it.",
    when: 'the module ships boundaries or How to work lines of its own.',
  },
)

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
