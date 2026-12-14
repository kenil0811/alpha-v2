// The lines of what fits as the person is changing them, before they are saved.
import type { FitView } from '@alpha/core/api'

export interface Line {
  key: string | null // none: not saved yet
  under: string
  words: string
}

export const linesOf = (v: FitView): Line[] =>
  v.lines.map(({ key, under, words }) => ({ key, under, words }))

export const sameLines = (a: Line[], b: Line[]) =>
  a.length === b.length &&
  a.every((l, i) => l.key === b[i]?.key && l.under === b[i]?.under && l.words === b[i]?.words)

// A line put before another of a heading, or at its end (`before` null); the lines of each heading
// stay together, the one they must meet first.
export function moved(lines: Line[], from: number, under: string, before: number | null): Line[] {
  const line = lines[from]
  if (!line) return lines
  const at = before === null ? null : lines[before]
  const rest = lines.filter((_, i) => i !== from)
  const to = at ? rest.indexOf(at) : rest.findLastIndex((l) => l.under === under) + 1
  return rest.toSpliced(to < 0 ? rest.length : to, 0, { ...line, under })
}

// A line from why a row was wrong, waiting for the page it is written on to open.
const waiting = new Map<string, Line>()
export const suggest = (table: string, line: Line) => waiting.set(table, line)
export function suggested(table: string): Line | null {
  const l = waiting.get(table) ?? null
  waiting.delete(table)
  return l
}

// The lines with a suggested one in: in the place of the one it changes, else last under its heading.
export function withLine(lines: Line[], l: Line): Line[] {
  const at = l.key ? lines.findIndex((x) => x.key === l.key) : -1
  if (at >= 0) return lines.with(at, l)
  const last = lines.findLastIndex((x) => x.under === l.under)
  return lines.toSpliced(
    last < 0 ? (l.under === lines[0]?.under ? 0 : lines.length) : last + 1,
    0,
    {
      ...l,
      key: null,
    },
  )
}
