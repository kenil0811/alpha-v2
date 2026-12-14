// What the window may import from the core: the shapes of the api, never its code.
import type { ViewKind } from '@alpha/kit-sdk'
import type { AgentView } from './agent-types.ts'

import type { AskStepView, RowWaits } from './ask-types.ts'
import type { CardView } from './card-types.ts'
import type { ReadByView } from './connector-types.ts'
import type { FitLines, FitMark } from './fit-types.ts'
import type { FieldView, RowLine, RowMoveView, RowSwitches } from './row-types.ts'

export interface Health {
  ok: true
  version: string
  build: string | null // the window this core serves: a window on another build reloads
}

export type { HomeAppView } from '../modules/home-apps.ts'
export type { ChooserView, TabView } from '../modules/tabs.ts'
export type { Made, Sourced, Version } from '../world/tabs/results.ts'
export type { Named, ValueSource } from '../world/tabs/sources.ts'
export type { RowTab } from '../world/tabs/store.ts'
export type { ActingView, CardView, DecisionView, ReviewView } from './card-types.ts'
export type {
  AccountLine,
  AccountsView,
  BridgeDownload,
  ComputerPageView,
  ComputersView,
  ComputerView,
  ConnectionAboutView,
  ConnectionView,
  ConnectorsView,
  ConnectorView,
  ReadByView,
  SignInAppView,
  SyncView,
} from './connector-types.ts'
export type { DayEventView, DayTaskView, DayView } from './day-types.ts'
export type { SayView } from './discussion-types.ts'
export type {
  FileView,
  KeptFileView,
  ModuleFileView,
  RowFileView,
} from './file-types.ts'
export type { ForYouLineView, ForYouView, MentionView } from './for-you-types.ts'

import type { ViewOf } from './me-types.ts'
import type {
  InsideModuleView,
  ModuleRead,
  ModuleScript,
  ModuleSkill,
  PageSummary,
} from './module-types.ts'

export type {
  CardPlace,
  CardWidth,
  ChartLook,
  Layout,
  Me,
  RecordKept,
  TabsKept,
  ViewOf,
  Workspace,
} from './me-types.ts'
export type * from './row-types.ts'

// What Find (⌘K) found beyond screens and tables: rows, by their words.
export interface FoundRow {
  label: string
  hint: string // its table
  href: string
}

// A line about some rows (what a reader found): each can be opened, and one choice set on it.
export interface AboutRows {
  table: string
  rows: { id: string; name: string; value: string | null }[]
  choice: { field: string; value: string; label: string } | null
}

export interface StreamLine {
  id: number
  at: string
  actor: 'person' | 'alpha' | 'automation' | 'connector' | 'system'
  kind: string
  words: string
  turn: string | null
  card: string | null
  module: { id: string; name: string } | null // the module it belongs to, for topic chips
  data: Record<string, unknown>
}

// One side of a pair on a match card: enough to tell the two apart.
export interface SideView {
  id: string
  kind: 'person' | 'company'
  name: string
  emails: string[]
  phones: string[]
  profile: string | null
  companies: string[]
  from: string[] // the tables it came from
  last: string | null
  count: number
}

export interface MatchView {
  pairs: {
    id: string
    why: string
    state: 'found' | 'proposed' | 'merged' | 'apart' | 'withdrawn'
    a: SideView // the one known longer, which a merge keeps
    b: SideView
  }[]
  open: number
  samePlace: number // undecided pairs with the same name and company
}

// A person's or company's page.
export interface PersonView {
  id: string
  // their rows in the one-row-per-person tables of People's module
  per: { table: { id: string; name: string }; fields: FieldView[]; row: RowView | null }[]
  kind: 'person' | 'company'
  name: string
  emails: string[]
  phones: string[]
  profile: string | null
  domains: string[]
  merged: { id: string; name: string }[] // each can be unmerged
  companies: {
    id: string
    name: string
    title: string | null
    since: string
    ended: string | null
  }[]
  people: { id: string; name: string; title: string | null }[] // a company's, now
  from: { table: string | null; name: string; count: number }[] // where Alpha knows them from
  contact: {
    days: number
    last: string | null
    count: number
    channels: { channel: string; count: number }[]
    first: 'you' | 'them' | null
  }
  // the rows of the person's modules that name them: a person field, or an address of theirs
  rows: {
    table: string
    module: string
    name: string
    field: string
    href: string
    record: string
  }[]
  history: {
    at: string
    channel: string
    by: 'you' | 'them' | null
    about: string | null
    href: string // its row
  }[]
  createdAt: string
}

