// A workflow's file as the kit API says it (kit API 7, the workflows design of 6 Dec): a module's
// standing work, workflows/<name>.md, its front matter saying when it starts and the steps it runs
// in order, each step with what it does, what does it and the rows it works on; its body is the
// brief. The core runs the steps one after another and keeps what each did. Every part and key
// carries its words (words.ts).
import { z } from 'zod'
import {
  Budget,
  Effects,
  Makes,
  Needs,
  Runs,
  Settings,
  Touches,
  Trigger,
  Wakes,
} from './automation.ts'
import { key, part } from './words.ts'

export const Outcome = part(
  z.object({
    name: key(z.string().min(1), 'What can happen to a row here, as the person says it.'),
    does: key(z.string().min(1), 'What it does to the row, in a sentence.'),
    sets: key(
      z.record(z.string(), z.string()).optional(),
      'The values it leaves on the row, by field: { Status: Shortlisted }; each a choice of that field.',
      'the outcome moves the row on (a state another workflow starts on, a team it is sorted to).',
    ),
  }),
  {
    title: 'An outcome',
    description:
      "What can happen to a row at a step: its name, a sentence on what it does, and the values it leaves on the row. Each heading the step decides by is one of its outcomes, with that heading's lines under it.",
    when: 'a step decides something about each row (a fit, a score, a team), so the person sees each way a row can go and what it leaves.',
  },
)

export const StepLines = key(
  z
    .object({
      table: key(z.string(), 'A table of the module written as text, by name.'),
      headings: key(
        z.array(z.string()).min(1),
        "The headings of it the step decides by, each one of the step's outcomes (or its only_for).",
      ),
    })
    .optional(),
  'The lines it decides by: a table written as text and the headings of it this step reads. The lines stay what they are; they show in this step.',
  "the step decides by the person's own words (what must be true, what counts a lot), which they change without changing code.",
)

export const Step = part(
  z
    .object({
      name: key(z.string().min(1), 'What the person calls it: Source jobs. Once in a workflow.'),
      does: key(
        z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]),
        'What it does, a few sentences in the order things happen, as the person reads it in the step.',
      ),
      runs: key(
        Runs.optional(),
        'Its script and what it is handed.',
        'the work is the same every time and code can do it (read a list, land rows, work out a figure).',
      ),
      makes: Makes,
      wakes: Wakes,
      reads: key(
        z.string().optional(),
        'A setup table of its module whose rows it works through one by one, a source each: its script is called once for each row that is on, handed it as alpha.input.row.',
        'the step reads several sources of the same kind (boards, inboxes, folders): one row each, never a step each.',
      ),
      on: key(
        z.string().optional(),
        'The table whose rows it works on and leaves in a state.',
        'the step works on rows the steps before it added or changed. The first step of a workflow that starts when rows become a state works through those rows one by one, as a step that reads a list does.',
      ),
      lines: StepLines,
      outcomes: key(
        z.array(Outcome).optional(),
        'What can happen to a row here, in the order that settles a clash.',
        'the step decides something about each row.',
      ),
      only_for: key(
        z.string().optional(),
        'A heading of its lines that says which rows the step is for; the rest pass by it, counted.',
        'the step is for some rows only (a team, a kind), said in lines the person can change.',
      ),
    })
    .refine((s) => s.runs || s.wakes || s.makes, {
      message: 'A step runs a script, makes a tab or wakes an agent.',
    })
    .refine((s) => !s.makes || (!s.runs && !s.wakes), {
      message: 'A step that makes a tab does only that: no script and no agent beside it.',
    })
    .refine((s) => !s.only_for || s.lines?.headings.includes(s.only_for), {
      message: 'only_for names one of the headings of the step’s lines.',
    })
    // every line sits under an outcome, with the sentence on what it does (rule W8)
    .refine(
      (s) =>
        (s.lines?.headings ?? []).every(
          (h) =>
            h === s.only_for ||
            (s.outcomes ?? []).some((o) => o.name.toLowerCase() === h.toLowerCase()),
        ),
      {
        message:
          'Each heading a step decides by is one of its outcomes, with a sentence on what it does: name it under outcomes.',
      },
    ),
  {
    title: 'A step',
    description:
      'One stage of a workflow: what it does in a few sentences, what does it (a script, a tab it makes, or an agent it wakes, whose script, when it has one, only looks), the list it works through, the lines it decides by and its outcomes. A step is handed what the steps before it added and changed in the same run, as alpha.input.handed.',
    when: 'always: a workflow is its steps, one or many, in the order they run.',
  },
)

export const WorkflowFront = part(
  z
    .object({
      name: key(z.string().optional(), "What the person calls it; left out, its file's name."),
      description: key(
        z.string().optional(),
        'One line on what it does, never when: its start says when, beside it on its page and in Settings. For its page and the kit directory.',
      ),
      trigger: key(
        z.union([Trigger, z.array(Trigger).min(1)]),
        'When it starts: one of the starts below, or a list of them.',
      ),
      steps: key(
        z.array(Step).min(1),
        'Its steps, in the order they run: at least one. A workflow of one step lists that one.',
      ),
      touches: Touches,
      copies: key(
        z.string().min(1).optional(),
        'The connector whose data it only keeps in step in its table (linkedin): Settings › Workflows then lists it under Kept in sync, with that table.',
        'all it does is copy from a connection that has no ready-made sync for it; never a workflow that also ranks, files or acts on what it reads.',
      ),
      effects: Effects,
      needs: Needs,
      input: Settings,
      budget: Budget,
    })
    .strict()
    .refine((f) => new Set(f.steps.map((s) => s.name)).size === f.steps.length, {
      message: 'Two steps of a workflow have the same name.',
    }),
  {
    title: 'A workflow',
    description:
      "A module's standing work: workflows/<name>.md, its front matter saying when it starts, the steps it runs in order and what it may touch and send, and its body the brief, what it is for in plain words. The walls on what it may touch and send hold on every step, and its budget is the whole run's.",
    when: 'the module should do something without being asked: read its sources each morning, rank what came in, pick up a row that reached a state, make a tab, put a button on each row. A one-off is a run, not a workflow.',
  },
)
export type WorkflowFrontMatter = z.infer<typeof WorkflowFront>
export type StepFront = z.infer<typeof Step>

