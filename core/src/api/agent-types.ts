// An agent and its automations as the window reads them.

// An agent as the window reads it; the Chief of staff is first and has no row.
export interface AgentView {
  id: string
  name: string
  title: string
  description: string
  model: string // what it runs on now
  chief: boolean
  // where it came from: Alpha's own, a kit's (its module), or made here; a shipped one changes
  // only with its source
  from: {
    kind: 'alpha' | 'kit' | 'here'
    label: string
    name: string | null
    module: string | null
  }
}

export interface MemoryView {
  id: string
  text: string
  essential: boolean
  yours: boolean // a person wrote or edited it: the agent cannot change it
  firm: boolean // for everyone here, not only this person
  at: string
  learnedBy: string | null // the agent that learned it, by name; none when a person wrote it
  writtenBy: string | null // the person who wrote or changed it, by name
  onlyFor: string | null // the one agent that reads it, by name; none: every agent
  row: { id: string; name: string } | null // the row it is about, while that row is there
  until: string | null // its last day (2026-12-13); after it, nothing reads it
  replacedBy: string | null // the words of the memory that took its place
  replacedAt: string | null
}

// The Memory page: the firm's and this person's own; then what nothing reads any more, the ones
// another replaced and the ones whose last day has passed
export interface MemoriesView {
  firm: MemoryView[]
  yours: MemoryView[]
  replaced: MemoryView[]
  ended: MemoryView[]
}

export interface AgentDetail extends AgentView {
  instructions: string
  skills: { name: string; description: string }[]
  files: string[]
  memories: MemoryView[]
  tasks: { id: string; title: string; state: string }[]
  // what people asked it to do on a clock, for themselves, each with who asked
  routines: AgentAutomationView[]
  // the modules' automations that hand it what they find (Repair a source, in Deal pilot)
  wokenBy: { id: string; name: string; module: { id: string; name: string } }[]
  // a kit agent's own instructions from before, kept beside its kit's once handed back (step 4)
  earlier: string | null
  sites: string[] // the sites it opens with no card, shared with its scripts and shell (sites.yaml)
}

export interface AutomationRunView {
  id: string
  at: string
  words: string // how it came out, in a few words
  task: string | null // the work it woke the agent for
  usd: number | null
}

export interface AgentAutomationView {
  id: string
  name: string
  state: 'on' | 'paused'
  what: string // what the agent does at each run
  when: string // in words
  every: { every: string; at: string | null } | null // none: a pattern the page does not edit
  hasCheck: boolean
  next: string | null
  lastRunAt: string | null
  running: boolean
  agent: { id: string; name: string }
  for: string | null // a routine: the person who asked for it, by name
  runs: AutomationRunView[] // newest first
}

// A site the person signed in to, in Alpha's browser
export interface SiteView {
  site: string // its registrable name: google.com
  at: string // when they signed in
  on: string | null // the computer of theirs it was signed in to on (the Bridge), by its name
}
