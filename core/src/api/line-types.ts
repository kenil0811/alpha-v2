// The firm's lines as the window shows them (step 2's plan, 28 Nov): boundaries, those waiting on
// their Save card, and How to work lines. Part of the window's contract (types.ts).

// A boundary as its line shows it, in code's own words with today's names.
export interface RuleView {
  id: string
  words: string
  parts: { text: string; bold: boolean }[] // what differs from line to line in bold
  said: string | null // the words it was asked in
  side: 'never' | 'ask' | 'may'
  kind: 'approved' | 'inferred'
  where: string // everyone, or the places it names (a module, an agent, a schedule, a person's own)
  module: string | null
  agent: string | null
  user: string | null // one person's own
  schedule: string | null
  madeBy: string
  madeAt: string
  uses: number
  lastUsedAt: string | null
  offAt: string | null // switched off, kept; on again clears it
  always: boolean // a standing permission given with Always
  noticedFrom: { id: number; at: string; words: string }[] // the lines Alpha noticed it in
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
  schedule: string | null
  replaces: string | null // the boundary it would be saved over, rewritten on its line
  askedAt: string
  yes: string
  no: string
}

// A How to work line: the person's words, for everyone, one person or a module.
export interface HowLineView {
  id: string
  words: string
  for: 'everyone' | 'me' | 'module'
  module: string | null
  heading: string | null // a group of its own ("About you")
  madeBy: string
  madeAt: string
}
