// The walls on an agent's save to memory (memory step 2, Kenil's calls of 1 Dec, 6 and 15): a
// memory keeps no secret, is never an order, and names its days. Each refuses in words that say
// what to do instead; the lists are core/config/words.yaml's (memory), beside the never-use list's
// key and token shapes. A person's own words are never checked.
import { config } from '../../config.ts'
import { Refused } from '../kinds.ts'

// A word or a phrase as a pattern: its spaces any run of spaces
const pattern = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')

// A day as it reads: Tuesday, 1 December 2026.
export const dayWords = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

// The first words that mean another day as time goes on ("next week"), or none. A capital in
// mid-sentence is a name ("the bakery called Today's"); opening a sentence, it is not.
export function relativeDay(text: string): string | null {
  const d = config.words().memory.dates
  const found = [...d.words.map((w) => `\\b${pattern(w)}\\b`), ...d.patterns]
    .flatMap((p) => [...text.matchAll(new RegExp(p, 'gi'))])
    .filter((m) => {
      const opens = /(^|[.!?:;\n(“"]\s*)$/.test(text.slice(0, m.index))
      return opens || !/^[A-Z]/.test(m[0])
    })
    .sort((a, b) => a.index - b.index)
  return found[0]?.[0] ?? null
}

// A card's number, by its check digit (Luhn): 13 to 19 digits, spaces or dashes between.
function cardIn(text: string): boolean {
  for (const m of text.matchAll(/\b(?:\d[ -]?){12,18}\d\b/g)) {
    const digits = m[0].replace(/\D/g, '')
    if (digits.length < 13) continue
    let sum = 0
    for (let i = 0; i < digits.length; i++) {
      let n = Number(digits[digits.length - 1 - i])
      if (i % 2) n = n * 2 > 9 ? n * 2 - 9 : n * 2
      sum += n
    }
    if (sum % 10 === 0) return true
  }
  return false
}

// A password with its value, a key or a token, a card or a bank account's number.
export function secretIn(text: string): boolean {
  const shapes = [...config.never().flatMap((k) => k.shapes), ...config.words().memory.secrets]
  return cardIn(text) || shapes.some((s) => new RegExp(s).test(text))
}

// The order a memory opens with ("Always", "From now on"), or none.
export function orderIn(text: string): string | null {
  const t = text.trim().replace(/[’‘]/g, "'")
  return (
    config.words().memory.orders.find((o) => new RegExp(`^${pattern(o)}\\b`, 'i').test(t)) ?? null
  )
}

// Every wall on an agent's save, in turn: what it says to do instead, refused.
export function agentSaveWalls(text: string, today: string): void {
  if (secretIn(text))
    throw new Refused(
      'That looks like a password, a key, a card or an account number: keep it out of memory.',
    )
  const order = orderIn(text)
  if (order)
    throw new Refused(
      `That opens with “${order}”, an order: how the person wants things done is How to work, not a memory, so use the rule tool. A fact that opens with a name passes (“Acme never signs monthly”).`,
    )
  const day = relativeDay(text)
  if (day)
    throw new Refused(
      `Write the date, not “${day}”: today is ${dayWords(today)}. A memory is read long after, when “${day}” means another day; for a fact that ends, give until its last day too.`,
    )
}
