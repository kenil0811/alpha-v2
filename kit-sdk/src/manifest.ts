// module.yaml and setup.yaml as the kit API says them: what a kit is, its tables and fields,
// where it sits, what it uses of other kits, who keeps it, and how its shape changed between
// versions. The core installs by this schema; `alpha kit check` reads it.
import { z } from 'zod'
import { CONDITION_OPS, FIELD_KINDS, SUMMARY_OPS, VIEW_KINDS } from './kinds.ts'

export const TONES = ['good', 'warn', 'bad', 'accent'] as const
export type Tone = (typeof TONES)[number]

// A summary field: the rows of `of` that point at this row through `through` (the
// one relation they have to this table when left out), counted, or their `field` summed, the
// least, the most or the latest (by the date `by`, or when added), where one condition holds,
// in the words of a view's filter. Worked out when read; never written.
const value = z.union([z.string(), z.number()]).nullable().optional()
export const Summary = z.object({
  of: z.string(),
  through: z.string().optional(),
  op: z.enum(SUMMARY_OPS),
  field: z.string().optional(),
  by: z.string().optional(),
  where: z
    .object({
      field: z.string(),
      op: z.enum(CONDITION_OPS),
      value,
      value2: value,
      values: z.array(z.string()).optional(),
    })
    .optional(),
})

const Field = z.object({
  name: z.string(),
  kind: z.enum(FIELD_KINDS),
  choices: z.array(z.string()).optional(),
  tones: z.record(z.string(), z.enum(TONES)).optional(),
  default: z.string().optional(), // a choice a new row takes when it gives none (★), one of its choices
  relates_to: z.string().optional(),
  many: z.boolean().optional(), // a relation holding a list of rows, a choice holding several
  summary: Summary.optional(), // a summary field's: what it sums up
  // a person field whose table holds one row per person: a second is refused, and
  // a merge of two people folds their rows into one
  per: z.enum(['person', 'company']).optional(),
  // a relation to one row whose rows are part of it: shown there, removed and brought back with
  // it, never empty, and no tab of its own
  part_of: z.boolean().optional(),
  indexed: z.boolean().optional(), // an index on it, for a field filtered on often
  // its values never reach a journal line (an SSN, a bank account): "(kept out)" there
  sensitive: z.boolean().optional(),
  key: z.string().optional(), // the kit's stable name for the field; its name at install when absent
  about: z.string().optional(), // one sentence on what the field means (the semantic layer)
})

// How a setup table is written as text. Its lines either measure a table or set terms (29 Nov:
// a module's settings are lines among its rules, never a sentence of their own). headings: each
// heading's words, with the value it sets in heading (a choice field), when there is one. A table
// that measures names the table its checks measure and the fields a reading fills: the measured
// field's name, the test (a choice field whose choices include the tests code knows: At most, At
// least, Is one of, Is not one of, Mentions, Does not mention) and the value; judge is the test's
// choice for a line Alpha judges from a row's own words (or judged_by, one of the kit's agents by
// key, judges them); found is what the measuring script last found of it; leads is the measured
// table's field an effect leads with. A table of terms names in sets the field holding which term
// a line sets (Fee) and the field holding its value (2). words shows the line.
export const TextSpec = z
  .object({
    heading: z.string().optional(),
    headings: z.record(z.string(), z.string()),
    measures: z.string().optional(),
    field: z.string().optional(),
    test: z.string().optional(),
    value: z.string().optional(),
    sets: z.object({ term: z.string(), value: z.string() }).optional(),
    judge: z.string().optional(),
    judged_by: z.string().optional(), // one of the kit's agents, by key, that judges its judged lines
    words: z.string().optional(),
    found: z.string().optional(),
    leads: z.string().optional(),
  })
  .refine((s) => !!s.sets !== !!(s.measures && s.field && s.test && s.value), {
    message:
      'A table written as text either measures a table (measures, field, test, value) or sets terms (sets).',
  })

