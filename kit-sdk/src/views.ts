// A list: a table's saved way of looking at it (its filters, sorts, group, columns, totals and
// colours), shared by everyone in the firm. A kit ships its lists in module.yaml (a table's views),
// an agent saves one with the shape tool's save_view, and the world keeps them by field id
// (core/src/world/views.ts). Every key carries its words (words.ts).
import { z } from 'zod'
import { VIEW_KINDS } from './kinds.ts'
import { key, part } from './words.ts'

export const FILTER_OPS = [
  'is',
  'is_not',
  'contains',
  'not_contains',
  'starts',
  'ends',
  'eq',
  'ne',
  'gt',
  'lt',
  'between',
  'before',
  'after',
  'today',
  'this_week',
  'next_days',
  'in',
  'all_of', // a choice holding several (tags): has every one of these
  'none_of', // has none of these
  'empty',
  'not_empty',
  'me', // a person: the one looking at the list (Mine)
] as const
export type FilterOp = (typeof FILTER_OPS)[number]

// What each filter does, by the kind of field it reads.
export const FILTER_OP_WORDS: Record<FilterOp, string> = {
  is: 'text: is exactly value',
  is_not: 'text: is not value',
  contains: 'text: holds value',
  not_contains: 'text: does not hold value',
  starts: 'text: starts with value',
  ends: 'text: ends with value',
  eq: 'a number or money: equals value',
  ne: 'a number or money: does not equal value',
  gt: 'a number or money: more than value',
  lt: 'a number or money: less than value',
  between: 'a number, money or a date: from value to value2',
  before: 'a date: before value',
  after: 'a date: after value',
  today: 'a date: today',
  this_week: 'a date: this week',
  next_days: 'a date: within the next value days',
  in: 'a choice: is any of values; a choice holding several: has any of values',
  all_of: 'a choice holding several (tags): has every one of values',
  none_of: 'a choice holding several (tags): has none of values',
  empty: 'any field: is empty',
  not_empty: 'any field: is filled',
  me: 'a person: the one looking at the list, as a list of what is theirs (Mine)',
}

export const TOTAL_OPS = [
  'sum',
  'avg',
  'min',
  'max',
  'count',
  'empty',
  'filled',
  'unique',
  'earliest',
  'latest',
] as const

const Value = z.union([z.string(), z.number()]).nullable()

export const ViewConfig = part(
  z.object({
    // a timeline, dropped 20 Nov (ui-rules T25), is read as a table: a list saved as one opens so
    kind: key(
      z.preprocess((k) => (k === 'timeline' ? 'table' : k), z.enum(VIEW_KINDS).default('table')),
      'How the table is drawn: one of the layouts below. Each person picks their own; a list a kit or an agent lays out draws it that way first.',
    ),
    search: key(z.string().default(''), 'Words every row it keeps holds somewhere.'),
    filters: key(
      z
        .object({
          match: key(
            z.enum(['all', 'any']).default('all'),
            'Whether a row meets every rule (all) or one (any).',
          ),
          rules: key(
            z
              .array(
                z.object({
                  field: key(z.string(), 'The field, by name.'),
                  op: key(z.enum(FILTER_OPS), 'How it compares: one of the filters below.'),
                  value: key(Value.optional(), 'What it compares with.'),
                  value2: key(Value.optional(), 'The other end of a between.'),
                  values: key(
                    z.array(z.string()).optional(),
                    'The choices of an in, all_of or none_of.',
                  ),
                }),
              )
              .default([]),
            'Its rules.',
          ),
        })
        .default({ match: 'all', rules: [] }),
      'Which rows it keeps.',
    ),
    sorts: key(
      z
        .array(
          z.object({
            field: key(z.string(), 'The field, by name.'),
            dir: key(z.enum(['asc', 'desc']), 'Up (asc) or down (desc).'),
          }),
        )
        .default([]),
      'How its rows are ordered, the first sort first.',
    ),
    group: key(
      z.string().nullable().default(null),
      "The field rows are grouped by: a choice, text or a date; a board's columns, a chart's bars, a map's colours.",
    ),
    folded: key(
      z.array(z.string()).default([]),
      'The choices whose columns a board folds away at its right, each a line with its count, until a person shows it: stages nobody works from there.',
    ),
    by: key(
      z.string().nullable().default(null),
      'The date a calendar or a chart is laid on; a map\'s latitude, or its field of places ("35.2, -80.8").',
    ),
    until: key(
      z.string().nullable().default(null),
      "The date a calendar's item ends, for its week and day; a map's longitude.",
    ),
    measure: key(
      z.string().nullable().default(null),
      'The number a chart adds up; left out, it counts rows.',
    ),
    hidden: key(z.array(z.string()).default([]), 'Fields it does not show.'),
    rows: key(
      z.array(z.string()).max(5000).default([]),
      'Exactly these rows, by id; left out, every row its filters keep.',
    ),
    away: key(z.array(z.string()).max(5000).default([]), 'Rows taken out of this list, by id.'),
    order: key(z.array(z.string()).default([]), 'Its columns, in order, by field name.'),
    widths: key(
      z.record(z.string(), z.number().min(48).max(1200)).default({}),
      'Column widths in pixels, by field.',
    ),
    frozen: key(
      z.number().int().min(1).max(50).default(1),
      'How many columns stay at the left as it scrolls across.',
    ),
    wrap: key(z.array(z.string()).default([]), 'Fields whose words run onto more lines.'),
    overflow: key(
      z.array(z.string()).default([]),
      'Fields whose long words run on into the empty cells after them; any other is cut at its edge.',
    ),
    totals: key(
      z.record(z.string(), z.enum(TOTAL_OPS)).default({}),
      'A total under a column, by field: sum, avg, min, max, count, empty, filled, unique, earliest or latest.',
    ),
    colours: key(
      z
        .object({
          tint: key(z.string().nullable().default(null), 'A choice whose colours tint its rows.'),
          when: key(
            z
              .array(
                z.object({
                  field: key(z.string(), 'The field.'),
                  op: key(z.enum(['gt', 'lt', 'eq', 'before', 'after']), 'How it compares.'),
                  value: key(Value, 'What with.'),
                  tone: key(z.enum(['good', 'warn', 'bad', 'accent']), 'The colour a row takes.'),
                }),
              )
              .default([]),
            'Rows coloured where a field compares so: overdue as bad, paid as good.',
          ),
        })
        .default({ tint: null, when: [] }),
      'How its rows are coloured.',
    ),
  }),
  {
    title: 'A list',
    description:
      'A saved way of looking at a table, shared by everyone: which rows (filters, search), in what order (sorts), which columns, grouped how, with totals and colours, and a layout. A list holds no rows of its own.',
    when: 'people ask the same question of a table again and again (Overdue, This week, By supplier). A list, never a second table: one kind of thing is one table.',
  },
)
export type ViewConfig = z.infer<typeof ViewConfig>
