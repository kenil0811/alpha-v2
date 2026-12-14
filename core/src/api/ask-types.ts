// The window's contract for a workflow's step that asks the person (docs/rules.md, W17): what waits
// at it, and each row laid out for its own screen. Beside types.ts, which re-exports it.
import type { FieldView } from './row-types.ts'

// A step that asks, as a tab of its module.
export interface AskStepView {
  automation: string
  step: string // its name, which the tab says
  kind: 'review' | 'question'
  waiting: number
}

export interface AskListView {
  step: AskStepView | null // null: its workflow or its step is gone
  does: string[]
  items: AskItemView[]
}

// The rows of a table that wait for the person, by id, and the step each waits at: its own review, or
// a question that names it.
export type RowWaits = Record<string, { module: string; automation: string; step: string }>

// One row that waits: its card, what the person may answer, and what they look at to decide.
export interface AskItemView {
  card: string
  row: string
  table: { id: string; name: string }
  name: string
  yes: string
  no: string | null
  change: string | null // the step their own words take it back to
  sites: string[] // the sites their yes also sends it on (W18)
  options: string[] // a question's answers to press
  // a choice of Yes and No kept on the question's row, drawn as a tick
  tick: { field: string; on: boolean } | null
  shows: AskShown[] // in the order the step says them
  names: Record<string, string> // the rows and people its fields name, by name
}

export type AskShown =
  // of: for a relation, what its rows are called (Applications)
  | { kind: 'field'; field: FieldView; value: unknown; of?: string }
  // the files of a kind on the row, the newest first, with the lines a field beside it quotes marked
  | { kind: 'files'; name: string; files: { hash: string; name: string; pdf: boolean }[] }
  // the rows of a table that are part of it: each its words and the one field they may type over
  | { kind: 'part'; table: { id: string; name: string }; groups: AskGroup[] }

export interface AskGroup {
  name: string | null // a choice of the part's first choice field
  fold: boolean // the last of them starts folded: what needs no look
  items: { row: string; name: string; field: string; words: string }[]
}

// Where sentences stand on the pages of a PDF: boxes in points, counted up from the page's foot.
export interface FoundLines {
  words: string
  page: number
  boxes: [number, number, number, number][]
}

// A tab Alpha draws on a row (the kit format's A tab Alpha draws): what it shows now.
export type DrawnView = DrawnBrief | DrawnDocument | DrawnAnswers | DrawnThread

// What a row is about, to read before anything is done on it: a few short parts, then the whole of it.
export interface DrawnBrief {
  as: 'brief'
  parts: { name: string; words: string }[]
  whole: { name: string; words: string } | null
}

// A document: the newest of its kind on the row, what is said above it with the lines it quotes
// marked, and the box that asks for a change of it.
export interface DrawnDocument {
  as: 'document'
  kind: string // the kind of document, for when there is none yet
  file: { hash: string; name: string; pdf: boolean } | null
  beside: { name: string; words: string }[]
  change: RowAsk | null
  // the ones to start from, the one it was made from, and keeping this one among them
  picks: {
    options: { id: string; name: string; about: string }[]
    on: string | null
    use: RowAsk | null
    keep: RowAsk | null
  } | null
}

// A row's button that takes the person's words: the workflow it runs, its name and what its box says.
export interface RowAsk {
  automation: string
  label: string
  box: string
}

// The answers a form takes, one list: the ones that wait for the person first, then the rest in the
// order the form asks them.
export interface DrawnAnswers {
  as: 'answers'
  table: string // the id of the table whose rows they are, where a typed answer goes
  items: DrawnAnswer[]
  waits: number // how many of them hold the yes back: not answered, or not what the form takes
  defaults: string | null // the table that keeps the answers that are the same every time, by name
  over: boolean // it has gone out: read, not changed
  rewrite: RowAsk | null // an answer written again as they ask
  // the yes at the foot, once its card is here
  yes: { card: string; label: string; sites: string[] } | null
}

// What a form takes in a box: the person's own words, a number, a date, one of the answers it offers,
// the row's document, or nothing, as it is kept on the site itself (a profile's work experience).
export type TakesKind = 'words' | 'number' | 'whole' | 'date' | 'choice' | 'file' | 'site'

export interface DrawnAnswer {
  row: string
  name: string // the question
  field: string
  words: string // what goes in, empty while nobody knows
  needed: boolean
  takes: TakesKind
  options: string[] // the answers the form offers, when it offers a list
  says: string | null // what the form says an answer must be
  wrong: string | null // why the form would not take what stands there
  // where it is from: the person's defaults, new for this row, or a default they changed for it
  from: 'defaults' | 'new' | 'changed' | null
  savable: boolean // Save as default has something to save
  // the row's own document, for one that takes a file, and which kind it is
  file: { hash: string; name: string; kind: string } | null
  link: string | null // where one kept on the site is changed
  // it waits on a question of its own, which may be asked by other rows too: answered on its card
  asks: {
    card: string
    options: string[]
    tick: { table: string; row: string; field: string; on: boolean } | null
    also: number // how many other rows wait on the same answer
  } | null
}

// What was written about a row, newest first, and what was sent: the notes beside it are the row's
// own discussion.
export interface DrawnThread {
  as: 'thread'
  messages: {
    row: string
    title: string
    at: string | null
    from: string
    words: string
    kind: string | null
    tone: string | null
    whole: string
    link: string | null
  }[]
  sent: { hash: string; on: string; at: string }[] // the pages as they were once sent
}