// A tab on a table's rows (kit API 6, tabs on every row): its lasting key, the table it sits on (one
// of the module's own by name, or another module's it uses, on), the page that draws it, its maker
// when it has one, and where it shows: a tab on the module's own table shows on every row unless
// when says which (a field is a value, or is filled or empty); a tab on another module's table
// shows only on the rows this module's own rows link to, through linked_by (calls 35-37).
export const Tab = z
  .object({
    key: z.string().regex(/^[a-z][a-z0-9-]*$/, 'a tab key: small letters, digits and dashes'),
    title: z.string().min(1),
    table: z.string().min(1).optional(),
    on: z
      .object({
        kit: z.string().min(1).optional(),
        module: z.string().min(1).optional(),
        table: z.string().min(1),
      })
      .refine((o) => !!o.kit !== !!o.module, {
        message: 'on names a kit or a module, one of them.',
      })
      .optional(),
    group: z.string().min(1).optional(),
    page: z.string().min(1), // a page in pages/, by its file's name without .html
    maker: z.string().min(1).optional(), // a script in scripts/, made and kept (tabs step 2)
    when: z
      .object({
        field: z.string().min(1),
        is: z.union([z.string(), z.enum(['filled', 'empty'])]),
      })
      .optional(),
    linked_by: z.object({ table: z.string().min(1), field: z.string().min(1) }).optional(),
    // what the person picks to make it for (a month): each choice made and kept on its own. A
    // field's: the values of a field (Months.Month) on the rows that link to this row, newest
    // first; a list's: its own options (tabs step 2)
    choosers: z
      .array(
        z.object({
          key: z.string().regex(/^[a-z][a-z0-9-]*$/),
          label: z.string().min(1),
          kind: z.enum(['field', 'list']),
          field: z
            .string()
            .regex(/^[^.]+\.[^.]+$/, 'a chooser’s field: Table.Field')
            .optional(),
          options: z.array(z.string().min(1)).optional(),
        }),
      )
      .default([]),
    // what it relies on (tabs step 6, call 16): fields as Table.field (by key or name), the
    // connections it reads, the components its page draws. Checked at install, update and every
    // start: when one is gone the tab keeps its last result, says what, and a card goes to Home
    relies_on: z
      .object({
        fields: z
          .array(z.string().regex(/^[^.]+\.[^.]+$/, 'a field it relies on: Table.field'))
          .default([]),
        connections: z.array(z.string().min(1)).default([]),
        components: z.array(z.string().regex(/^[a-z][a-z0-9-]*$/)).default([]),
      })
      .optional(),
  })
  .refine((t) => !!t.table !== !!t.on, {
    message: 'A tab sits on one of the module’s tables (table) or another module’s (on).',
  })
  .refine((t) => !t.on || !!t.linked_by, {
    message:
      'A tab on another module’s table says which of this module’s fields links to it (linked_by).',
  })

