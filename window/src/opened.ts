// What is open beside the page: a task, a run, a person, a row, a file, a rule, the rows a
// figure counted, the rows a count of a workflow's step opens (`ran`), a workflow's step (its
// panel, StepPanel.tsx), something connected (Settings › Connections), the day (Home's Next), a
// module's Setup (an app card's, on Home) or a card (Needs you's), opened from a link to it, kept in the address as beside=<kind>/<id> after the page's own,
// so a reload keeps it. A link inside the panel replaces what it shows. Its own page is one click
// away (Open page). A task opens beside on Tasks too (Kenil, 30 Nov); a person on People opens there.
// A workflow never opens beside: its page is its own, and its steps open beside it (Kenil, 8 Dec).

export type OpenedKind =
  | 'task'
  | 'run'
  | 'person'
  | 'row'
  | 'rule'
  | 'file'
  | 'rows'
  | 'ran'
  | 'step'
  | 'day'
  | 'setup'
  | 'card'
  | 'connection'
export interface Opened {
  kind: OpenedKind
  id: string // rows: <table>:<row>,<row>; ran: <run>:<of>[:<table, outcome or line>]; step: <workflow>:<n>
}

const PAGE: Record<Exclude<OpenedKind, 'rows' | 'ran' | 'step' | 'day' | 'connection'>, string> = {
  task: '#/tasks/',
  run: '#/run/',
  person: '#/people/',
  row: '#/row/',
  rule: '#/rule/',
  file: '#/file/',
  setup: '#/module-setup/',
  card: '#/card/',
}
// a link to each kind's page, and the screen where that kind opens itself
const LINK = /^#\/(tasks|run|people|row|rule|file|module-setup|card)\/([\w-]+)$/
// a figure that counted none still opens: its rows, of which there are none (never the whole table)
const ROWS = /^#\/table\/([\w-]+)\?only=([\w,-]*)$/
// the rows a count of a step's run opens, read from that run (GET /api/runs/:id/rows)
const RAN = /^#\/run\/([\w-]+)\?rows=([\w%.-]+(?::[\w%.-]+)?)$/
// a workflow's step by its place in it, from 1: its panel
const STEP = /^#\/automation\/([\w-]+)\?step=(\d+)$/
// something connected, by its key on Settings › Connections (connect/apps.ts connectionHref)
const CONNECTION = /^#\/connection\/([\w:%.-]+)$/
const KIND: Record<string, OpenedKind> = {
  tasks: 'task',
  run: 'run',
  people: 'person',
  row: 'row',
  rule: 'rule',
  file: 'file',
  'module-setup': 'setup',
  card: 'card',
}
const OWN: Partial<Record<OpenedKind, RegExp>> = { person: /^#\/people\b/ }
const ONE =
  /^(task|run|person|row|rule|file|rows|ran|step|day|setup|card|connection)\/([\w,:%.-]+)$/

// the day's own page is the Calendar, which the panel learns from the day itself
export const pageOf = (o: Opened): string | undefined => {
  if (o.kind === 'day') return '#/'
  if (o.kind === 'setup') return `#/module/${o.id}/setup`
  if (o.kind === 'ran') return `#/run/${o.id.split(':')[0]}`
  // a step's panel names its workflow, which opens the workflow's page: no Open page as well
  if (o.kind === 'step') return undefined
  // a connection is its panel; a computer's page is learned from it (ConnectionBeside)
  if (o.kind === 'connection') return undefined
  if (o.kind !== 'rows') return `${PAGE[o.kind]}${o.id}`
  const [table, rows] = o.id.split(':')
  return `#/table/${table}?only=${rows}`
}

// The page's own address, and what is open beside it.
export function splitBeside(hash: string): { base: string; opened: Opened | null } {
  const m = /^(.*?)[?&]beside=([\w,:%./-]+)(.*)$/.exec(hash)
  const one = m ? ONE.exec(m[2] ?? '') : null
  if (!m || !one) return { base: hash, opened: null }
  const rest = (m[3] ?? '').replace(/^&/, '')
  const base = `${m[1]}${rest ? (m[1]?.includes('?') ? '&' : '?') + rest : ''}`
  return { base, opened: { kind: one[1] as OpenedKind, id: one[2] as string } }
}

export const withBeside = (base: string, o: Opened | null): string =>
  o ? `${base}${base.includes('?') ? '&' : '?'}beside=${o.kind}/${o.id}` : base

// What a link opens beside the page it is on, if it opens beside at all.
export function linkBeside(href: string, base: string): Opened | null {
  const rows = ROWS.exec(href)
  if (rows?.[1]) return base === href ? null : { kind: 'rows', id: `${rows[1]}:${rows[2] ?? ''}` }
  const ran = RAN.exec(href)
  if (ran?.[1] && ran[2]) return { kind: 'ran', id: `${ran[1]}:${ran[2]}` }
  const step = STEP.exec(href)
  if (step?.[1] && step[2]) return { kind: 'step', id: `${step[1]}:${step[2]}` }
  const conn = CONNECTION.exec(href)
  if (conn?.[1]) return { kind: 'connection', id: conn[1] }
  const m = LINK.exec(href)
  if (!m?.[1] || !m[2]) return null
  const kind = KIND[m[1]] as OpenedKind
  if (OWN[kind]?.test(base) || base === href) return null
  if (kind === 'task' && m[2] === 'setup') return null // Tasks' Setup tab, a screen
  return { kind, id: m[2] }
}

// Go to an address as a click on a link to it would: a thing opens beside the page, anything else
// goes to its page; a ⌘-click goes to the page itself (L14). For the places that open from a button,
// a row or a result, not an <a>: a tab or a rail row shows no address at the window's foot while
// the pointer rests on it.
export function openLink(href: string, e?: { metaKey: boolean; ctrlKey: boolean }): void {
  if (e?.metaKey || e?.ctrlKey) {
    window.location.hash = href
    return
  }
  const a = document.createElement('a')
  a.href = href
  a.hidden = true
  document.body.append(a)
  a.click()
  a.remove()
}

// A link to the rows a count of a step's run counted: those it added or changed in a table, those
// it did, those that failed and those it never reached, an outcome's, a line's catch. A name is
// written so the address keeps it whole.
export function ranHref(
  run: string,
  of: 'added' | 'changed' | 'done' | 'failed' | 'left' | 'outcome' | 'caught',
  arg?: string,
): string {
  const kept = arg
    ? `:${encodeURIComponent(arg).replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`
    : ''
  return `#/run/${run}?rows=${of}${kept}`
}
