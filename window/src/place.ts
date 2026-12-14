// Where the window is: its address read as a place (a screen, and what is open on it). Out of
// App.tsx and Shell.tsx, so those only shrink (the window file wall).
import type { AskPlace } from './AskScreen.tsx'
import type { FilePlace } from './FileView.tsx'
import { splitBeside } from './opened.ts'

export type Place =
  | { at: 'home' }
  | { at: 'conversation'; setup: boolean } // Agents: the chosen agent's chat, or its Setup
  | { at: 'parts' }
  | {
      at: 'new'
      setup: boolean
      task: string | null
      change?: string
      workflow?: string
      step?: string
      tidy?: boolean // it was built before workflows: make what it does by itself into them
    } // New module: what it should do, then the build's task; or a change to a module (its id), about one of its workflows or a step of it
  | { at: 'plugin'; name: string } // a plugin's own page
  | { at: 'item'; kind: 'automation' | 'run' | 'rule'; id: string }
  | { at: 'agent'; id: string }
  | { at: 'work'; id: string } // the work on a task, on a page of its own
  | { at: 'row'; id: string }
  | { at: 'card'; id: string } // a card on its own page
  | {
      at: 'table'
      id: string
      row: string | null
      only: string[] | null
      of: string | null
      field: string | null
    }
  | {
      at: 'module'
      id: string
      tab: 'overview' | 'setup' | 'details' | null
      page: string | null
      ask?: AskPlace // a workflow's step that asks the person
    }
  | { at: 'settings'; section: string | null; open: string | null }
  | { at: 'file'; place: FilePlace }
  | { at: 'computer'; id: string }
  | { at: 'people'; kind: 'person' | 'company'; id: string | null }
  | {
      at: 'tasks'
      list: 'today' | 'week' | 'overdue' | 'waiting' | 'open' | 'done'
      id: string | null
      setup: boolean // Tasks' Setup, the bar's second tab
    }

