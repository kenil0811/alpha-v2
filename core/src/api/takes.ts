// What a form takes in a box, and whether an answer is one (a number where it wants a number): read
// from what the row says of it, in the form's own words. An answer that does not fit is said on its
// row and never goes to the form (docs/rules.md, W18).
import type { TakesKind } from './ask-types.ts'

export interface Takes {
  kind: TakesKind
  options: string[]
  says: string | null
  link: string | null
}

const plain = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()
const number = (s: string) => Number(s.replaceAll(',', ''))

// A long list told instead of listed ("Every country with its code, such as India (+91)"): what it
// offers is not all there, so nothing is turned down for not being in it, and it is never pressed as an
// answer itself.
export const told = (choices: string): boolean =>
  /\bsuch as\b|\be\.g\.|\bfor example\b|^\s*(?:an?|the) (?:\w+ )?list of\b|^\s*(?:every|all|any) \w+ (?:with|and|in)\b/im.test(
    choices,
  )

export function takesOf(is: string, rule: string, choices: string): Takes {
  const options = told(choices)
    ? []
    : [...new Set(choices.split('\n').map((c) => c.trim()))].filter(Boolean)
  const kind: TakesKind = /\bwhole\b/i.test(is)
    ? 'whole'
    : /\bnumber\b/i.test(is)
      ? 'number'
      : /\bdate\b/i.test(is)
        ? 'date'
        : /\bfile\b/i.test(is)
          ? 'file'
          : /\bkept\b/i.test(is)
            ? 'site'
            : /\bchoices?\b/i.test(is) && options.length
              ? 'choice'
              : 'words'
  // where it is changed stands at the end of what is said of it
  const at = /^(.*?)[:,]?\s*(https?:\/\/\S+)$/s.exec(rule.trim())
  const says = (at ? (at[1] as string) : rule).trim().replace(/[.\s]+$/, '')
  return { kind, options, says: says || null, link: at?.[2] ?? null }
}

// Why the form would not take an answer; null when it would.
export function unfit(t: Takes, words: string): string | null {
  const w = words.trim()
  if (!w || t.kind === 'file' || t.kind === 'site') return null
  if (t.kind === 'choice')
    return t.options.some((o) => plain(o) === plain(w)) ? null : 'It takes one of its own choices'
  const said = t.says ?? ''
  if (t.kind === 'number' || t.kind === 'whole') {
    const whole = t.kind === 'whole'
    if (!(whole ? /^\d+$/ : /^-?\d+(?:\.\d+)?$/).test(w))
      return `It takes a ${whole ? 'whole ' : ''}number, with nothing else beside it`
    const n = number(w)
    const N = '(-?\\d[\\d,.]*\\d|\\d)'
    const range = new RegExp(`(?:between|from)?\\s*${N}\\s*(?:and|to|-|–)\\s*${N}`, 'i').exec(said)
    if (range && (n < number(range[1] as string) || n > number(range[2] as string)))
      return `It takes a number from ${range[1]} to ${range[2]}`
    const over = new RegExp(`(?:larger|greater|more|bigger) than\\s*${N}`, 'i').exec(said)
    if (over && n <= number(over[1] as string)) return `It takes a number above ${over[1]}`
    return null
  }
  if (t.kind === 'date')
    return /\d/.test(w) &&
      (/^\d{1,4}[-/.]\d{1,2}(?:[-/.]\d{1,4})?$/.test(w) || !Number.isNaN(Date.parse(w)))
      ? null
      : 'It takes a date'
  const most = /(?:(at least|minimum(?: of)?)\s*)?(\d[\d,]*)\s*(?:characters|letters)/i.exec(said)
  if (!most) return null
  const limit = number(most[2] as string)
  return most[1]
    ? w.length < limit
      ? `It takes at least ${limit} characters, and this has ${w.length}`
      : null
    : w.length > limit
      ? `It takes ${limit} characters at most, and this has ${w.length}`
      : null
}