// An automation's draft on its card: the email to change, what it is about, the Not now reasons, and Always when three unchanged sends of its kind have earned it.
export interface DraftView {
  automation: string
  kind: string
  message: { to: string; cc?: string; subject: string; body: string }
  note: string | null
  about: { table: string; row: string; name: string } | null
  reasons: string[]
  always: string | null // the standing permission's sentence, when offered
}

// What this Mac still needs, for the first open and Settings › Boundaries, On this computer.
export interface SetupView {
  claude: { signedIn: boolean; email: string | null; how: string | null; problem: string | null }
  route: 'subscription' | 'key'
  // each connector that asks for a place on the first open, as it describes itself
  steps: { connector: string; title: string; sub: string; done: boolean }[]
  chrome: boolean // Google Chrome, for sites the person signs in to
  keepAwake: boolean | null // the Mac kept from sleeping while plugged in; none where it can't be
  // what alpha.yaml says of this install: shown under This Mac
  install: { owner: string; port: number; home: string; reportTo: string | null }
  readers: {
    browser: 'ready' | 'preparing' | 'not yet' | 'failed' // the reading browser
    documents: 'ready' | 'preparing' | 'not yet' | 'failed' // the document reader
    problem: string | null
  }
}

// A file that came by mail, waiting to be filed: the email, what the file is, the place the model proposed and how sure, and the rows named, to pick another.
export interface FilingView {
  file: string
  name: string
  mime: string
  from: string
  subject: string
  date: string
  about: string
  sure: 'sure' | 'likely' | 'unsure'
  why: string
  table: string | null
  row: string | null
  kind: string | null
  already: string[] // the row's files of that kind already, which File it keeps and Replace takes off
  always: string | null // the standing permission's sentence, when offered
  places: { table: string; name: string; kinds: string[]; rows: { id: string; name: string }[] }[]
}

export interface Stream {
  lines: StreamLine[]
  cards: CardView[] // every card waiting for the person
  forYou: number // the lines under For you not opened yet (A8)
  asked: string[] // those raised by agents this conversation asked
  waiting: { id: string; doing: string | null }[] // this conversation's asks not answered yet
  serving: string | null // the teammate this agent is working for just now
  watch: { tab: string; site: string } | null // the page this agent works on as you, to watch
  busy: boolean
  running: { id: string; name: string; module: string | null }[] // automations' runs going now
  reading: { connection: string; title: string; account: string }[] // connections being read now
  // connections that need the person to sign in; one read as them signs in in Chrome
  // connections that need the person: a sign-in, or the customer's own step (waiting, with what)
  attention: {
    connector: string
    title: string
    connection: string
    inBrowser: boolean
    signsInWith: string | null // signed in as the person with a provider (Microsoft)
    waiting: string | null
  }[]
  tasks: { open: number; overdue: number; today: number } // for the rail's badge
  failed: string[] // agents that failed since the person last opened their chat (ui-rules A11)
  settingUp: string | null // what the core is still putting in after it started (the kits)
  lastId: number
}

export interface TableSummary {
  id: string
  name: string
  rows: number
  place: 'main' | 'part' | 'setup' | 'people' // a tab, on its row (`of`), setup, People's columns
  of: string | null
  tab: boolean // a part or setup table kept as a tab too
  number: string | null // its address: 1.3 is the first module's third (shape/numbers.ts)
  view: ViewKind // how it opens for everyone, until a person picks another
  lists: { id: string; name: string; isDefault: boolean }[] // its saved lists, by name
}

export interface ModuleSummary {
  id: string
  name: string
  parent: string | null // the module it sits inside
  number: string | null // its address, 1 or 1.2 inside module 1
  people: boolean // People and Organizations are its tabs (module.yaml people: true)
  hidden: boolean // kept off the rail for everyone (module.yaml hidden: true)
  pages: PageSummary[]
  tables: TableSummary[]
  asks?: AskStepView[] // its workflows' steps that ask the person, each a tab
}