export const Manifest = z.object({
  name: z.string().min(1),
  version: z.string().min(1),
  // the kit API it was written for; core says which it serves
  api: z.number().int().positive().optional(),
  // the other kits, or the connectors, whose tables it reads, relates to or triggers on: a kit by
  // name and the version it needs at least, a connector by name; a module made here names another
  // made here by its name (module), which a kit never does
  uses: z
    .array(
      z
        .object({
          kit: z.string().min(1).optional(),
          module: z.string().min(1).optional(),
          connector: z.string().min(1).optional(),
          min: z.string().optional(),
          tables: z.array(z.string()).default([]),
        })
        .refine((u) => [u.kit, u.module, u.connector].filter(Boolean).length === 1, {
          message: 'A use names a kit, a module or a connector, one of them.',
        }),
    )
    .default([]),
  // whose kit it is to keep; none means the person's own
  maintainer: z.object({ name: z.string().min(1), address: z.string().email() }).optional(),
  // changed only by a newer pack signed by Kenil's key (rules M1): counts only from a signed pack
  managed: z.boolean().optional(),
  // Alpha's own kit: installed and kept up to date by the core, never uninstalled;
  // its automations can still be paused
  core: z.boolean().optional(),
  // the module People and Organizations live in, as its tabs: Network's
  people: z.boolean().optional(),
  // the module's name as the person sees it, when it is not the kit's name (its lasting key)
  title: z.string().min(1).optional(),
  // what changed between versions, so an update renames in place and leaves a removal removed
  history: z
    .object({
      renamed: z
        .array(
          z.object({
            from: z.string(),
            to: z.string(),
            in: z.string(),
            table: z.string().optional(),
          }),
        )
        .default([]),
      removed: z
        .array(z.object({ key: z.string(), in: z.string(), table: z.string().optional() }))
        .default([]),
    })
    .optional(),
  description: z.string().optional(),
  // what the module is for: who it is for, what it keeps track of, and the decisions
  // it serves; read by Alpha before anything in it, shown at the top of Automations and notes
  business_case: z
    .object({ for: z.string().min(1), keeps: z.string().min(1), decides: z.string().min(1) })
    .optional(),
  // the module it sits inside, by name; made empty when there is none
  within: z.string().min(1).optional(),
  tables: z
    .array(
      z.object({
        name: z.string(),
        about: z.string().optional(), // one sentence on what a row of it is
        // what the module's automations read (sources, goals, rules): under Automations and notes, not a tab
        setup: z.boolean().optional(),
        // a part or a setup table kept as a tab too, every row of it; the person's choice stands
        tab: z.boolean().optional(),
        // Alpha adds a row only once the person has answered this word on a card (Add): a row
        // that should be looked at and shown first (a source's page), never written on a hunch
        added_on: z.string().min(1).optional(),
        fields: z.array(Field),
        // the kinds of document its rows take (a deal's teaser, CIM, NDA), filed on a row
        documents: z.array(z.string().min(1)).optional(),
        // a setup table written as text (step 3, 28 Nov): the person writes lines under the kit's
        // headings, each read into one row; the rows are only Alpha's reading of them
        text: TextSpec.optional(),
        // how its rows name people, by its fields' names (world/shape.ts PeopleMap)
        people: z
          .union([
            z.object({
              each: z.literal('person'),
              name: z.string().optional(),
              emails: z.string().optional(),
              phones: z.string().optional(),
              profile: z.string().optional(),
              company: z.string().optional(),
              title: z.string().optional(),
              you: z.object({ field: z.string(), is: z.string() }).optional(),
            }),
            z.object({
              each: z.literal('exchange'),
              channel: z.string(),
              at: z.string(),
              from: z.string().optional(),
              to: z.array(z.string()).optional(),
              with: z.array(z.string()).optional(),
              sent: z.object({ field: z.string(), is: z.string() }).optional(),
              by: z.string().optional(),
              about: z.string().optional(),
              you: z.string().optional(),
            }),
          ])
          .optional(),
        // how the table first opens, until a person picks a view of their own: a layout and the
        // fields only it reads, by name (kind, by, until, group, measure)
        view: z.looseObject({ kind: z.enum(VIEW_KINDS) }).optional(),
        // saved views by field name: name, default, then the view (world/views.ts ViewConfig)
        views: z
          .array(
            z.looseObject({
              name: z.string(),
              kind: z.enum(VIEW_KINDS).optional(),
              default: z.boolean().optional(),
              about: z.string().optional(), // the question the view answers
            }),
          )
          .default([]),
      }),
    )
    .default([]),
  network: z.array(z.string()).default([]),
  // tabs on a table's rows (kit API 6): kept beside the tables, which the core writes back on
  // every change, so they are listed here rather than under each table
  tabs: z.array(Tab).default([]),
})

// A setup row: its values by field name, and the ones the kit only assumes, each with what the
// assumption rests on (a thesis's financing, say), so they show as assumed until the person says.
// In a table written as text, a row is a line instead: its words under one of the kit's headings,
// with the kit's own reading of it in its values (the measured field, the test and the value, by
// the text's field names), assumed when the kit only suggests it. A line with no reading is judged
// by Alpha on its own, or waits to be read.
export const Setup = z.record(
  z.string(),
  z.array(
    z.object({
      key: z.string(),
      values: z.record(z.string(), z.unknown()).default({}),
      assumed: z.record(z.string(), z.string()).optional(),
      line: z.string().min(1).optional(),
      under: z.string().min(1).optional(),
      suggested: z.boolean().optional(),
    }),
  ),
)

export type KitManifest = z.infer<typeof Manifest>
export type KitTab = z.infer<typeof Tab>
export type TextSpec = z.infer<typeof TextSpec>
