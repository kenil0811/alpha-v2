// The firm's lines as the window shows them (step 2's plan, 28 Nov): boundaries, those waiting on
// their Save card, and How to work lines. Part of the window's contract (types.ts).

// A boundary as its line shows it, in code's own words with today's names.
export interface RuleView {
  id: string
  words: string
  parts: { text: string; bold: boolean }[] // what differs from line to line in bold
  // what it is about alone, for a list whose heading says whether Alpha asks first: "Send email to
  // sam@example.com"; and the places it names, by their names
  act: { text: string; bold: boolean }[]
  on: {
    agent: string | null
    automation: string | null
    module: string | null
    person: string | null // whose own it is ("you"), where Alpha has more than one person
    onItsOwn: boolean // only what Alpha does on its own
  }
  said: string | null // the words it was asked in
  side: 'never' | 'ask' | 'may'
  kind: 'approved' | 'inferred'
  where: string // everyone, or the places it names (a module, an agent, an automation, a person's own)
  module: string | null
  agent: string | null
  user: string | null // one person's own
  automation: string | null
  madeBy: string
  madeAt: string
  uses: number
  lastUsedAt: string | null
  offAt: string | null // switched off, kept; on again clears it
  always: boolean // a standing permission given with Always
  noticedFrom: { id: number; at: string; words: string }[] // the lines Alpha noticed it in
  kit: string | null // the kit it came with, by name: its own line, switched off but never deleted
  managed: string | null // who manages its kit's module: its own line then stays on
}

// A boundary waiting on its Save card: Approve and Decline answer the card itself,
// by its yes and no as their words.
export interface WaitingRuleView {
  card: string
  words: string // the boundary as it would hold, in code's own words
  side: 'never' | 'ask' | 'may'
  where: string // everyone, or the places it names
  module: string | null
  agent: string | null
  user: string | null
  automation: string | null
  replaces: string | null // the boundary it would be saved over, rewritten on its line
  askedAt: string
  yes: string
  no: string
}

// A How to work line: the person's words, for everyone, one person, a module or one agent; or a
// kit's own, switched off but never changed or deleted here.
export interface HowLineView {
  id: string
  words: string
  for: 'everyone' | 'me' | 'module' | 'agent'
  module: string | null
  agent: string | null
  heading: string | null // a group of its own ("About you")
  madeBy: string
  madeAt: string
  offAt: string | null
  kit: string | null
  managed: string | null
}

// A line of a setup table written as text (step 3): the person's words, how Alpha read them into a
// check ("Price, at most $40,000"), or why it could not, and what the module's script last found.
export interface TextLineView {
  key: string
  under: string
  words: string
  whose: 'yours' | 'assumed'
  read: boolean
  why: string | null
  // how it is held, said once beside it: a check a field holds, one Alpha judges from each row's
  // own words, or a term a step uses (a number, a list); none while it is not read
  held: 'check' | 'judged' | 'term' | null
  reading: string | null
  measured: boolean // a check a script measures and says what it found; a term is not
  found: string | null
  offered: string | null // the kit's newer wording of a line the firm changed, marked new beside it
  kit: string | null // the kit whose line it is, by name
}

// A module's setup table written as text, as its one Rules part on Setup shows it: its lines under
// the kit's headings, its checks and its terms alike.
export interface TextTableView {
  id: string
  name: string
  about: string | null
  judge: boolean // a line code can't hold may be judged from a row's own words instead
  ranks: boolean // its lines rank rows: changed on their own page, where the effect shows first
  // each heading with the steps that decide by it: a heading a step decides by shows in that step's
  // panel, and only there (the workflows design: a line has one home)
  headings: { under: string; lines: TextLineView[]; steps: StepRef[] }[]
}

// A step of a workflow, by its workflow and its place in it.
export interface StepRef {
  workflow: { id: string; name: string }
  step: string
  index: number
}