// Where a value came from, in words the person reads, with what to open.
// The sources a table's cell draws a mark for, one list for the core and the window: a table's
// read carries only these of each row's sources, with a value kept beside it (routes/tables.ts),
// and the grid marks each (≈ an estimate, ? an assumption).
export const CELL_MARKS = { estimated: '≈', assumed: '?' } as const

export interface SourceView {
  kind: 'stated' | 'looked_up' | 'estimated' | 'assumed' | 'computed'
  words: string
  at: string
  open?:
    | {
        file: string
        cell?: string
        sheet?: string
        page?: number
        box?: [number, number, number, number] // in points, counted up from the page's foot
        line?: number
      }
    | { url: string }
    | { line: number }
  note?: string // a computed value's sum with its numbers, or each check it made
  // beside a value the person typed over: what a page or a connection read since, or what Alpha
  // works it out as now (rules D3), which Reset brings back
  beside?: { value: unknown; words: string; reset: string; note?: string }
}

// One value's history, newest first.
export interface HistoryView {
  value: unknown
  source: SourceView | null
}

export interface RowView {
  id: string
  values: Record<string, unknown>
  sources: Record<string, SourceView>
  // by field: why a value that came in does not look right (rules D23), until the person settles it
  doubts?: Record<string, string>
  read?: { from: string; at: string } // a mirror's row: when its system was last read (D12)
  gone?: string // when its source deleted it; kept, out of the default list (D8)
  number?: number // its place in its table: row 4 of table 1.3 is 1.3.4
  fit?: FitMark[] // how it fits the lines that rank its table, in their order (TableView.fit)
}

export interface TableView {
  id: string
  name: string
  about: string | null // one sentence on what a row of it is
  aboutBy: 'kit' | 'alpha' | 'person' | null
  module: { id: string; name: string }
  mirror: string | null // the system that keeps its rows' record (rules D1)
  managed: string | null // who manages its module, when it is managed: its shape is fixed (M2)
  fields: FieldView[]
  documents: string[] | null // the kinds of document its rows take, when it names them
  rows: RowView[]
  names: Record<string, string> // the rows its relations point at and the people it holds, by name
  views: SavedView[]
  startView: ViewOf | null // how its kit says it first opens, until the person picks a view
  drawn: ViewOf | null // how the asking person draws it, as the core keeps it (a list Alpha laid out for them)
  number?: string | null // its address, 1.3 (shape/numbers.ts)
  readBy: ReadByView[] // the connections that fill it, read again from its ⋮
  // the buttons its module's automations put on each row (a row trigger): each runs that
  // automation on the row it is pressed on
  buttons?: { automation: string; label: string }[]
  switches?: RowSwitches // where a workflow reads its rows one by one
  waits?: RowWaits // rows that wait for the person at a workflow's step that asks
  moves?: RowMoveView[] // what a person does to a row in one press
  opens?: 'page' // a click on a row opens its own page
  fit?: FitLines // the lines its rows are held to
  ranks?: true // it is those lines: it opens as the page they are written on
  discussion?: Record<string, { count: number; last: string; at: string; words: string }> // A8
}

// A list kept outside a module's tables (people, organizations, tasks, automations, standing
// permissions), served as a table to draw and edit in place.
export interface KeptTable extends TableView {
  kept: {
    name: string
    editable: string[]
    why: string
    counts?: Record<string, number>
    layout?: ViewKind // how the list opens, when not as a table
    lines?: Record<string, RowLine> // each row as one sentence, for the list layout
  }
}

// A saved view (world/views.ts), its fields by id.
export type { ViewKind }
export type FilterOp =
  | 'is'
  | 'is_not'
  | 'contains'
  | 'not_contains'
  | 'starts'
  | 'ends'
  | 'eq'
  | 'ne'
  | 'gt'
  | 'lt'
  | 'between'
  | 'before'
  | 'after'
  | 'today'
  | 'this_week'
  | 'next_days'
  | 'in'
  | 'all_of'
  | 'none_of'
  | 'empty'
  | 'not_empty'
  | 'me' // a person field naming the one looking (Mine)
export type TotalOp =
  | 'sum'
  | 'avg'
  | 'min'
  | 'max'
  | 'count'
  | 'empty'
  | 'filled'
  | 'unique'
  | 'earliest'
  | 'latest'
