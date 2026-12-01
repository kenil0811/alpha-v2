// A module's page as the kit API says it: pages/<name>.html, its head, the `alpha` a page's script
// is handed, and the blocks it draws with, in Alpha's look (core/src/pages/frame/kit.js and doc.js
// draw them; a test holds the kit to exactly these). Custom components (components/<name>.js) and
// what they are handed are here too. Every part and key carries its words (words.ts).
import { z } from 'zod'
import { key, part } from './words.ts'

const words = z.string()
const note = key(
  z.string().optional(),
  'Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page.',
)
const title = key(z.string().optional(), 'Its title.')
const fold = key(
  z.boolean().optional(),
  'false shows every row; otherwise rows past five fold under All N.',
  'every row matters at a glance (a short ranking).',
)

export const PageMoney = part(
  z.object({
    amount: key(z.number(), 'The amount.'),
    currency: key(z.string().optional(), 'Its currency, as GBP or USD.'),
  }),
  {
    title: 'Money',
    description: 'An amount with its currency, as a money field holds it.',
    when: 'the value is money: it is drawn as money ($1.2K) in every block.',
  },
)

export const PageSource = part(
  z.object({
    value: key(z.unknown(), 'The value itself.'),
    source: key(
      z
        .object({
          table: key(z.string().optional(), 'The table it came from.'),
          row: key(z.string().optional(), 'The row.'),
          field: key(z.string().optional(), 'The field.'),
        })
        .optional(),
      "Where it came from: one row's field.",
    ),
    key: key(z.string().optional(), "A made tab's value's key, as alpha.tab() gives it."),
  }),
  {
    title: 'A value with its source',
    description:
      "A value that knows where it came from: a made tab's value as alpha.tab() gives it, or one row's field as { value, source: { table, row, field } }. A click opens its source beside the page, a double-click edits it in place (on a tab, in the person's own version), and a chart's bar or point opens it too.",
    when: 'always, where a value comes from a row or a tab: hand the value itself to the block, never only its number, so the person can see where it came from and edit it.',
  },
)

export const PageValue = part(z.union([z.number(), words, PageMoney, PageSource]).nullable(), {
  title: 'A value',
  description:
    "What a block draws: a number, words, a date ('2026-10-20', drawn as 20 Oct), money, or a value with its source. Drawn as the window draws it, with its unit.",
  when: 'any block shows a figure, a date or a name.',
})

export const PageOpen = part(
  z.object({
    table: key(z.string(), 'The table.'),
    rows: key(z.array(z.string()).optional(), 'Rows to open as a list, by id.'),
    row: key(z.string().optional(), 'One row, by id.'),
    field: key(
      z.string().optional(),
      'Its field: the value then opens that row on a click and edits on a double-click.',
    ),
  }),
  {
    title: 'What a click opens',
    description:
      "Rows the window opens beside the page on a click: { table, rows } for a list of them, { table, row } for one, with field when the value drawn is that row's field. A row's value also gives Open and Delete on a right-click.",
    when: 'a figure on the page stands for rows the person may want to see (the jobs behind a total).',
  },
)

export const PageChange = part(
  z.object({
    value: key(z.union([z.number(), PageMoney]), 'How much it changed: plus or minus.'),
    unit: key(z.string().optional(), 'Its unit.'),
    label: key(z.string().optional(), 'What it is against: on last month.'),
    better: key(
      z.enum(['up', 'down']).optional(),
      'Which way is good: up (more sales) or down (fewer late jobs); up when left out.',
    ),
  }),
  {
    title: 'A change',
    description:
      'How much a figure moved, and against what: drawn as +12% on last month, good or bad by which way is better.',
    when: 'a figure means more beside where it was (on last month, on last year): give a list for several.',
  },
)

const tone = key(z.enum(['good', 'warn', 'bad']).optional(), 'good, warn or bad.')
const unit = key(z.string().optional(), 'Its unit: %, h, mi.')
const open = key(PageOpen.optional(), 'What a click opens: see What a click opens.')
const change = key(
  z.union([PageChange, z.array(PageChange)]).optional(),
  'How it moved: a change, or a list of them.',
)