// A table as the walls on a workflow see it: from a kit's module.yaml, or from the world.
export interface ShapeTable {
  name: string
  setup: boolean
  headings: string[] | null // a table written as text: its headings
  fields: { name: string; kind: string; choices: string[] }[]
}

const named = (tables: ShapeTable[], name: string) =>
  tables.find((t) => t.name.toLowerCase() === name.toLowerCase())

// The choice fields of a table that offer a value: the one named, or every one that does.
export function offering(t: ShapeTable, value: string, field?: string): ShapeTable['fields'] {
  return t.fields.filter(
    (f) =>
      f.kind === 'choice' &&
      (!field || f.name.toLowerCase() === field.toLowerCase()) &&
      f.choices.some((c) => c.toLowerCase() === value.toLowerCase()),
  )
}

// Words that say when something runs: a time of day, a day, a period, or a change it runs on.
const SAYS_WHEN =
  /\b(?:every|each)\s+(?:day|morning|afternoon|evening|night|week|weekday|weekend|month|year|hour|minute|monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?\b|\b(?:daily|weekly|monthly|yearly|hourly|nightly|whenever)\b|\bat\s+\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)\b|\bat\s+\d{1,2}[:.]\d{2}\b|\bon\s+(?:mondays|tuesdays|wednesdays|thursdays|fridays|saturdays|sundays|weekdays)\b/i

// What a workflow's start and steps name that is not there (rule W2), in plain sentences: a list
// a step reads is a setup table of the module, its lines a table written as text with those
// headings, the table it works on one the module has or names in uses, and each value an outcome
// sets or a start becomes one of the choices of a choice field. A table of another module (used)
// is taken as there; its fields are that module's to say.
export interface WorkflowRefs {
  description?: string | null | undefined
  trigger: z.infer<typeof Trigger> | z.infer<typeof Trigger>[] | null
  steps: {
    name: string
    reads?: string | null | undefined
    on?: string | null | undefined
    lines?: { table: string; headings: string[] } | null | undefined
    outcomes?: { name: string; sets?: Record<string, string> | null | undefined }[] | undefined
  }[]
}
export function workflowProblems(
  name: string,
  w: WorkflowRefs,
  own: ShapeTable[],
  used: Set<string>,
): string[] {
  const out: string[] = []
  // its description says what it does, never when (rule W12): its start says that, beside it
  const when = w.description ? SAYS_WHEN.exec(w.description) : null
  if (when)
    out.push(
      `${name}'s description says when it runs ("${when[0]}"): say only what it does, since its start says when and shows beside it.`,
    )
  const isUsed = (t: string) => [...used].some((u) => u.toLowerCase() === t.toLowerCase())
  const triggers = !w.trigger ? [] : Array.isArray(w.trigger) ? w.trigger : [w.trigger]
  for (const t of triggers) {
    if (!('becomes' in t)) continue
    const table = named(own, t.in)
    if (!table) {
      if (!isUsed(t.in))
        out.push(
          `${name} starts when a row of ${t.in} becomes ${t.becomes}, and the module has no table ${t.in}.`,
        )
      continue
    }
    const fields = offering(table, t.becomes, t.field)
    if (!fields.length)
      out.push(
        `${name} starts when a row of ${t.in} becomes ${t.becomes}, which no choice field of ${t.in}${t.field ? ` called ${t.field}` : ''} offers.`,
      )
    else if (fields.length > 1)
      out.push(
        `${name} starts when a row of ${t.in} becomes ${t.becomes}, which ${fields.map((f) => f.name).join(' and ')} both offer: say which with field.`,
      )
  }
  for (const s of w.steps) {
    const at = `${name}'s step ${s.name}`
    if (s.reads) {
      const t = named(own, s.reads)
      if (!t?.setup)
        out.push(
          `${at} reads ${s.reads}, which is not a setup table of the module: a step's list is a setup table's rows.`,
        )
    }
    const on = s.on ? named(own, s.on) : undefined
    if (s.on && !on && !isUsed(s.on))
      out.push(`${at} works on ${s.on}, which the module has no table called and names in no uses.`)
    if (s.lines) {
      const t = named(own, s.lines.table)
      if (!t?.headings)
        out.push(
          `${at} decides by the lines of ${s.lines.table}, which is not a table of the module written as text.`,
        )
      else
        for (const h of s.lines.headings)
          if (!t.headings.some((x) => x.toLowerCase() === h.toLowerCase()))
            out.push(
              `${at} decides by ${s.lines.table}'s heading ${h}, which it does not have (${t.headings.join(', ')}).`,
            )
    }
    for (const o of s.outcomes ?? [])
      for (const [field, value] of Object.entries(o.sets ?? {})) {
        if (!s.on) {
          out.push(
            `${at}'s outcome ${o.name} sets ${field}, but the step names no table it works on.`,
          )
          continue
        }
        if (!on) continue
        if (!offering(on, value, field).length)
          out.push(
            `${at}'s outcome ${o.name} sets ${s.on}'s ${field} to ${value}, which is not one of the choices of a choice field ${field} there.`,
          )
      }
  }
  return out
}
