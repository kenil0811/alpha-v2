// The kinds and versions that are part of the kit API's contract: a kit cannot add one, and a
// change to any is an API change.

export const API_VERSION = 7
// 3 adds the agents a kit carries, in agents/; 4 adds the kit's own lines, in rules.yaml (a
// boundary, Never or Ask first, and How to work); 5 names the folder of a kit's (and an agent's)
// automations automations/, where it was schedules/; 6 adds tabs on a table's rows, in
// module.yaml's tabs: list (tabs on every row); 7 makes a module's standing work workflows, in
// workflows/, each listing its steps, with a start on a row's state (the workflows design, 6 Dec).
// Only 7 is served: a kit of an older API is rewritten, never read in its old shape (Kenil's call 7)
export const API_VERSIONS_SERVED = [7] as const
export const NODE_MAJOR = 26

export const FIELD_KINDS = [
  'text',
  'number',
  'money',
  'date',
  'choice',
  'relation',
  'person',
  'file',
  'link',
  'email',
  'phone',
  // a row's free notes: Markdown, a person or a row mentioned as a link
  // ([@Ann](person:p_1), [Acme](row:r_1)); one per table, shown on the row, not in grids
  'notes',
  // worked out from the rows of another table that point at this one: their
  // count, or a field's sum, least, most or latest, with one condition; never written
  'summary',
] as const
export type FieldKind = (typeof FIELD_KINDS)[number]

// What each kind holds and when to use it: the words docs/kit-format.md and the guide topics give
// each kind, held whole by its type (a kind with no words does not compile).
export interface KindWords {
  description: string
  when: string
}
export const FIELD_KIND_WORDS: Record<FieldKind, KindWords> = {
  text: {
    description: 'Words: a name, a reference, a line.',
    when: 'the value is words that are not one of a fixed few (a choice), an address (email, link) or a long note (notes).',
  },
  number: {
    description: "A number; its unit is said in the field's about.",
    when: 'it is counted or measured and is not money: hours, miles, items, a percentage.',
  },
  money: {
    description: 'An amount with its currency.',
    when: 'it is money: never a number for an amount.',
  },
  date: {
    description: 'A day, or a day and a time.',
    when: 'it is when something happens or happened.',
  },
  choice: {
    description: 'One of a fixed list of words, or several of them as tags (many).',
    when: 'the value is one of a few states or kinds the person picks from: a stage, a status, a type.',
  },
  relation: {
    description: 'A link to a row of another table, or several (many).',
    when: "the value is something the firm keeps rows of: an invoice's supplier, a job's customer. Never a name typed again as text.",
  },
  person: {
    description:
      "One of the firm's people (People): by their id, an address or a name only one has.",
    when: 'the value is someone the firm deals with or works with, so their page gathers it.',
  },
  file: {
    description: 'A document filed in Alpha, by its hash.',
    when: "each row carries one document of its own (a signed form). Rows that take several kinds of document say so in the table's documents.",
  },
  link: {
    description: 'A web address.',
    when: 'the value is a page on the web: a listing, a profile, a portal.',
  },
  email: {
    description: 'An email address.',
    when: 'the value is an address to write to.',
  },
  phone: {
    description: 'A phone number.',
    when: 'the value is a number to call.',
  },
  notes: {
    description:
      "A row's free notes, in Markdown, a person or a row mentioned as a link ([@Ann](person:p_1), [Acme](row:r_1)); one a table, shown on the row, not in lists.",
    when: 'people write about a row in their own words over time.',
  },
  summary: {
    description:
      'Worked out from the rows of another table that point at this one; never written. See A summary.',
    when: 'a row should show a figure about the rows linked to it.',
  },
}

// How a table can be drawn: a list's kind, and how a kit says a table first opens.
export const VIEW_KINDS = [
  'table',
  'board',
  'list',
  'gallery',
  'calendar',
  'chart',
  'form',
  'map',
] as const
export type ViewKind = (typeof VIEW_KINDS)[number]

export const VIEW_KIND_WORDS: Record<ViewKind, KindWords> = {
  table: {
    description: 'Rows and columns, to scan, sort and edit.',
    when: 'people compare rows field by field.',
  },
  board: {
    description: 'A column for each choice of group, a card for each row, moved between columns.',
    when: 'rows move through stages (New, Quoted, Won).',
  },
  list: {
    description: 'One line a row, its name and a few fields.',
    when: 'rows are read one after another, as a feed.',
  },
  gallery: {
    description: 'A tile for each row.',
    when: 'each row is best known by a picture or a few lines.',
  },
  calendar: {
    description: 'Rows on the days of a date (by), across to until when they last.',
    when: 'rows are things that happen on days: visits, deadlines, bookings.',
  },
  chart: {
    description:
      'Bars of rows by group, or by the months of a date (by), adding up measure or counting rows.',
    when: 'the question is how much or how many, by kind or over time.',
  },
  form: {
    description: 'One row at a time, as a form to fill in.',
    when: 'people add rows one by one, often by hand.',
  },
  map: {
    description:
      'Rows as points on a map, by a field of places or by latitude (by) and longitude (until), coloured by group.',
    when: 'rows are places: sites, jobs, customers by town.',
  },
}

// What a summary field does with the rows that point at its row, and the ops its one condition
// may take: a view's filter's, but none relative to today.
export const SUMMARY_OPS = ['count', 'sum', 'min', 'max', 'latest'] as const
export const CONDITION_OPS = [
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
  'in',
  'all_of',
  'none_of',
  'empty',
  'not_empty',
] as const

export const PROVENANCE_KINDS = ['stated', 'looked_up', 'estimated', 'assumed', 'computed'] as const
export type ProvenanceKind = (typeof PROVENANCE_KINDS)[number]

export const TRIGGER_KINDS = ['every', 'cron', 'changes', 'becomes', 'filed', 'row'] as const
export const CARD_KINDS = ['permission', 'question', 'review', 'match', 'suggestion'] as const