export interface FilterRule {
  field: string
  op: FilterOp
  value?: string | number | null | undefined
  value2?: string | number | null | undefined
  values?: string[] | undefined
}
export interface ViewConfig {
  kind: ViewKind
  search: string
  filters: { match: 'all' | 'any'; rules: FilterRule[] }
  sorts: { field: string; dir: 'asc' | 'desc' }[]
  group: string | null
  folded: string[] // the choices whose columns a board folds away at its right
  by: string | null
  until: string | null // the date a calendar's item ends, for its week and day
  measure: string | null
  hidden: string[]
  rows: string[] // a list that keeps exactly these rows (Save as a list on ticked rows); none: all
  away: string[] // rows taken out of this list (Hide on ticked rows)
  order: string[]
  widths: Record<string, number>
  frozen: number // the columns that stay at the left as the table scrolls across
  wrap: string[] // the fields whose words run onto more lines
  overflow: string[] // the fields whose long words run on into empty neighbours; any other is cut at its edge
  totals: Record<string, TotalOp>
  colours: {
    tint: string | null
    when: {
      field: string
      op: 'gt' | 'lt' | 'eq' | 'before' | 'after'
      value: string | number | null
      tone: 'good' | 'warn' | 'bad' | 'accent'
    }[]
  }
}
export interface SavedView {
  id: string
  name: string
  config: ViewConfig
  isDefault: boolean
  madeBy: 'person' | 'alpha' | 'kit'
  about: string | null // the question the view answers
}

// The person's own data (Settings › Backup and restore): what the world holds and weighs, and its backups.
export interface BackupView {
  name: string
  at: string // when it was taken
  size: number // bytes
  kind: 'daily' | 'now' | 'before' | 'migration'
}

export interface DataPageView {
  world: { size: number; rows: number; lines: number; version: number }
  files: { size: number; count: number }
  modules: { size: number }
  backups: BackupView[] // newest first
  exportsTo: string // where Take my data puts the archive
}

// An automation as Settings shows it: its trigger in words, on or paused.
export interface AutomationView {
  id: string
  name: string
  state: 'on' | 'paused'
  description: string | null
  needs: string | null // what it needs that is not there: "Gmail connected"
  when: string
  lastRunAt: string | null
  running: boolean
  wakes: { id: string; name: string } | null // the agent it hands what it found to
}

// A module that does work on its own: from a kit or made in the desk.
export interface WorkingModuleView {
  id: string
  name: string
  kit: {
    name: string
    version: string
    source: string
    api: number
    maintainer: { name: string; address: string } | null
    core: boolean // Alpha's own kit: kept by the core, never uninstalled
    changes: number // changes of the person's a maintained kit's maintainer has not seen
  } | null
  automations: AutomationView[]
}

// What of a kit is the person's now: changed files, rows, views and fields, and the fields the kit no longer uses with the rows still under them.
export interface YoursView {
  files: { path: string; state: 'changed' | 'removed' }[]
  rows: { table: string; tableId: string; key: string; id: string; name: string }[]
  views: { table: string; tableId: string; id: string; name: string }[]
  fields: { table: string; tableId: string; id: string; name: string }[]
  removed: { table: string; tableId: string; fieldId: string; name: string; rows: number }[]
}

// A module's head and its parts, for its screen.
export interface ModuleView {
  id: string
  name: string
  people: boolean // People and Organizations are its tabs
  kit: {
    name: string
    version: string
    maintainer: { name: string; address: string } | null
    core: boolean
    changes: number
    imported: string // when its last version came in
    signed: boolean | null // its last pack signed by Kenil's key; none: from a folder, or before 8 Dec
  } | null
  automations: AutomationView[]
  sites: number // how many sites its readers may read
  notes: string // NOTES.md, as written
  // its checks (its tests), each with how it last came out and when (rules D21)
  checks: {
    name: string
    result: 'passed' | 'failed' | null
    why: string | null
    at: string | null
  }[]
  scripts: ModuleScript[] // its code, with the automations that run each
  skills: ModuleSkill[] // how its work is done (how-tos)
  reads: ModuleRead[] // the other modules whose tables its scripts read
  readBy: ModuleRead[] // and those that read its
  // what it is for, and whose words: the kit's, Alpha's (assumed) or the person's
  businessCase: {
    for: string
    keeps: string
    decides: string
    by: 'kit' | 'alpha' | 'person'
  } | null
  parent: string | null
  pages: PageSummary[]
  tables: TableSummary[]
  asks: AskStepView[]
  modules: InsideModuleView[] // the modules inside it
}