const Stat = z.object({
  label: key(words, 'What the figure is.'),
  value: key(PageValue, 'The figure.'),
  unit,
  of: key(PageValue.optional(), 'What it is out of: 3 / 5.'),
  change,
  tone,
  note: key(z.string().optional(), 'A few words under it.'),
  open,
})

const Series = z.object({
  field: key(words, 'The key of each row holding its values.'),
  label: key(z.string().optional(), 'Its name in the legend.'),
  unit,
  kind: key(
    z.enum(['bar', 'line']).optional(),
    "bar or line, to mix the two; the chart's kind when left out.",
  ),
  axis: key(z.literal('right').optional(), 'right: on an axis of its own, a line over bars.'),
  how: key(z.string().optional(), "How its values were worked out, in every value's tip."),
})

// The blocks, by the key that names each: { chart: { … } }. A heading's keys and a paragraph's
// sit in the block itself.
export const BLOCKS = {
  heading: part(
    z.object({
      heading: key(words, 'The title.'),
      level: key(z.literal(1).optional(), "1: the page's own title."),
      note,
      aside: key(z.string().optional(), 'Words at its right: a date, a total.'),
      asideNote: key(z.string().optional(), 'A note under the aside.'),
      open: key(PageOpen.optional(), 'What a click on the title opens, when it shows one row.'),
      asideOpen: key(PageOpen.optional(), 'What a click on the aside opens.'),
    }),
    {
      title: 'The heading block',
      description:
        "A title over the blocks after it, kept with the next block on paper; level 1 is the page's own title.",
      when: 'the page has parts: one heading each. A report reads best as sections instead.',
    },
  ),
  text: part(z.object({ text: key(PageValue, 'The words, or a value with its source.') }), {
    title: 'The text block',
    description: 'A paragraph of words; a bare string is one too.',
    when: 'a line of words helps the figures: what changed, what to do next.',
  }),
  stat: part(Stat, {
    title: 'The stat block',
    description: 'One figure with its label, as stats draws each.',
    when: 'one figure stands alone; several in a row are stats.',
  }),
  stats: part(z.array(Stat), {
    title: 'The stats block',
    description:
      'A row of figures, each a label, a value, what it is out of, how it moved and a tone: label, value, unit, of, change, tone, note, open.',
    when: "the page leads with the few numbers that matter most: this month's total, jobs open, late.",
  }),
  chart: part(
    z.object({
      title,
      note,
      kind: key(
        z.enum(['line', 'bar']),
        'line for a level over time; bar for amounts by period or kind.',
      ),
      rows: key(
        z.array(z.record(z.string(), z.unknown())),
        'The rows, one per x: each its x and a value per series.',
      ),
      x: key(words, 'The key of each row along the bottom: a month, a date, a name.'),
      series: key(
        z.array(Series),
        'What it draws: each a key of the rows, with its label, unit, kind, axis and how.',
      ),
      target: key(
        z
          .object({
            value: key(z.number(), 'The goal.'),
            label: key(z.string().optional(), 'Its words.'),
          })
          .optional(),
        'A dashed goal line.',
        'the figure has a target the person watches.',
      ),
      current: key(
        z.string().optional(),
        'The x whose bars stand out, the rest dimmed: this month.',
      ),
      stacked: key(
        z.boolean().optional(),
        'Bars of several series stacked into one column a row.',
        'the series add up to a whole (costs by kind).',
      ),
      from: key(z.string().optional(), "Where its values come from, in every value's tip."),
      how: key(z.string().optional(), "How they were worked out, in every value's tip."),
    }),
    {
      title: 'The chart block',
      description:
        'Bars, lines or both over the same rows, with Chart or Table beside it; a value with its source opens it from its bar or point, and bars of two or more series also stand in 3D.',
      when: 'five or more values run over time or compare items: costs by month, jobs by plumber.',
    },
  ),
  table: part(
    z.object({
      title,
      note,
      columns: key(
        z
          .array(
            z.object({
              field: key(words, 'The key of each row it shows.'),
              label: key(z.string().optional(), 'Its heading; the key when left out.'),
              unit,
            }),
          )
          .optional(),
        "Its columns; left out, the first row's keys.",
      ),
      rows: key(
        z.array(z.record(z.string(), z.unknown())),
        'The rows: each cell a value, or { value, of, tone, open, note }.',
      ),
      fold,
    }),
    {
      title: 'The table block',
      description:
        'Rows and columns of values, numbers to the right, rows past five folded under All N.',
      when: 'several items are compared on a few values each: line items, a ranking, a statement.',
    },
  ),
  list: part(
    z.object({
      title,
      note,
      items: key(
        z.array(
          z.object({
            text: key(words, 'The line.'),
            tone,
            open,
          }),
        ),
        'Its lines.',
      ),
      fold,
    }),
    {
      title: 'The list block',
      description: 'Lines of words, each with a tone and what a click opens.',
      when: 'items are read rather than compared: what is overdue, what to do next.',
    },
  ),
  card: part(z.object({ title, text: key(words, 'Its words.') }), {
    title: 'The card block',
    description: 'A few words in a box of their own.',
    when: 'a short message should stand apart from the figures.',
  }),
  section: part(
    z.object({
      title: key(words, 'Its name, in the head of its card.'),
      note,
      aside: key(z.string().optional(), 'Words at the right of its head.'),
      blocks: key(z.array(z.unknown()), 'The blocks inside it.'),
    }),
    {
      title: 'The section block',
      description: 'One card holding a part of the page: its name in its head, its blocks inside.',
      when: 'a page is a report of several parts: draw each as a section.',
    },
  ),
  grid: part(
    z.object({
      columns: key(
        z.number().int().min(1).max(4).optional(),
        'How many across, 1 to 4; 2 when left out.',
      ),
      blocks: key(z.array(z.unknown()), 'The blocks side by side.'),
    }),
    {
      title: 'The grid block',
      description: 'Blocks side by side, one under another on a narrow window.',
      when: 'two or more small blocks read best together (two charts to compare).',
    },
  ),
  button: part(
    z.object({
      label: key(words, 'What it says.'),
      says: key(
        z.string().optional(),
        "Words it sends to Alpha as the person's own, from this page.",
        "the person should be able to ask for work about what the page shows (Draft this month's insights).",
      ),
      agent: key(z.string().optional(), "One of the module's agents, asked instead of Alpha."),
      runs: key(
        z.string().optional(),
        "On a row's tab: the row's button of that name, run on this row as the person.",
        "the row's tab should offer the row's own button (Add the next month).",
      ),
    }),
    {
      title: 'The button block',
      description:
        "A button that asks Alpha in the person's words (says), or on a row's tab runs the row's own button (runs); drawn on a look, never pressed then, and left off paper.",
      when: 'the person should act from the page. To set a field of the row, a form instead.',
    },
  ),
  form: part(
    z.object({
      fields: key(z.array(words), 'The fields, by name.'),
      label: key(z.string().optional(), 'What its button says; Save when left out.'),
      adds: key(
        z.string().optional(),
        'A table that links to this row: the form adds a row of it each time, linked to this row.',
        'the person keeps adding to the row from its tab: notes, payments, visits.',
      ),
    }),
    {
      title: 'The form block',
      description:
        "On a row's tab: boxes for some of the row's fields, set as the person on Save through the window's own door (a choice picked from its choices); with adds, a new row of a table that links to it.",
      when: 'the person should change the row, or add to it, without leaving its tab.',
    },
  ),
  pairs: part(
    z.object({
      title,
      note,
      items: key(
        z.array(
          z.object({
            label: key(words, 'What it is.'),
            value: key(PageValue, 'Its value.'),
            unit,
            note: key(z.string().optional(), 'A few words after it.'),
            tone,
            change,
            open,
          }),
        ),
        'Its rows.',
      ),
    }),
    {
      title: 'The pairs block',
      description: 'Rows of a label and its value, as a statement reads.',
      when: "a few values each need their name beside them: a summary, a statement's totals.",
    },
  ),
  bars: part(
    z.object({
      title,
      note,
      items: key(
        z.array(
          z.object({
            label: key(words, 'What it is.'),
            value: key(PageValue, 'Its value.'),
            unit,
            note: key(z.string().optional(), 'A few words under it.'),
            change,
            open,
          }),
        ),
        'Its items: the first eight are drawn.',
      ),
    }),
    {
      title: 'The bars block',
      description: 'A few items side by side, each a bar as tall as its share of the largest.',
      when: 'up to eight items are compared on one value: spend by supplier.',
    },
  ),
  callout: part(
    z.object({
      title,
      text: key(z.union([words, z.array(words)]), 'A paragraph, or a list of them.'),
      note: key(z.string().optional(), 'A note under it.'),
    }),
    {
      title: 'The callout block',
      description: 'A paragraph or a few, set apart with a rule at their left.',
      when: 'a finding or a caution should be read before the figures.',
    },
  ),
  flow: part(
    z.object({
      title,
      note,
      steps: key(
        z.array(
          z.object({
            label: key(words, 'The step.'),
            note: key(z.string().optional(), 'A few words on it.'),
            tone,
            open,
          }),
        ),
        'Its steps, in order.',
      ),
    }),
    {
      title: 'The flow block',
      description:
        'The steps of a piece of work in order, each a tile marked as following the last.',
      when: 'the page shows where something stands in a process: a job from quote to paid.',
    },
  ),
} as const
export type BlockName = keyof typeof BLOCKS
export const BLOCK_NAMES = Object.keys(BLOCKS) as BlockName[]

