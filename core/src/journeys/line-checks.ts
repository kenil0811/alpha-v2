// A journey's checks on the firm's lines: a boundary or a How to work line, where it holds, its
// side and its words, as the world keeps them. Read from the world, never from the model's prose.
import { z } from 'zod'
import type { World } from '../world/world.ts'

type Saw = { check: string; ok: boolean; saw: string }

export const LineChecks = [
  z.object({
    line: z.object({
      kind: z.enum(['boundary', 'how']),
      for: z.enum(['everyone', 'me', 'module', 'agent']).optional(),
      side: z.enum(['never', 'ask', 'may']).optional(),
      words: z.string().optional(), // a pattern its words match
      count: z.number().optional(), // how many lines of this kind there are, all told
      from: z.enum(['kit', 'yours', 'noticed']).optional(), // a kit's own, the firm's, Alpha's
      off: z.boolean().optional(), // a line switched off (kept), in place of those switched on
    }),
  }),
  // a line of a table written as text: its words, whether it was read into a check, how many
  z.object({
    text_line: z.object({
      // its table; left out, any table written as text (one a module made here names itself)
      table: z.string().optional(),
      matches: z.string(),
      read: z.boolean().optional(),
      count: z.number().optional(),
      offered: z.string().optional(), // the kit's newer wording waiting beside it, a pattern
      reads: z.string().optional(), // its reading as field, test and value, a pattern ("Fee Sets 3")
    }),
  }),
  // where on a module's Rules the person writes lines of one kind: a table written as text, by its
  // name or one of its headings, whether or not it holds a line yet
  z.object({ rule_place: z.object({ matches: z.string() }) }),
] as const

interface Want {
  kind: 'boundary' | 'how'
  for?: 'everyone' | 'me' | 'module' | 'agent' | undefined
  side?: 'never' | 'ask' | 'may' | undefined
  words?: string | undefined
  count?: number | undefined
  from?: 'kit' | 'yours' | 'noticed' | undefined
  off?: boolean | undefined
}

export function lineCheck(check: object, world: World, user: string): Saw | null {
  if ('text_line' in check) return textLine(check.text_line as TextWant, world)
  if ('rule_place' in check)
    return rulePlace((check.rule_place as { matches: string }).matches, world)
  if (!('line' in check)) return null
  const w = check.line as Want
  const lines: {
    words: string
    user: string | null
    module: string | null
    agent: string | null
    side?: string
    kind?: string
    kit: object | null
  }[] = (w.kind === 'how' ? world.how.list() : world.rules.list()).filter(
    (r) => !r.offAt === !w.off,
  )
  const where = (r: (typeof lines)[number]) =>
    r.user
      ? r.user === user
        ? 'me'
        : 'someone'
      : r.agent
        ? 'agent'
        : r.module
          ? 'module'
          : 'everyone'
  const from = (r: (typeof lines)[number]) =>
    r.kit ? 'kit' : r.kind === 'inferred' ? 'noticed' : 'yours'
  const hit = lines.filter(
    (r) =>
      (!w.for || where(r) === w.for) &&
      (!w.side || r.side === w.side) &&
      (!w.from || from(r) === w.from) &&
      (!w.words || new RegExp(w.words, 'i').test(r.words)),
  )
  const ok = w.count === undefined ? hit.length > 0 : lines.length === w.count && hit.length > 0
  return {
    check: `a ${w.off ? 'switched-off ' : ''}${w.kind === 'how' ? 'How to work line' : 'boundary'}${w.for ? ` for ${w.for}` : ''}${w.side ? `, ${w.side}` : ''}${w.from ? `, ${w.from === 'kit' ? "a kit's" : w.from}` : ''}${w.words ? ` matching /${w.words}/` : ''}${w.count !== undefined ? `, ${w.count} of its kind` : ''}`,
    ok,
    saw: lines.map((r) => `${where(r)} (${from(r)}): ${r.words}`).join(' | ') || 'none',
  }
}

// A place on Rules for lines of one kind: a table written as text named so, or with such a heading.
function rulePlace(matches: string, world: World): Saw {
  const places = world.shape
    .tables()
    .filter((x) => !!x.written?.text)
    .flatMap((t) => [t.name, ...Object.keys(t.written?.text?.headings ?? {})])
  return {
    check: `a place on Rules (a table written as text, or one of its headings) matching /${matches}/`,
    ok: places.some((p) => new RegExp(matches, 'i').test(p)),
    saw: places.join(' | ') || 'none',
  }
}

interface TextWant {
  table: string
  matches: string
  read?: boolean | undefined
  count?: number | undefined
  offered?: string | undefined
  reads?: string | undefined
}

// A table's lines, as the world keeps them (world/text.ts).
function textLine(w: TextWant, world: World): Saw {
  const tables = w.table
    ? [world.shape.table(w.table)].filter((x) => !!x)
    : world.shape.tables().filter((x) => !!x.written?.text)
  const lines = tables.flatMap((t) => (t ? world.text.list(t.id) : []))
  const hit = lines.filter((l) => new RegExp(w.matches, 'i').test(l.words))
  const ok =
    w.count !== undefined
      ? hit.length === w.count
      : hit.length > 0 &&
        (w.read === undefined || hit.every((l) => (l.state === 'read') === w.read)) &&
        (w.offered === undefined ||
          hit.some((l) => !!l.offered && new RegExp(w.offered as string, 'i').test(l.offered))) &&
        (w.reads === undefined ||
          hit.some(
            (l) =>
              !!l.reading &&
              new RegExp(w.reads as string, 'i').test(
                `${l.reading.field} ${l.reading.test} ${l.reading.value}`,
              ),
          ))
  return {
    check: `${w.count !== undefined ? `${w.count} ` : 'a '}line of ${w.table ?? 'a table written as text'} matching /${w.matches}/${w.read === undefined ? '' : w.read ? ', read into a check' : ', not read'}${w.offered ? `, its kit offering /${w.offered}/` : ''}${w.reads ? `, reading /${w.reads}/` : ''}`,
    ok,
    saw:
      lines
        .map(
          (l) =>
            `${l.words} (${l.state}${l.why ? `: ${l.why}` : ''}${l.reading ? `: ${l.reading.field} ${l.reading.test} ${l.reading.value}` : ''}${l.offered ? `; offered “${l.offered}”` : ''})`,
        )
        .join(' | ') || 'none',
  }
}
