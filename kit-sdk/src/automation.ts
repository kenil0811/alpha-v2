// An automation's file as the kit API says it: its front matter is declared here and enforced by the
// core; the body stays the brief, prose for the model's judgement. A trigger may be one, or a list.
// Every part and key carries its words (words.ts).
import { z } from 'zod'
import { key, part } from './words.ts'

export const WEEK_DAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const

export const OnAClock = part(
  z.object({
    every: key(
      z.enum(['hour', 'day', 'weekday', 'week', 'month', ...WEEK_DAYS]),
      'How often: every hour, day, weekday, week (Monday), month (the 1st) or a named day.',
    ),
    at: key(
      z
        .string()
        .regex(/^\d{2}:\d{2}$/)
        .optional(),
      "The time, as 07:30, in the firm's own time; left out, the start of the hour or day.",
    ),
  }),
  {
    title: 'On a clock',
    description: "A time the work needs, in the firm's own time zone.",
    when: 'the work is due at a time whatever happens: a morning read, a weekly summary, a reminder before month end.',
  },
)

export const OnAPattern = part(
  z.object({ cron: key(z.string(), "A cron pattern, as */15 * * * *, in the firm's own time.") }),
  {
    title: 'On a pattern',
    description: 'A time no simple clock says: every 15 minutes, the last Friday of each month.',
    when: 'every, at and a named day cannot say the time.',
  },
)

export const WhenARowChanges = part(
  z.object({
    changes: key(
      z.union([z.string(), z.array(z.string())]),
      'The table, or tables, whose rows added or changed start it.',
    ),
  }),
  {
    title: 'When a row changes',
    description: 'A row added or changed in a table, by anyone: the run is handed what changed.',
    when: 'the work follows from a change (a new invoice to check, a stage moved on), rather than from a time.',
  },
)

export const WhenADocumentIsFiled = part(z.object({ filed: key(z.literal(true), 'true.') }), {
  title: 'When a document is filed',
  description:
    'A document filed and read (an export dropped in, a file placed on a row): the run gets alpha.input.filed, each with its file, name, kind and rows.',
  when: 'the work starts from a document arriving, such as a monthly export to read into rows.',
})

export const ARowsButton = part(
  z.object({
    row: key(z.string(), 'The table whose rows carry the button, by name.'),
    button: key(z.string().min(1).max(40), 'Its words, as the button says them: Add next month.'),
    words: key(
      z.string().min(1).optional(),
      'What its box asks, when the person says what they want as they press it: the run is handed their words as alpha.input.words. Such a button shows where a tab draws its box, not in the menu.',
      'the work is done as the person asks this time (change the resume the way they say).',
    ),
  }),
  {
    title: "A row's button",
    description:
      "A button on each row of a table (in its ⋮ and its panel), pressed by a person: the run gets that row as alpha.input.row ({ id, table }). Never due by itself (kit API 5). A page on the row's tab can press it too ({ button: { label, runs } }).",
    when: 'a person should start the work for one row when they choose: add the next month, draft the reminder, check this one now.',
  },
)

export const WhenARowBecomes = part(
  z.object({
    becomes: key(
      z.string().min(1),
      'The value a row reaches: one of the choices of a choice field.',
    ),
    in: key(z.string(), 'The table whose rows it watches, by name.'),
    field: key(
      z.string().optional(),
      'The choice field, by name; left out, the one field of the table that offers that value.',
      'two choice fields of the table offer the same value.',
    ),
  }),
  {
    title: 'When a row becomes a state',
    description:
      'A row of a table reaching a value of one of its choice fields, whoever set it, a run or a person: each run is handed every row that became it since the last run, oldest first, as alpha.input.rows, and a row that leaves the state and comes back is handed again.',
    when: 'one workflow picks up where another leaves off (a job marked Shortlisted goes on to an application, a lead sorted to Sales goes to its team), so a row moved by hand takes the same path.',
  },
)

export const Trigger = z.union([
  OnAClock,
  OnAPattern,
  WhenARowChanges,
  WhenARowBecomes,
  WhenADocumentIsFiled,
  ARowsButton,
])
export type Trigger = z.infer<typeof Trigger>

export const Runs = z.object({
  script: key(z.string(), 'Its script, as scripts/<name>/run.js.'),
  input: key(
    z.record(z.string(), z.unknown()).optional(),
    'What the script is handed in alpha.input, besides its settings.',
  ),
})
export type Runs = z.infer<typeof Runs>

export const BUDGET = { minutes: 15, runs: 24 } as const