// A page's head: the tags that say what kind of page it is.
export const PAGE_HEAD: { tag: string; words: string; when: string }[] = [
  {
    tag: '<title>',
    words: "Its name, as the module's menu and its tab say it.",
    when: 'always.',
  },
  {
    tag: '<meta name="alpha-front">',
    words: 'The module opens on it.',
    when: "it is the module's front page: what the person should see first.",
  },
  {
    tag: '<meta name="alpha-record" content="<table>">',
    words:
      "It belongs to each row of one of the module's own tables: drawn on that row's page, with alpha.record its row's id.",
    when: 'each row needs it, and it is not a tab of its own (a tab is listed in module.yaml).',
  },
  {
    tag: '<meta name="alpha-print" content="landscape">',
    words: 'It prints across the paper.',
    when: 'it is wide: a table of many columns, a chart of a year.',
  },
  {
    tag: '<meta name="alpha-look" content="document">',
    words:
      'Drawn as a document: small section labels, soft tiles and bare tables, printed on white.',
    when: 'it is a report or a statement to read and print, rather than a screen to work from.',
  },
]

// What a page's script is handed: `alpha`, its one way out of its frame (frame/runtime.js).
export const PAGE_CALLS: { name: string; signature: string; words: string }[] = [
  {
    name: 'page',
    signature: 'alpha.page(async () => [ ...blocks ])',
    words: 'Draws the page: the blocks it returns, again whenever the rows change.',
  },
  {
    name: 'rows',
    signature: 'await alpha.rows(table)',
    words:
      "The module's own rows of a table: each { id, values by field name (a kit's by key), kinds (stated, computed…), at: when it was added }.",
  },
  {
    name: 'history',
    signature: 'await alpha.history(table, field)',
    words: "Each row's values of that field, oldest first: { row, changes: [{ value, at }] }.",
  },
  {
    name: 'input',
    signature: 'alpha.input(name, { options, label?, value? })',
    words:
      'A chooser above the page (a month, a client): its value now, the first option until the person picks another.',
  },
  {
    name: 'open',
    signature: 'alpha.open({ table, rows } or { table, row })',
    words: 'Opens rows in the window beside the page.',
  },
  {
    name: 'fmt',
    signature: 'alpha.fmt(value, unit)',
    words: 'A number, a date or money written as the window writes it.',
  },
  {
    name: 'money',
    signature: 'alpha.money({ amount, currency })',
    words: 'Money written as the window writes it.',
  },
  {
    name: 'record',
    signature: 'alpha.record',
    words: "On a row's page (alpha-record): the row's id; none elsewhere.",
  },
  {
    name: 'row',
    signature: 'await alpha.row()',
    words:
      "On a tab or a row's page: the row, its values by field key, each relation by name, and the rows of any table that link to it.",
  },
  {
    name: 'tab',
    signature: 'await alpha.tab()',
    words:
      'On a made tab: what its maker made for the row and the pick shown, each value { value, source, key }, with asOf; null until it is made. Hand the value itself to a block.',
  },
  {
    name: 'printing',
    signature: 'alpha.printing',
    words: 'true while the page is printed or looked at.',
  },
]

