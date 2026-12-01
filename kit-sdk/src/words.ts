// Every part of the kit format carries its own words: what it is, and when to use it (the Module
// builder redesign, step 1, 1 Dec). They live on the part's schema, so docs/kit-format.md, the guide
// topics every agent reads and the walls are all made from the one place a part is written.
import { z } from 'zod'

// A part's words: its name in the docs, one sentence on what it is, and when to use it.
export interface Words {
  title: string
  description: string
  when: string
}

// What a schema says of itself: a key's words, or a part's.
export interface Said {
  title?: string | undefined
  description?: string | undefined
  when?: string | undefined
}

// When to use a part is kept in a registry of its own: a part's title and description are JSON
// Schema's own words, which a tool's schema may carry to the model, and this is not.
const WHEN = z.registry<{ when: string }>()

// A part of the format, with its words.
export function part<T extends z.ZodType>(schema: T, words: Words): T {
  const s = schema.meta({ title: words.title, description: words.description })
  WHEN.add(s, { when: words.when })
  return s
}

// A key's words, and when to use it when that is a choice the writer makes.
// A key on a part (a block's value, a table's text) takes the part's words as its own unless it says
// its own: zod's registries read through to the schema a key was made from, so a key's when is
// always set, empty when it has none, and never borrowed from the part.
export function key<T extends z.ZodType>(schema: T, description: string, when?: string): T {
  const s = schema.meta({ description })
  WHEN.add(s, { when: when ?? '' })
  return s
}

type Def = { type: string } & Record<string, unknown>
const defOf = (s: z.ZodType): Def => (s as unknown as { _zod: { def: Def } })._zod.def

// What only wraps a schema: it may be left out, has a default, may be null, or is read first.
const WRAPS = new Set(['optional', 'default', 'prefault', 'nullable', 'readonly', 'catch'])

// The schema one step inside its wrapper, or none when it wraps nothing.
function inner(s: z.ZodType): z.ZodType | undefined {
  const d = defOf(s)
  if (WRAPS.has(d.type)) return d.innerType as z.ZodType
  // z.preprocess(fn, schema) reads into its out; schema.transform(fn) reads from its in
  if (d.type === 'pipe')
    return defOf(d.out as z.ZodType).type === 'transform'
      ? (d.in as z.ZodType)
      : (d.out as z.ZodType)
  return undefined
}

// The words a schema says of itself, looking through what only wraps it.
export function wordsOf(s: z.ZodType): Said {
  for (let at: z.ZodType | undefined = s; at; at = inner(at)) {
    const m = at.meta() as Said | undefined
    if (m?.description || m?.title)
      return { title: m.title, description: m.description, when: WHEN.get(at)?.when }
  }
  return {}
}

// The schema itself, through what only wraps it.
export function bare(s: z.ZodType): z.ZodType {
  let at = s
  for (let next = inner(at); next; next = inner(at)) at = next
  return at
}

const kindOf = (s: z.ZodType): string => defOf(bare(s)).type

// A key the writer may leave out.
export const isOptional = (s: z.ZodType): boolean =>
  (s as unknown as { _zod: { optin?: string } })._zod.optin === 'optional'

// The object a key holds, when it holds one: itself, a list's item or a map's value.
export function objectIn(s: z.ZodType): z.ZodObject | undefined {
  const b = bare(s)
  const d = defOf(b)
  if (d.type === 'object') return b as z.ZodObject
  if (d.type === 'array') return objectIn(d.element as z.ZodType)
  if (d.type === 'record') return objectIn(d.valueType as z.ZodType)
  return undefined
}

// A part of its own, which the docs name by its title rather than listing its keys again.
export const isPart = (s: z.ZodType): boolean => !!wordsOf(s).title && !!wordsOf(s).when

// The options of a union, through what wraps it.
export function optionsOf(s: z.ZodType): z.ZodType[] {
  const d = defOf(bare(s))
  return d.type === 'union' ? (d.options as z.ZodType[]) : []
}