// The keys a workflow and an agent's routine share: what it may touch and send, what it needs,
// its settings and its budget.
export const Touches = key(
  z.array(z.string()).optional(),
  "The tables it may write, a wall; left out, its own module's tables.",
  'it writes a table of another module, or must be held to fewer than its own.',
)
export const Effects = key(
  z.array(z.string()).optional(),
  'The calls with an effect it may make (draft.email, browser.open, connections.read, connections.act, rows.remove); any other is refused before a card. Left out (an older file): allowed, and said in the run.',
  'always, for a run that reads the web or a connection, acts through a connection, removes a row, or drafts mail.',
)
export const Needs = key(
  z
    .object({
      connectors: key(
        z.array(z.string()).default([]),
        'Connectors none of it works without: a run does not start until each is connected.',
      ),
      some_rows: key(
        z.array(z.string()).default([]),
        "Connectors only some rows of the list its first step reads need (a LinkedIn search among other sites). Without one the run goes on and the other rows are read; the script throws for a row that needs it, saying it isn't connected.",
        'its list holds rows of more than one kind, and not every kind is read through that connection.',
      ),
      tables: key(z.array(z.string()).default([]), 'Tables it needs, by name.'),
    })
    .default({ connectors: [], some_rows: [], tables: [] }),
  'What it depends on, checked at install and shown when missing.',
  "it cannot run without a connection or another module's table.",
)
export const Settings = key(
  z
    .record(
      z.string(),
      z.object({
        default: key(z.unknown().optional(), 'Its value until the person changes it.'),
        about: key(z.string().optional(), 'What it is, in a line.'),
        setup: key(
          z
            .object({
              table: key(z.string(), 'A setup table.'),
              key: key(z.string(), 'Its row, by key.'),
              field: key(z.string(), 'The field holding the value.'),
            })
            .optional(),
          'The setup row its value comes from.',
        ),
      }),
    )
    .optional(),
  'Its settings by name, each with a default, shown on Setup as a form; a value may come from a setup row.',
  'a number the person may change sits in the work (days before due, an amount): never a constant in the script.',
)
export const Budget = key(
  z
    .object({
      minutes: key(z.number().positive().default(BUDGET.minutes), 'The longest one run may take.'),
      runs: key(z.number().int().positive().default(BUDGET.runs), 'The most runs in a day.'),
    })
    .default({ minutes: BUDGET.minutes, runs: BUDGET.runs }),
  `How long one run may take and how many a day: ${BUDGET.minutes} minutes and ${BUDGET.runs} runs when left out.`,
  'a run reads a long list or makes a tab for many rows.',
)
// What does the work: a tab made row by row, or an agent woken.
export const Makes = key(
  z
    .object({
      tab: key(
        z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'a tab key'),
        "One of the module's tabs, by key.",
      ),
      where: key(
        z.record(z.string(), z.unknown()).optional(),
        'Only the rows whose fields hold these values.',
      ),
      choice: key(
        z.record(z.string(), z.string()).optional(),
        "Each chooser's pick by its key; last is the newest it offers.",
      ),
    })
    .optional(),
  'A tab it makes in place of a script: its maker run row by row in one run, a row whose maker read nothing that changed since its kept result skipped, and at its minutes it stops and carries on next time.',
  "a tab should be ready before anyone opens it: last month's statement on each client, made on the 1st.",
)
export const Wakes = key(
  z.union([z.boolean(), z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'an agent key')]).default(false),
  "Hands what it found to an agent, as a task: true is the Chief of staff (until a person picks another on Setup), or the key of one of its kit's agents; in an agent's own folder, true is that agent.",
  'the work needs judgement (words to weigh, a reply to write), which a script cannot do; its script, when it has one, only looks and says whether to wake.',
)

export const AutomationFront = part(
  z
    .object({
      name: key(z.string().optional(), "What the person calls it; left out, its file's name."),
      description: key(z.string().optional(), "One line on what it does, for its agent's page."),
      trigger: key(
        z.union([Trigger, z.array(Trigger).min(1)]),
        'When it runs: one of the triggers below, or a list of them.',
      ),
      runs: key(
        Runs.optional(),
        'Its script and what it is handed; a routine that only wakes its agent may go without.',
        'the work is the same every time and code can do it (read a list, land rows, work out a figure).',
      ),
      makes: Makes,
      wakes: Wakes,
      touches: Touches,
      effects: Effects,
      needs: Needs,
      input: Settings,
      budget: Budget,
    })
    .refine((f) => f.runs || f.wakes || f.makes, {
      message: 'A routine runs a script, makes a tab or wakes its agent.',
    }),
  {
    title: "An agent's routine",
    description:
      "Work an agent does by itself on a clock: agents/<key>/automations/<name>.md, its front matter saying when, what it runs and what it may touch, and its body the brief. A module's own standing work is a workflow (A workflow).",
    when: "an agent should look at something on a clock of its own: a morning read, a weekly summary. What a changed row, a filed document or a row reaching a state starts is its module's work, a workflow.",
  },
)
export type AutomationFrontMatter = z.infer<typeof AutomationFront>

// A trigger, or a list of them, as a list.
export function triggersOf(t: Trigger | Trigger[] | null | undefined): Trigger[] {
  if (!t) return []
  return Array.isArray(t) ? t : [t]
}
