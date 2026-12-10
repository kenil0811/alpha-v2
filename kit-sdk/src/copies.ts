// Copies (rule W15): a list written out as steps. Two steps that start the same way and run the same
// code on different things (a board each, an inbox each) are one step reading a list, so they are
// refused where a module's files are kept and by the kit check, told to make them rows. Steps that
// start in different ways (a weekly and a monthly summary, two buttons on a row) are two things done
// with one script, and stand.
import type { z } from 'zod'
import type { Trigger } from './automation.ts'

type Start = z.infer<typeof Trigger>

export interface CopyStep {
  workflow: string // by its name, as the person calls it
  file: string // the file it is kept in, as workflows/<name>.md
  step: string
  trigger: Start | Start[] | null
  script: string | null
  input: unknown // what its file hands the script, fixed
  code: string | null // the script's words, where it is there to read
}

// A script's code with its words, numbers and comments taken out, so two that differ only in
// what they are pointed at read the same.
export const bareCode = (code: string): string =>
  code
    .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')
    .replace(/(['"`])(?:\\.|(?!\1)[^\\])*\1/g, "''")
    .replace(/\b\d+(\.\d+)?\b/g, '0')
    .replace(/\s+/g, ' ')
    .trim()

// How a workflow starts, its time of day aside: a reader a board each is staggered by minutes.
function startOf(t: Start): string {
  if ('every' in t) return `every ${t.every}`
  if ('cron' in t) return 'a pattern'
  if ('changes' in t) return `changes ${[t.changes].flat().sort().join(', ')}`
  if ('becomes' in t) return `${t.in} becomes ${t.becomes}`
  if ('row' in t) return `${t.row}: ${t.button}`
  return 'filed'
}
const startsOf = (t: CopyStep['trigger']): string =>
  t ? [t].flat().map(startOf).sort().join('; ') : ''

// a script that reads a site or a connection, by its code
const READS_OUTSIDE = /\balpha\.(browser|connections)\b/

// What makes two steps the same code: the one script, or a reader's code the same but for its
// words and numbers (another script that differs only in the address it opens).
function codeKey(s: CopyStep): string | null {
  if (!s.script) return null
  return s.code && READS_OUTSIDE.test(s.code) ? `code ${bareCode(s.code)}` : `script ${s.script}`
}

const path = (s: CopyStep) => (s.script ?? '').replace(/^\.\//, '')
const differ = (a: CopyStep, b: CopyStep) =>
  path(a) !== path(b) || JSON.stringify(a.input ?? null) !== JSON.stringify(b.input ?? null)

// The copies among these steps, each a plain sentence; with a file given, only those it is part of.
export function copyProblems(steps: CopyStep[], file?: string): string[] {
  const groups = new Map<string, CopyStep[]>()
  for (const s of steps) {
    const code = codeKey(s)
    if (!code) continue
    const k = `${startsOf(s.trigger)}\n${code}`
    groups.set(k, [...(groups.get(k) ?? []), s])
  }
  const out: string[] = []
  for (const g of groups.values()) {
    const copies = g.filter((s, i) => g.some((o, j) => j !== i && differ(s, o)))
    if (copies.length < 2 || (file && !copies.some((s) => s.file === file))) continue
    const named = copies.map((s) => (s.workflow === s.step ? s.step : `${s.workflow}: ${s.step}`))
    out.push(
      `${named.slice(0, -1).join(', ')} and ${named.at(-1)} run the same code on different things, which is one list written out as copies. Make each a row of a setup table and keep one step that reads it (reads: that table): its script runs once for each row that is on, handed it as alpha.input.row.`,
    )
  }
  return out
}