// What Alpha remembers: the standing instructions the person gave, for them or for everyone.
// The model as the person chooses it: a provider per route, each saying what it can do.
export interface ProviderView {
  route: 'subscription' | 'key'
  title: string
  can: string // what it can do, in a line
  cannot: string | null // what another listed provider can and this one cannot
  needsKey: boolean
  chosen: boolean
}

export interface ModelView {
  desk: string
  route: 'subscription' | 'key' // their own subscription; the firm's key through Claude Code
  hasKey: boolean // a key is kept in the Keychain
  token: boolean | null // on a server: whether a subscription token is kept; elsewhere none
  providers: ProviderView[]
}

// A run in Activity: an automation's or a reader's, or a connection reading its account.
export interface RunView {
  id: string
  // an automation's run, a connection's read, Alpha's turn changing rows or memory, a removal, a
  // person's revert, a person's change to a memory
  kind: 'run' | 'read' | 'turn' | 'removal' | 'revert' | 'memory' | 'discussion'
  name: string
  module: string | null // its name
  moduleId: string | null
  workflow: string | null // the workflow it is a run of, by id: Logs shows one workflow's runs
  startedAt: string
  ms: number | null // how long it took, once it ended
  state: 'running' | 'ok' | 'failed' | 'stopped'
  words: string | null
  tokens: number | null // null: no model was used
  usd: number | null // what its uses of the model cost; null: none, or unknown
  quiet: boolean // it ended and changed nothing
  steps: { id: number; at: string; kind: string; words: string }[]
  // Revert, or Bring back a removal, where it wrote rows; `what` names it in the pop-up and line
  undo: { target: UndoTarget; label: 'Revert' | 'Bring back'; what: string } | null
}

// What a revert puts back: an automation's run, a turn of Alpha's, or one line (a removal, a revert).
export type UndoTarget = { run: string } | { turn: string } | { line: number }

// What Revert or Bring back would do, said before it does it.
export interface UndoView {
  can: boolean
  words: string
  left: string[]
}

// A task as a list shows it: its state, due, priority, owner and where it sits.
export interface TaskLineView {
  id: string
  title: string
  state: 'todo' | 'doing' | 'waiting' | 'done' | 'dropped'
  due: string | null
  overdue: boolean
  remindAt: string | null
  repeat: string | null
  priority: 'high' | 'normal' | 'low'
  owner: string // in words: You or Alpha
  ownerKind: 'person' | 'alpha'
  ownerId: string | null // the agent's id when an agent holds it
  place: { words: string; path: string[]; href: string | null }
  parent: string | null
  children: number
  childrenDone: number
  build?: string // a build on New module: where it stands, in the person's words
}

export interface TasksView {
  list: string
  lines: TaskLineView[]
  counts: Record<string, number> // per saved list
}

// A task's page.
export interface TaskView extends TaskLineView {
  agent: AgentView | null // the agent that has it
  automation: { id: string; name: string } | null // the automation this is one run of
  startsAt: string | null // when the person said it starts
  beginsAt: string | null // when its agent begins, a repeat's day counted
  notes: string | null
  remindedAt: string | null
  madeBy: string
  placedBy: string | null
  placedWhy: string | null
  createdAt: string
  doneAt: string | null
  parentTitle: string | null
  children: number
  subtasks: TaskLineView[]
  touches: { kind: 'row' | 'person' | 'file'; name: string; href: string | null }[]
  // where it sits, as it is now: the row's values, and the other open tasks there
  context: {
    values: { field: string; value: string }[]
    siblings: TaskLineView[]
  }
  history: { at: string; words: string }[]
  owners: { kind: 'person' | 'alpha'; id: string | null; name: string }[]
}

export type * from './agent-types.ts'
export type * from './ask-types.ts'
export type * from './build-types.ts'
export type * from './export-types.ts'
export type * from './fit-types.ts'
export * from './line-types.ts'
export type * from './live-types.ts'
export type * from './made-types.ts'
export type * from './module-story-types.ts'
export type * from './module-types.ts'
export type * from './read-types.ts'
export type * from './say-types.ts'
export type * from './space-types.ts'
export type * from './story-types.ts'
export type * from './workflow-types.ts'
