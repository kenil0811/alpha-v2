// What a connector is: a manifest, the tables its items land in, tools whose effects
// the core's gates read, a check that the account works, and a sync that lands what is new.
// A connector imports only this SDK; the core gives it a Host.
import type { z } from 'zod'
import type { BrowserEngine } from './browser.ts'
import type { Effect } from './effects.ts'
import type { HelperOptions } from './helper.ts'

// secret: an app password or API key the person types in Alpha's own form, never the model.
// oauth: the client's own sign-in app, the person signing in in their browser; `oauth` names the
// provider (signin.ts) and the permissions it asks for, and host.secret() is a short-lived token.
// browser: a browser profile the person signs into.
// system: the Mac asks the person itself (Calendar, Contacts).
// path: a place on this Mac the person names (a watched folder); nothing to sign in to.
export type AuthKind = 'secret' | 'oauth' | 'browser' | 'system' | 'path'

// The pictures the window has for a connector's tile.
export type Icon = 'mail' | 'calendar' | 'people' | 'network' | 'folder' | 'plug'

// A connector describes itself; the core names no connector. What the window
// shows for it (its tile, its first-open step, the System Settings pane after a no, a warning)
// is all here.
export interface Manifest {
  name: string // gmail: letters, digits and dashes; the model's tools are mcp__<name>__<tool>
  title: string // Gmail
  auth: AuthKind
  icon?: Icon
  account: { label: string; placeholder?: string }
  secret?: { label: string; help: string; url?: string }
  // oauth: whose sign-in, and the permissions it asks for, within what the provider's sheet has IT
  // approve
  oauth?: { provider: string; scopes: string[] }
  // Pacing per account: calls a minute, and a day's budget where the service has one.
  pace: { perMinute: number; perDay?: number }
  // How often its sync runs, when it has one.
  syncEveryMinutes?: number
  // Where it runs: where Alpha runs (server, the default); only on a person's own computer, through
  // the Bridge (computer); or either (a folder: on a Mac's own Alpha there, on a server on a
  // person's computer). On a server, one that runs on a computer is lent from that computer.
  runs?: 'server' | 'computer' | 'either'
  // The plugin it comes with (interviews): known to an Alpha, and offered to its computers' Bridge,
  // only where alpha.yaml switches that plugin on (rules P1)
  plugin?: string
  // browser: where the person signs in themselves, in Google Chrome
  signIn?: string
  // system: the System Settings pane (Privacy & Security › <pane>) that turns Alpha on after a no
  system?: { pane: string }
  // Its step on the first open, when it has one: why the person would connect it.
  setup?: { sub: string }
  // What Alpha can reach once it is connected, as the person reads it before they say yes ("Your
  // mail"); what it does there only with their yes ("send anything"); and in a sentence what it
  // never does. One they sign in to in Chrome needs none of them: agents work on that site as them,
  // so the window says it is the whole site.
  can?: string[]
  asks?: string
  never?: string
  // In one paragraph, for a form with no list (Set up Alpha's tile), where the plain one is wrong.
  warning?: string
  // The hosts it reaches (host, or host:port): its process may reach these and the hosts the
  // person approved on a connection, nothing else. A library that dials
  // out itself is handed `proxy()`.
  reaches?: string[]
  // It reads sites the person chooses: a host it was refused can be allowed beside the refusal.
  chosenSites?: boolean
  // A business system the firm keeps its records in (QuickBooks): read whole, the never-use list
  // never applied, since its accounts and clients carry its words as everyday work (Bank fees,
  // Harbor Dental). None: a person's own mail, calendar, contacts, files or computer, where the list
  // applies (rules N1, Kenil 30 Nov).
  business?: boolean
}

// The kinds a table's fields can have: the kit API's list, said again here so a connector imports
// only this SDK (the core checks the two lists agree).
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
  'notes',
  'summary',
] as const
export type FieldKind = (typeof FIELD_KINDS)[number]

// How a table's rows name people, by its fields' names (the core's people read them): each row
// is a person, or an exchange with people whose fields hold addresses as a message writes them.
export type PeopleMap =
  | {
      each: 'person'
      name?: string // none: their name comes from wherever else they are known
      emails?: string
      phones?: string
      profile?: string
      company?: string
      title?: string
      you?: { field: string; is: string } // the person's own card
    }
  | {
      each: 'exchange'
      channel: string
      at: string
      from?: string
      to?: string[]
      with?: string[]
      sent?: { field: string; is: string }
      by?: string // who started it: a meeting's organizer
      about?: string // what it was about: a message's subject, a meeting's title
      you?: string // the person's own address in it
    }

export interface TableSpec {
  name: string
  // the module it sits in, when not its connector's own: a shared table (Events, Contacts) that
  // other connectors land in too
  module?: string
  fields: { name: string; kind: FieldKind; choices?: string[] }[]
  people?: PeopleMap
  // What may change at the source (rules D9): these fields, each change sent only through this
  // one tool, which leaves the world (outward). A table that declares none is never written back:
  // a person's value on it is a correction kept in Alpha.
  writes?: { fields: string[]; action: string }
  // Its card on a person's Home, when they add it (ui-rules O4): the number it leads with (rows
  // new since the person last opened the table, or today's by its date field), how a line reads
  // (one field, then a second under it), and the rows it counts. None: it is not offered on Home.
  home?: HomeCard
}

export interface HomeCard {
  name?: string // the card's name, when not its table's (Events reads Calendar)
  counts: 'new' | 'today'
  date?: string // the field its lines are ordered by, and today's is read from
  line: [string] | [string, string]
  only?: Record<string, string> // the rows it counts: these fields holding these values
}

