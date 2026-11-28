// A journey's checks on the firm's lines: a boundary or a How to work line, where it holds, its
// side and its words, as the world keeps them. Read from the world, never from the model's prose.
import { z } from 'zod'
import type { World } from '../world/world.ts'

type Saw = { check: string; ok: boolean; saw: string }

export const LineChecks = [
  z.object({
    line: z.object({
      kind: z.enum(['boundary', 'how']),
      for: z.enum(['everyone', 'me', 'module']).optional(),
      side: z.enum(['never', 'ask', 'may']).optional(),
      words: z.string().optional(), // a pattern its words match
      count: z.number().optional(), // how many lines of this kind there are, all told
    }),
  }),
  // a line of a table written as text: its words, whether it was read into a check, how many
  z.object({
    text_line: z.object({
      table: z.string(),
      matches: z.string(),
      read: z.boolean().optional(),
      count: z.number().optional(),
    }),
  }),
] as const

interface Want {
  kind: 'boundary' | 'how'
  for?: 'everyone' | 'me' | 'module' | undefined
  side?: 'never' | 'ask' | 'may' | undefined
  words?: string | undefined
  count?: number | undefined
}

export function lineCheck(check: object, world: World, user: string): Saw | null {
  if ('text_line' in check) return textLine(check.text_line as TextWant, world)
  if (!('line' in check)) return null
  const w = check.line as Want
  const lines: { words: string; user: string | null; module: string | null; side?: string }[] =
    w.kind === 'how' ? world.how.list() : world.rules.list().filter((r) => !r.offAt)
  const where = (r: (typeof lines)[number]) =>
    r.user ? (r.user === user ? 'me' : 'someone') : r.module ? 'module' : 'everyone'
  const hit = lines.filter(
    (r) =>
      (!w.for || where(r) === w.for) &&
      (!w.side || r.side === w.side) &&
      (!w.words || new RegExp(w.words, 'i').test(r.words)),
  )
  const ok = w.count === undefined ? hit.length > 0 : lines.length === w.count && hit.length > 0
  return {
    check: `a ${w.kind === 'how' ? 'How to work line' : 'boundary'}${w.for ? ` for ${w.for}` : ''}${w.side ? `, ${w.side}` : ''}${w.words ? ` matching /${w.words}/` : ''}${w.count !== undefined ? `, ${w.count} of its kind` : ''}`,
    ok,
    saw: lines.map((r) => `${where(r)}: ${r.words}`).join(' | ') || 'none',
  }
}

interface TextWant {
  table: string
  matches: string
  read?: boolean | undefined
  count?: number | undefined
}

// A table's lines, as the world keeps them (world/text.ts).
function textLine(w: TextWant, world: World): Saw {
  const t = world.shape.table(w.table)
  const lines = t ? world.text.list(t.id) : []
  const hit = lines.filter((l) => new RegExp(w.matches, 'i').test(l.words))
  const ok =
    w.count !== undefined
      ? hit.length === w.count
      : hit.length > 0 &&
        (w.read === undefined || hit.every((l) => (l.state === 'read') === w.read))
  return {
    check: `${w.count !== undefined ? `${w.count} ` : 'a '}line of ${w.table} matching /${w.matches}/${w.read === undefined ? '' : w.read ? ', read into a check' : ', not read'}`,
    ok,
    saw:
      lines.map((l) => `${l.words} (${l.state}${l.why ? `: ${l.why}` : ''})`).join(' | ') || 'none',
  }
}
