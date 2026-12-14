// What a person is looking for among a table's rows, and how each row fits it (the kit format's ranks;
// rules W23), as the window draws them.

// A row against one line: meets it, misses it, or does not say, with why in the row's own words.
export interface FitMark {
  verdict: 'yes' | 'no' | 'unknown'
  why: string | null
}

// The lines a table's rows are held to, on the table itself; each row's marks come in the same order.
export interface FitLines {
  by: { id: string; name: string } // the table the lines are written in
  lines: { words: string; must: boolean }[] // must: one a row may not miss
}

// The page the lines are written on.
export interface FitView {
  id: string
  name: string
  about: string | null
  measured: { id: string; name: string }
  drops: string // the heading a row must meet
  prefers: string // the heading that counts, in order
  matches: string[] // how well a row fits, in words, the best first
  lines: FitLineView[]
  rows: FitRowView[] // the rows it is shown on, the best fitting first
  // what saving the lines as they are would change; none on the saved list
  change: { out: number; back: number; moved: number; tried: number } | null
}
export interface FitLineView {
  key: string | null // none: not saved yet
  under: string
  words: string
  meets: number
  misses: number
  offered: string | null // its module's newer wording of a line they changed
}
export interface FitRowView {
  id: string
  name: string
  decided: string | null // where a row stands that the lines decide no more: Shortlisted
  match: number | null // its place in matches; none when it is out
  was: 'out' | 'up' | 'down' | 'back' | null // what the change does to it: out, or its move in the list
  marks: FitMark[] // in the order of lines
}

// Why a row was wrong for them, as a line to look at before it is saved.
export interface FitWhy {
  table: string
  line: { key: string | null; under: string; words: string }
}