export interface Item {
  key: string // the item's own id at its source
  values: Record<string, unknown> // by field name
}

export interface Landed {
  added: number
  changed: number
  same: number
}

// What the core gives a connection. A connector in its own process asks the core
// for what it lands, keeps, knows and browses, so those answer later: await each. Its cursor is
// the one given with the call, and a journal line or a new cursor is said and not waited on.
export interface Host {
  account: string
  // where the person signed in to, as the sign-in's provider named it (Intuit: the QuickBooks
  // company picked); none until they have
  place?: string | null
  // the secret the person typed; for a connector that signs in as the person (oauth), a
  // short-lived token the core renews, never the one it keeps
  secret(): Promise<string | null>
  cursor(): string | null
  setCursor(cursor: string | null): void
  // What of its tables the person keeps in Alpha, by the connector's own names: a sync reads only
  // these. None said: all of them.
  keeping?: string[] | null
  // existing: change only rows already kept (a mark on an older message is not a new row).
  land(table: string, items: Item[], options?: { existing?: boolean }): Landed | Promise<Landed>
  // Items the source deleted, by their own ids, or by a field holding the source's id for them
  // (by): their rows are kept and marked gone (rules D8).
  gone?: (table: string, keys: string[], options?: { by?: string }) => number | Promise<number>
  // A file kept and read into a document, as if the person had dropped it in.
  keepFile?: (
    name: string,
    bytes: Uint8Array,
    mime: string,
  ) => { isNew: boolean } | Promise<{ isNew: boolean }>
  // The human-pace browser, for a site the person signed in to (auth: browser); await each of
  // its methods, as the browser stays with the core.
  browser?: () => BrowserEngine
  // The item keys a table keeps already (a read that stops at what it knows).
  keys?: (table: string) => string[] | Promise<string[]>
  // Alpha's Mac helper, run by the core so macOS keeps its permission with Alpha's own app.
  helper?: (args: string[], options?: HelperOptions) => Promise<unknown>
  journal(words: string, data?: Record<string, unknown>): void
  // How many rows or files of a read were left out as on the never-use list (rules N1): counted,
  // never which.
  leftOut?: (table: string, count: number) => void
}

// Whether a sync is to read what this table holds: the person keeps it in Alpha.
export const keeps = (c: Call, table: string): boolean =>
  !c.host.keeping || c.host.keeping.includes(table)

// A connection's calls go through the SDK: paced, retried, journaled, recorded or replayed.
export interface Call {
  host: Host
  call<T>(name: string, args: unknown, fn: () => Promise<T>): Promise<T>
}

// What a write or a send is, once done: final (an email
// sent), or taken back by its counter-action (a saved draft deleted) or its exact undo. A tool
// that says nothing is final. Revert in Activity runs the take-back, with `result`, what the
// tool's run returned.
export type Undo<I = unknown> =
  | 'final'
  | {
      kind: 'undoable' | 'counter'
      said: string // on the card: "Revert deletes the draft again."
      words: (input: I, result: unknown) => string // "Deletes the draft to priya@…"
      run: (c: Call, input: I, result: unknown) => Promise<unknown>
    }

export interface Tool<S extends z.ZodRawShape = z.ZodRawShape> {
  description: string
  input: S
  effect: Effect | ((input: z.infer<z.ZodObject<S>>) => Effect)
  undo?: Undo<z.infer<z.ZodObject<S>>>
  // What a card shows when the call waits on one: a line, and the whole of it.
  preview?: (input: z.infer<z.ZodObject<S>>) => { words: string; detail?: string; yes?: string }
  // What the step is called where the person reads it (Activity): plain words, no tool names.
  words?: (input: z.infer<z.ZodObject<S>>) => string
  run: (c: Call, input: z.infer<z.ZodObject<S>>) => Promise<unknown>
}

export interface SyncResult {
  rows: number // what the account holds now in the synced scope, for the health judgement
  sawNew: boolean
}

// A file an item carries: an email's attachment. inline: shown in the body (a logo, a signature).
export interface ItemFile {
  name: string
  mime: string
  bytes: Uint8Array
  inline: boolean
}

export interface Connector {
  manifest: Manifest
  guide: string // what the model reads about it
  module: string // where its tables live
  tables: TableSpec[]
  // biome-ignore lint/suspicious/noExplicitAny: each tool has its own input shape
  tools: Record<string, Tool<any>>
  check?: (c: Call) => Promise<void> // the account works; throws in plain words when it does not
  sync?: (c: Call) => Promise<SyncResult>
  // The files an item carries, fetched when the core needs them (an email's attachments); field
  // is the item's field that names them, so the core knows which items carry any.
  files?: { table: string; field: string; fetch: (c: Call, item: string) => Promise<ItemFile[]> }
}

export function defineTool<S extends z.ZodRawShape>(t: Tool<S>): Tool<S> {
  return t
}

// A failure the person can act on, in their words.
// busy: the service asked to wait ("too many requests"), so nothing was done and the runtime waits
// and tries again, for as long as it asked (retryAfterMs) when it said
// away: the computer the connection runs on is not connected now (the Bridge); nothing was tried,
// and it goes again when the computer is back
export type ProblemKind = 'sign_in' | 'blocked' | 'gone' | 'busy' | 'waiting' | 'away' | 'other'

export class Problem extends Error {
  readonly kind: ProblemKind
  readonly retryAfterMs: number | undefined
  readonly at: string | undefined // the address it met it at, when not the one asked for
  constructor(
    words: string,
    kind: ProblemKind = 'other',
    options: { retryAfterMs?: number; at?: string } = {},
  ) {
    super(words)
    this.kind = kind
    this.retryAfterMs = options.retryAfterMs
    this.at = options.at
  }
}
