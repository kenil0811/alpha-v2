// An automation's file as the kit API says it: its front matter is declared here and enforced by the
// core; the body stays the brief, prose for the model's judgement. A trigger may be one, or a list.
import { z } from 'zod'

export const WEEK_DAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const

export const Trigger = z.union([
  z.object({
    every: z.enum(['hour', 'day', 'weekday', 'week', 'month', ...WEEK_DAYS]),
    at: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .optional(),
  }),
  z.object({ cron: z.string() }),
  z.object({ changes: z.union([z.string(), z.array(z.string())]) }), // a row added or changed in a table
  z.object({ filed: z.literal(true) }), // a document filed and read (an export dropped, say)
  // a button on each row of a table (its ⋮ and its panel), pressed by a person: the run gets that
  // row as input.row ({ id, table }); never due by itself (kit API 5)
  z.object({ row: z.string(), button: z.string().min(1).max(40) }),
])
export type Trigger = z.infer<typeof Trigger>

export const Runs = z.object({
  script: z.string(),
  input: z.record(z.string(), z.unknown()).optional(),
})
export type Runs = z.infer<typeof Runs>

export const BUDGET = { minutes: 15, runs: 24 } as const

export const AutomationFront = z
  .object({
    name: z.string().optional(),
    description: z.string().optional(), // one line for Settings and the kit directory
    trigger: z.union([Trigger, z.array(Trigger).min(1)]),
    runs: Runs.optional(), // its script; an automation that wakes an agent may go without
    // a tab its module puts on rows, made for each row it shows on (or those whose fields hold the
    // values `where` gives), with the chooser's pick (`last`: the newest it offers), row by row in
    // one run; a row whose maker read nothing that changed since its kept result is skipped, and at
    // its minutes the run stops and carries on from there next time (api 6, tabs on every row)
    makes: z
      .object({
        tab: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'a tab key'),
        where: z.record(z.string(), z.unknown()).optional(),
        choice: z.record(z.string(), z.string()).optional(),
      })
      .optional(),
    // it hands what it found to an agent, as a task: in a module, true (the Chief of staff, until
    // a person picks another on Setup) or the key of one of its kit's agents; in an agent's own
    // folder, true (that agent)
    wakes: z
      .union([z.boolean(), z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'an agent key')])
      .default(false),
    // the tables it may write: a wall. A file that names none writes its own module's tables, as a
    // try from the chat does
    touches: z.array(z.string()).optional(),
    // the gated calls it may make (draft.email, browser.open); any other is refused before a
    // card. A file that says nothing is an older one: allowed, and said in the run
    effects: z.array(z.string()).optional(),
    // what it depends on, checked at install and shown when missing
    needs: z
      .object({
        connectors: z.array(z.string()).default([]),
        tables: z.array(z.string()).default([]),
      })
      .default({ connectors: [], tables: [] }),
    // its settings, each with a default, so Settings shows them as a form; a value may come from
    // a setup row (its table, key and field)
    input: z
      .record(
        z.string(),
        z.object({
          default: z.unknown().optional(),
          about: z.string().optional(),
          setup: z.object({ table: z.string(), key: z.string(), field: z.string() }).optional(),
        }),
      )
      .optional(),
    budget: z
      .object({
        minutes: z.number().positive().default(BUDGET.minutes),
        runs: z.number().int().positive().default(BUDGET.runs),
      })
      .default({ minutes: BUDGET.minutes, runs: BUDGET.runs }),
  })
  .refine((f) => f.runs || f.wakes || f.makes, {
    message: 'An automation runs a script, makes a tab or wakes an agent.',
  })
export type AutomationFrontMatter = z.infer<typeof AutomationFront>

// A trigger, or a list of them, as a list.
export function triggersOf(t: Trigger | Trigger[] | null | undefined): Trigger[] {
  if (!t) return []
  return Array.isArray(t) ? t : [t]
}