// The page itself: what it is, and when to make one.
export const Page = part(z.object({ blocks: key(z.array(z.unknown()), 'The blocks it draws.') }), {
  title: 'A page',
  description:
    "pages/<name>.html: a head that says what kind of page it is, and a script that calls alpha.page(async () => [ ...blocks ]), reading the module's own rows. It draws with the page kit's blocks alone, in Alpha's look, reaches nothing outside its frame, writes nothing itself, and prints to PDF.",
  when: 'the person needs the whole picture of the module at once (a dashboard, a monthly report), or each row needs a page of its own (a tab). To scan and sort rows, a list of the table instead.',
})

// A custom component: what its draw is handed (frame/kit.js componentKit).
export const COMPONENT_KIT: { name: string; signature: string; words: string }[] = [
  {
    name: 'el',
    signature: 'kit.el(tag, attrs, children)',
    words: 'An element, with its attributes and children; never a style.',
  },
  { name: 'svg', signature: 'kit.svg(tag, attrs, children)', words: 'An SVG element.' },
  {
    name: 'fmt',
    signature: 'kit.fmt(value, unit)',
    words: 'A value written as the window writes it.',
  },
  {
    name: 'money',
    signature: 'kit.money({ amount, currency })',
    words: 'Money written as the window writes it.',
  },
  {
    name: 'num',
    signature: 'kit.num(value)',
    words: 'A value as a number; missing is NaN, never zero.',
  },
  {
    name: 'plain',
    signature: 'kit.plain(value)',
    words: 'A value with its source, as the value alone.',
  },
  {
    name: 'opener',
    signature: 'kit.opener(target)',
    words: "The attributes that make a node open, edit and right-click as a row's value does.",
  },
  {
    name: 'sourceOf',
    signature: 'kit.sourceOf(value)',
    words: 'Where a value came from, when it says.',
  },
  { name: 'tone', signature: 'kit.tone(t)', words: 'The class for good, warn or bad.' },
  {
    name: 'place',
    signature: 'kit.place(node, { width, left, top, height, position, display, gap, … })',
    words: 'Where and how big a node is: its one way to set either, never a colour, font or style.',
  },
]

