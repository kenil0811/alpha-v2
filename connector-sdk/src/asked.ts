// Calendars and address books read when asked, the same way whoever holds them: the events between
// two times, and people found by any words. Nothing read so is kept (Kenil, 12 Dec: connecting an
// app copies nothing).
import { z } from 'zod'
import { type Call, defineTool, type Item, Problem } from './connector.ts'

const at = (t: string) => {
  const d = new Date(t)
  if (Number.isNaN(d.getTime()))
    throw new Problem('from and to are times like 2026-10-20T09:00:00Z.')
  return d
}

// The events between two times, from the connector's own way of reading them.
export const eventsTool = (
  whose: string,
  read: (c: Call, from: Date, to: Date) => Promise<Item[]>,
) =>
  defineTool({
    description: `The events on the person’s ${whose} between two times (ISO 8601), with their attendees, read now.`,
    input: { from: z.string(), to: z.string() },
    effect: 'read',
    words: () => 'Looked at the calendar',
    run: async (c, { from, to }) => {
      const range = [at(from), at(to)] as const
      const found = await c.call('events', { from, to }, () => read(c, ...range))
      return found.map((i) => i.values)
    },
  })

// People by any words of theirs: a name, a company, an email or a number.
export const findTool = (whose: string, read: (c: Call) => Promise<Item[]>) =>
  defineTool({
    description: `Find people in the person’s ${whose} by any words: a name, a company, an email or a number, read now.`,
    input: { words: z.string() },
    effect: 'read',
    words: ({ words }) =>
      `Looked up “${words.length > 40 ? `${words.slice(0, 39)}…` : words}” in contacts`,
    run: async (c, { words }) => {
      const w = words.trim().toLowerCase()
      const people = await c.call('find', { words }, () => read(c))
      return people
        .filter((i) => Object.values(i.values).some((v) => String(v).toLowerCase().includes(w)))
        .slice(0, 50)
        .map((i) => i.values)
    },
  })