// The title of the part a schema is, or a key made from one, looking through what wraps it.
function titleIn(s: z.ZodType): string | undefined {
  for (let at: z.ZodType | undefined = s; at; at = inner(at)) {
    const t = (at.meta() as Said | undefined)?.title
    if (t) return t
  }
  return undefined
}

const named = (title: string) => title.replace(/^(A|An|The) /, (a) => a.toLowerCase())

// How a key's value is written, in a few words.
export function typeWords(s: z.ZodType): string {
  const title = titleIn(s)
  if (title) return named(title)
  const b = bare(s)
  const d = defOf(b)
  switch (d.type) {
    case 'string':
      return 'words'
    case 'number':
      return 'a number'
    case 'boolean':
      return 'true or false'
    case 'enum': {
      const values = Object.values(d.entries as Record<string, string>)
      return `one of ${values.map((v) => `\`${v}\``).join(', ')}`
    }
    case 'literal':
      return (d.values as unknown[]).map((v) => `\`${String(v)}\``).join(' or ')
    case 'array': {
      const item = bare(d.element as z.ZodType)
      const e = defOf(item)
      if (e.type === 'enum')
        return `a list from ${Object.values(e.entries as Record<string, string>)
          .map((v) => `\`${v}\``)
          .join(', ')}`
      return `a list of ${plural(typeWords(item))}`
    }
    case 'record':
      return `a map of names to ${plural(typeWords(d.valueType as z.ZodType))}`
    case 'union': {
      // one thing, or a list of them (a trigger or several)
      const options = d.options as z.ZodType[]
      const listOf = (o: z.ZodType) => {
        const x = defOf(bare(o))
        return x.type === 'array' ? bare(x.element as z.ZodType) : undefined
      }
      const one = options.find((o) => options.some((x) => x !== o && listOf(x) === bare(o)))
      if (one && options.length === 2) return `${typeWords(one)}, or a list of them`
      return options.map(typeWords).join(', or ')
    }
    case 'object':
      return 'the keys below'
    case 'unknown':
    case 'any':
      return 'any value'
    case 'tuple':
      return `${(d.items as unknown[]).length} numbers`
    default:
      return d.type
  }
}

// A thing's words for many of it: a field, fields; a boundary, boundaries.
function plural(words: string): string {
  if (words === 'words' || words === 'any value' || words.startsWith('one of')) return words
  if (words === 'a number') return 'numbers'
  if (words === 'the keys below') return 'the keys below'
  const bare_ = words.replace(/^(a|an|the) /, '')
  return bare_.replace(/(\w+)$/, (w) =>
    w.endsWith('s') ? w : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : `${w}s`,
  )
}

// One key of a part, with its path from the part (choosers[].label) and its words.
export interface Key {
  path: string
  schema: z.ZodType
  optional: boolean
  type: string
  words: Said
}

// Every key of an object part, nested keys by their path, down to the parts it names.
export function keysOf(o: z.ZodObject, at = ''): Key[] {
  const out: Key[] = []
  for (const [name, s] of Object.entries(o.shape as Record<string, z.ZodType>)) {
    const path = `${at}${name}`
    const words = wordsOf(s)
    out.push({ path, schema: s, optional: isOptional(s), type: typeWords(s), words })
    // a list or map of a part of its own is named by it; any other object's keys follow
    const child = objectIn(s)
    if (child && !isPart(child)) {
      const list = kindOf(s) === 'array' ? '[]' : kindOf(s) === 'record' ? '.*' : ''
      out.push(...keysOf(child, `${path}${list}.`))
    }
  }
  return out
}

// What is wrong with a part's words: the part itself says what it is and when to use it, and
// every key under it says what it is.
export function wordsProblems(name: string, s: z.ZodType): string[] {
  const problems: string[] = []
  const w = wordsOf(s)
  if (!w.title || !w.description || !w.when)
    problems.push(`${name} needs its words: a title, what it is (description) and when to use it.`)
  const o = objectIn(s)
  if (o)
    for (const k of keysOf(o))
      if (!k.words.description) problems.push(`${w.title ?? name}: ${k.path} has no words.`)
  return problems
}