export function placeOf(address: string): Place {
  // what is open beside the page is not the page
  const hash = splitBeside(address).base
  const m = /^#\/table\/([^/?]+)(?:\/([^/?]+))?(?:\?(.*))?$/.exec(hash)
  if (m?.[1]) {
    // ?only=<rows> (the rows a page counted), ?of=<row> (the parts of a row), ?field=<name>
    // (that value's panel)
    const query = new URLSearchParams(m[3] ?? '')
    const only = query.get('only')
    return {
      at: 'table',
      id: m[1],
      row: m[2] ?? null,
      // ?only= with nothing after it is a count of none: no rows, never every row
      only: only === null ? null : only.split(',').filter(Boolean),
      of: query.get('of'),
      field: query.get('field'),
    }
  }
  const f = /^#\/file\/([0-9a-f]{16,})(?:\?(.*))?$/.exec(hash)
  if (f?.[1]) {
    const q = new URLSearchParams(f[2] ?? '')
    const box = q.get('box')?.split(',').map(Number)
    return {
      at: 'file',
      place: {
        hash: f[1],
        sheet: q.get('sheet'),
        cell: q.get('cell'),
        page: q.get('page') ? Number(q.get('page')) : null,
        box:
          box?.length === 4 && box.every(Number.isFinite)
            ? (box as [number, number, number, number])
            : null,
        line: q.get('line') ? Number(q.get('line')) : null,
      },
    }
  }
  // #/intelligence was Settings' other half: its old addresses read as Settings' (forwarded)
  const c = /^#\/(?:settings|intelligence)\/connections\?connect=([\w-]+)$/.exec(hash)
  if (c) return { at: 'settings', section: 'connections', open: c[1] ?? null }
  // Files on one module's files, from its Setup
  const fm = /^#\/(?:settings|intelligence)\/files\?module=([\w-]+)$/.exec(hash)
  if (fm) return { at: 'settings', section: 'files', open: fm[1] ?? null }
  // Logs on one workflow's runs, from its head line's ⋮
  const lw = /^#\/settings\/logs\?workflow=([\w-]+)$/.exec(hash)
  if (lw) return { at: 'settings', section: 'logs', open: lw[1] ?? null }
  const s = /^#\/(?:settings|intelligence)(?:\/(\w+))?$/.exec(hash)
  if (s) return { at: 'settings', section: s[1] ?? null, open: null }
  const work = /^#\/tasks\/([\w-]+)\/work$/.exec(hash)
  if (work?.[1]) return { at: 'work', id: work[1] }
  const tk = /^#\/tasks(?:\/([\w-]+)|\?list=(\w+))?$/.exec(hash)
  if (tk)
    return {
      at: 'tasks',
      setup: tk[1] === 'setup',
      list:
        (tk[2] as 'today' | 'week' | 'overdue' | 'waiting' | 'open' | 'done' | undefined) ??
        'today',
      id: tk[1] === 'setup' ? null : (tk[1] ?? null),
    }
  const pp = /^#\/people(?:\/([\w-]+)|\?(companies))?$/.exec(hash)
  if (pp) return { at: 'people', kind: pp[2] ? 'company' : 'person', id: pp[1] ?? null }
  if (hash === '#/conversation' || hash === '#/conversation/setup')
    return { at: 'conversation', setup: hash.endsWith('/setup') }
  // New module, its Setup, or the build it started: the task in the address, so it reopens there
  const ch = /^#\/new\/change\/([\w-]+)(?:\?(?:(tidy)|workflow=([\w-]+)(?:&step=([^&]+))?))?$/.exec(
    hash,
  )
  if (ch?.[1])
    return {
      at: 'new',
      setup: false,
      task: null,
      change: ch[1],
      ...(ch[2] ? { tidy: true } : {}),
      ...(ch[3] ? { workflow: ch[3] } : {}),
      ...(ch[4] ? { step: decodeURIComponent(ch[4]) } : {}),
    }
  const nm = /^#\/new(?:\/([\w-]+))?$/.exec(hash)
  if (nm)
    return nm[1] === 'setup'
      ? { at: 'new', setup: true, task: null }
      : { at: 'new', setup: false, task: nm[1] ?? null }
  if (hash === '#/parts') return { at: 'parts' }
  const pl = /^#\/p\/([a-z][a-z0-9-]*)$/.exec(hash)
  if (pl?.[1]) return { at: 'plugin', name: pl[1] }
  // a row's own page, a card's
  const rw = /^#\/(row|card)\/([\w-]+)$/.exec(hash)
  if (rw?.[2]) return { at: rw[1] === 'card' ? 'card' : 'row', id: rw[2] }
  const pc = /^#\/computer\/([\w-]+)$/.exec(hash)
  if (pc?.[1]) return { at: 'computer', id: pc[1] }
  const ag = /^#\/agent\/([\w-]+)$/.exec(hash)
  if (ag?.[1]) return { at: 'agent', id: ag[1] }
  // a run's page, also where the rows a count of it opened go on a ⌘-click (opened.ts ranHref),
  // and a workflow's, where a step's panel goes (stepHref)
  const it = /^#\/(automation|run|rule)\/([\w-]+)(?:\?(?:rows=[\w%.:-]+|step=\d+))?$/.exec(hash)
  if (it?.[1] && it[2])
    return { at: 'item', kind: it[1] as 'automation' | 'run' | 'rule', id: it[2] }
  const ask = /^#\/module\/([^/]+)\/ask\/([\w-]+)\/([^/?]+)(?:\?row=([\w-]+))?$/.exec(hash)
  if (ask?.[1] && ask[2] && ask[3])
    return {
      at: 'module',
      id: ask[1],
      tab: null,
      page: null,
      ask: { automation: ask[2], step: decodeURIComponent(ask[3]), row: ask[4] ?? null },
    }
  const mod = /^#\/module\/([^/]+)(?:\/(overview|setup|details|page\/([\w-]+)))?$/.exec(hash)
  if (mod?.[1])
    return {
      at: 'module',
      id: mod[1],
      tab: mod[2] === 'overview' || mod[2] === 'setup' || mod[2] === 'details' ? mod[2] : null,
      page: mod[3] ?? null,
    }
  return { at: 'home' }
}

// A computer's, an automation's and a rule's own page sit under Settings on the rail, an agent's under
// Agents. Old Intelligence addresses become Settings' (bookmarks, links kept elsewhere), and Settings'
// old list of agents is Agents' Setup.
export const forward = (hash: string): string =>
  hash
    .replace(/^#\/intelligence(?=$|[/?])/, '#/settings')
    .replace(/^#\/settings\/agents$/, '#/conversation/setup')
    // something connected has no page of its own: it opens beside Connections
    .replace(/^#\/connection\/([\w:%.-]+)$/, '#/settings/connections?beside=connection/$1')

export const inAgents = (p: Place): boolean => p.at === 'conversation' || p.at === 'agent'

export const inSettings = (p: Place): boolean =>
  p.at === 'settings' ||
  (p.at === 'item' && p.kind === 'rule') ||
  p.at === 'computer' ||
  (p.at === 'item' && p.kind === 'automation')