// What kit.place() sets: a size (a number of pixels, or px, %, fr, rem, em, auto, repeat(n, 1fr),
// n / n, span n), or one of a few choices; anything else throws.
export const PLACE_SIZES = [
  'width',
  'height',
  'minWidth',
  'maxWidth',
  'minHeight',
  'maxHeight',
  'left',
  'top',
  'right',
  'bottom',
  'flex',
  'flexBasis',
  'gap',
  'gridColumn',
  'gridRow',
  'gridTemplateColumns',
  'gridTemplateRows',
] as const
export const PLACE_CHOICES: Record<string, string[]> = {
  position: ['relative', 'absolute'],
  display: ['block', 'flex', 'grid', 'inline-block', 'none'],
  flexDirection: ['row', 'column'],
  alignItems: ['start', 'center', 'end', 'stretch', 'baseline'],
  justifyContent: ['start', 'center', 'end', 'space-between'],
}

export const Component = part(
  z.object({
    name: key(words, 'Its name: small letters, digits and dashes, the same as its file.'),
  }),
  {
    title: 'A component',
    description:
      "components/<name>.js: one kind of block of its own, registered with alphaKit.component('<name>', (data, kit) => node) and used in a page as any block is ({ <name>: data }). It draws with the kit's parts and classes (ak-card, ak-note, ak-open, ak-tone-good…), says where and how big with kit.place() alone, and reaches nothing outside its page. Components are one set for the whole Alpha: any module's page may use any, and a kit's join the set on install (one whose name another already has, with other code, is refused).",
    when: 'no block can show it (a timeline, a seating plan, a pipeline drawn as stages), and no component the Alpha has already fits: its first line a comment saying why.',
  },
)
