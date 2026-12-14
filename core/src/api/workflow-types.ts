// A workflow as its module's Workflows tab, its step panel, Settings › Workflows and its own page
// show it (the workflows design, step 4): one view, built from the workflow's file, the tables its
// steps use and its runs' records, so none of them can say otherwise (rules W10).

export interface TableRef {
  id: string
  name: string
}

export interface WorkflowView {
  id: string
  name: string
  description: string | null
  module: { id: string; name: string } | null // none: an agent's own routine
  // it only keeps a connection's data in step, on a schedule: listed under Kept in sync instead
  copies: boolean
  agent: { id: string; name: string } | null // the agent its waking step wakes
  state: 'on' | 'paused'
  needs: string | null // what it needs that is not there: "Gmail connected"
  // how it starts by itself, in words; a row's button is a person's own press, said only where
  // nothing else starts it
  when: string
  every: { every: string; at: string | null } | null // a start on the clock: changed in place
  next: string | null // when it next runs, on the clock and on; none while it waits or runs
  // a module's, kept in the shape modules had before workflows: it runs again only once its module
  // is rebuilt, and has no next run till then (rules W13)
  before: boolean
  // what it waits on before it runs by itself again: the person's answer on its Run again card,
  // or their yes on a card a run of it opened, opening that card
  waits: { on: 'answer' | 'yes'; card: string } | null
  running: boolean
  steps: StepView[]
  shown: ShownRun | null // the run its steps' last runs are from: its newest, or the one asked for
  earlier: EarlierRun[] // its runs, newest first
  more: boolean // runs past these
  leadsTo: LeadsTo[] // where its rows go next: an outcome another workflow starts on
  comesFrom: LeadsTo[] // where its rows come from: another workflow's outcome it starts on
}

// A step: what it uses, from its file and its tables, and how it went in the shown run.
export interface StepView {
  name: string
  does: string[]
  kind: 'runs' | 'wakes' | 'makes' | 'asks'
  // a step that asks the person: the cards that wait for them now, each by its row (rules W17)
  asks: { waiting: { card: string; name: string }[] } | null
  makes: string | null // the tab a making step makes, by key
  reads: (TableRef & { on: number; off: number }) | null // the setup table it works row by row
  works: TableRef | null // the table whose rows it works on
  // the lines it decides by, and how many Alpha judges from each row's own words
  lines: (TableRef & { headings: string[]; count: number }) | null
  outcomes: { name: string; does: string; sets: Record<string, string> | null }[]
  onlyFor: string | null
  // what it changes, as its newest run that wrote anything wrote it (rules W10): each table it adds
  // rows to or writes on, and the fields it wrote on rows already there
  changes: { table: TableRef; adds: boolean; fields: string[] }[]
  last: StepRunView | null // none: the shown run never reached it
}

// How a step went in a run, from that step's own run: its rows, the journal's lines of the run
// and the versions they wrote.
export interface StepRunView {
  run: string // the step's own run, whose rows its counts open (GET /api/runs/:id/rows)
  state: 'running' | 'ok' | 'failed' | 'stopped'
  at: string
  ended: string | null
  words: string | null
  live: { done: number; of: number } | null // while it works its list: how far it has got
  // a list worked row by row: its rows, those done, those that failed and those not reached
  list: { of: number; done: number; failed: number; left: number } | null
  wrote: (TableRef & { added: number; changed: number; fields: { name: string; rows: number }[] })[]
  outcomes: Record<string, number> // by outcome: the rows it wrote that outcome's choices on
  caught: Record<string, number> // by line key: the rows the line caught
  task: { id: string; state: string } | null // the task a waking step's agent works on
  again: boolean // the run stopped here: Run again from this step
}

export interface ShownRun {
  id: string
  state: 'running' | 'ok' | 'failed' | 'stopped'
  at: string
  ended: string | null
  words: string | null
  alone: string | null // a run of one step alone, by name
}

export interface EarlierRun {
  id: string
  state: 'running' | 'ok' | 'failed' | 'stopped'
  at: string
  ended: string | null
  words: string | null
  stoppedAt: string | null // the step a run that stopped stopped at
  // what its steps did, from their runs' records: rows added, rows that failed, rows each choice
  // an outcome sets was written on ("Shortlisted": 3)
  did: { added: number; failed: number; marked: Record<string, number> }
  // a workflow that starts on a state: each row it took, with what its first step said of it
  took: { id: string; name: string; ok: boolean | null; words: string | null }[]
}

// A step's outcome and the workflow on the other side of it.
export interface LeadsTo {
  step: string
  outcome: string
  workflow: { id: string; name: string }
}

// The rows a count opens, with why each one that failed did.
export interface RunRowsView {
  table: TableRef | null
  ids: string[]
  why: Record<string, string>
}
