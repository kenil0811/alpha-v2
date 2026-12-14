// The window's contract for a row on its own and a table's fields, beside
// types.ts, which re-exports it.
import type { FitLines } from './fit-types.ts'
import type { RowView } from './types.ts'

export interface FieldView {
  id: string
  name: string
  slug: string
  kind: string // a summary's is the kind it shows as: a count is a number
  choices: string[]
  tones: Record<string, 'good' | 'warn' | 'bad' | 'accent'> // a choice's colour, where it is a state
  default: string | null // the choice a new row takes when it gives none, for everyone (★)
  many: boolean // a relation holding a list of rows, or a choice holding several (tags)
  relatesTo: string | null // the table a relation's rows are picked from
  // a summary: what it is in words; worked out from other rows, never written
  summary: string | null
  about: string | null // one sentence on what it means
  aboutBy: 'kit' | 'alpha' | 'person' | null // whose sentence: the kit's, assumed by Alpha, or yours
  auto?: boolean // it follows the work on the row: no hand sets it
}

// One a picker offers: a row of the table a relation points at, or a person, by
// name, with a hint where two might read the same (a person's organization or address).
export interface Pick {
  id: string
  name: string
  hint: string | null
}

// A change of a row in one press, as its module says it: offered on the rows whose fields (by slug)
// hold one of these choices.
export interface RowMoveView {
  name: string
  // asks why once it is done, for the table of lines that says what fits: the reasons to press
  why?: { table: string; reasons: string[] }
  when: Record<string, string[]>
}

// What puts a moved row back, for Undo: each field's value before, or none where Reset brings back what
// a script or a page gave.
export interface MovedView {
  name: string
  back: { field: string; value?: unknown }[]
}

// A row on its own, for its view in the panel and as a page.
export interface RowPageView {
  table: { id: string; name: string; module: { id: string; name: string } }
  documents: string[] | null
  fields: FieldView[]
  row: RowView
  names: Record<string, string>
  title: string
  number: string | null // its address: 1.3.4 is the fourth row of the first module's third
  moves?: RowMoveView[]
  opens?: 'page' // its table's rows open as this page, on the first of its tabs
  fit?: FitLines // the lines it is held to; its marks are on the row
  head?: string[] // the slugs of the fields said under its name, in order
  flow?: RowFlow // its page is a flow of steps, for a row the person goes through now
  turn?: RowTurn // where it stands among the rows that wait for the person
}

// A row's page as steps, one at a time: its tabs by id, and the move for a row they will not go on with.
export interface RowFlow {
  steps: string[]
  no: string | null
}

// A row's place among those that wait for the person, to go from one to the next: all of them in the
// order they are gone through, and which this one is.
export interface RowTurn {
  rows: string[]
  at: number // from 0; -1 when it is not one of them any more
}

// What is around a row: its parts, the rows that link to it, the notes that mention it.
export interface RowAround {
  parts: {
    table: { id: string; name: string }
    relation: string // the part's field naming this row
    fields: FieldView[]
    rows: { id: string; values: Record<string, unknown> }[] // the ones changed most lately
    count: number // how many in all
    names: Record<string, string> // the people and rows its fields name, by name
  }[]
  links: {
    table: { id: string; name: string }
    field: string
    rows: { id: string; name: string }[]
  }[]
  mentions: { table: { id: string; name: string }; rows: { id: string; name: string }[] }[]
}

// A list a workflow reads row by row: the workflows that do, the rows switched off, which they pass
// by, and what each row gave when it was last read: when, and its words or why it failed.
export interface RowSwitches {
  by: string[]
  off: string[]
  reads: Record<string, { at: string; ok: boolean; words: string }>
}

// A row of a kept list said as one sentence: the parts that differ from row to row in bold, a
// light line under it, a chip for where it holds, greyed when it no longer holds.
export interface RowLine {
  parts: { text: string; bold: boolean }[]
  light: (string | { at: string })[] // words, and dates the window says in the person's own day
  chip: string | null
  dim: boolean
}
