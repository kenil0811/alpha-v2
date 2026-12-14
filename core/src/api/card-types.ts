// A card's shape for the window (split from types.ts for its wall): what waits for the person, and
// what each kind of card shows beside its words.
import type { DraftView, FilingView, MatchView } from './types.ts'

export interface CardView {
  id: string
  task: string | null // raised in this task's own thread
  kind: string
  state: string
  words: string
  detail: string | null // the whole of it: the message as it will go
  help?: string | null // what its ⓘ says (ui-rules R10)
  gate: string | null
  connector: string | null // for a connection's sign-in: which form to open
  connects?: string | null // a question whose yes opens Connections, at this connector ('' the list)
  site: string | null // for a site's sign-in: the site, opened in a window of Alpha's browser
  options: string[]
  cannotUndo: string | null
  answer: string | null
  restsOn: string[] // what the card rests on, in words
  module: string | null // the module it belongs to, for a lens
  agent: string // the agent whose chat it shows in; the Chief of staff for what no agent raised
  automation?: { id: string; name: string } | null // the automation whose run raised it, if one did
  filing?: FilingView | null // a file from the mail: where it is proposed to go
  draft?: DraftView | null // an automation's email for the person's yes
  match?: MatchView | null // people or companies that may be one, side by side
  review?: ReviewView | null // rows an automation puts to the person, a choice on each
  acting?: ActingView | null // a step in the browser that waits for the person's yes
  recommends?: { answer: string; why: string } | null // what its asker recommends (rules C1)
  decision?: DecisionView | null // a decision: its Yes writes the owner's task (rules C2)
  label?: string | null // what the card is, where it is not a plain question (a build's brief, Ready)
  // a row that waits at a workflow's step, as Home says it: its module, its words, the same for several
  // at once, and where it is answered. key: the rows that wait for the same thing
  home?: {
    key: string
    module: string
    one: string
    many: string
    href: string
    all: string
  } | null
  cleared?: boolean // off their Home, still waiting there
  // how a question is answered: one option, several, a number, a date or a few words
  answerAs?: 'one' | 'several' | 'number' | 'date' | 'text' | null
}

// A decision as the window shows it: what, its amount, who owns it by name, and by when.
export interface DecisionView {
  what: string
  amount: string | null
  owner: string
  by: string // YYYY-MM-DD
}

// A browser step's card: the page's picture with the element outlined, and the standing
// permission's sentence when Always is offered.
export interface ActingView {
  picture: string | null
  always: string | null
  watch: string | null // the work's tab to open, on a card that asks the person onto a page
}

// Rows an automation puts to the person on one card: each with why, and the choices it offers.
export interface ReviewView {
  table: string
  field: string
  choices: string[] // the first is the usual yes
  rows: { id: string; name: string; note: string | null; value: string | null }[]
  open: number // rows not yet decided
  edits?: string // a field the person may reword on a row before deciding it (a line for How to work)
}
