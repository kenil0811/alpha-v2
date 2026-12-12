// The apps on Settings › Connections (Kenil, 12 Dec): what a person has connected, and what they
// could, each an app by its name, whatever is behind it (a sign-in page, a password, a site in
// Chrome, their own computer). Worked out from what the core says of its connectors, accounts,
// sites and computers; the page and its one dialog draw only this.
import type {
  AccountLine,
  AccountsView,
  ComputersView,
  ComputerView,
  ConnectionView,
  ConnectorsView,
  ConnectorView,
  SiteView,
} from '@alpha/core/api'

// What its tile shows: its first letter, or a picture for what has no name of its own.
export type Picture = 'letter' | 'mail' | 'computer' | 'site'

export interface Views {
  connectors: ConnectorsView
  accounts: AccountsView | null
  computers: ComputersView | null
  sites: SiteView[]
  owner: boolean // sees everyone's, and may disconnect them
}

// What one press puts right, when an app needs the person.
export type Fix =
  | { do: 'sign_in'; connection: string; site?: string | undefined } // its page or its window opens
  | { do: 'form'; connector: string; account: string } // a password to give again
  | { do: 'settings'; pane: string } // the Mac's own switch
  | { do: 'again'; connection: string } // tried again

export interface Connected {
  key: string
  name: string
  sub: string
  picture: Picture
  tone: number // its tile's colour, of the eight a choice can have
  state: 'connected' | 'needs' | 'away'
  needs: { words: string; press: string; fix: Fix } | null
  can: string[]
  asks: string | null // what Alpha does there only with their yes: "send anything"
  never: string | null // what it never does there, in a sentence
  mine: boolean // theirs to disconnect
  line?: AccountLine
  connection?: ConnectionView
  computer?: ComputerView
  site?: SiteView
}

// Its address: beside Connections, its panel (ConnectionBeside.tsx).
export const connectionHref = (a: Pick<Connected, 'key'>) =>
  `#/connection/${encodeURIComponent(a.key).replace(/%3A/g, ':')}`

// Where its panel reads what was done there: its connections, and the site signed in to.
export function aboutHref(a: Connected, v: Views): string {
  const ids = a.computer
    ? a.computer.lends.map((l) => l.connection)
    : (a.line?.connections ?? (a.connection ? [a.connection] : [])).map((k) => k.id)
  const c = v.connectors.connectors.find((x) => x.name === a.connection?.connector)
  const site = a.site?.site ?? c?.site
  return `/api/connections/about?ids=${ids.join(',')}${site ? `&site=${encodeURIComponent(site)}` : ''}`
}

// What a press on an app not connected opens.
export type Offer =
  | { kind: 'app'; connector: ConnectorView } // one connector, connected its own way
  | { kind: 'google' | 'microsoft' } // a provider, whose mail and calendar may be two connectors
  | { kind: 'mail'; connectors: ConnectorView[] } // any other mailbox
  | { kind: 'computer' }
  | { kind: 'site'; address?: string }

export interface Offered {
  key: string
  name: string
  sub: string
  picture: Picture
  tone: number
  find: string // more words it is found by
  offer: Offer
}

const PROVIDER: Record<string, { name: string; sub: string; find: string; tone: number }> = {
  google: {
    name: 'Google',
    sub: 'Mail, calendar, contacts',
    find: 'gmail email inbox',
    tone: 5,
  },
  microsoft: {
    name: 'Microsoft 365',
    sub: 'Outlook mail, calendar, contacts',
    find: 'outlook office email inbox',
    tone: 1,
  },
}
const FAMILY = ['gmail', 'google', 'outlook']

// What Alpha can reach once something is connected, and what it asks first. A site its person signs
// in to themselves (a website, LinkedIn) is worked on in a browser as them, so it is anything they
// can do there, whatever its connector itself reads (Kenil, 12 Dec); what asks is rule L2's.
export const onSite = (name: string) => ({
  can: [`Anything you can do on ${name}, as you`],
  asks: 'type, post or send anything',
  never: null,
})
export const reachOf = (c: ConnectorView) =>
  c.site ? onSite(c.title) : { can: c.can, asks: c.asks ?? null, never: c.never ?? null }

// A steady colour for an app by its name, so it looks the same in every list.
export const toneOf = (name: string) => 1 + ([...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 8)

const isMail = (c: ConnectorView) => c.icon === 'mail' && !FAMILY.includes(c.name)
// what is read on a computer is that computer's, never an app of its own
const ofComputer = (c: ConnectorView) => c.auth === 'system' || c.auth === 'path' || !!c.onComputer

// What a connection that stopped asks of its person, in the words of its one button.
function needsOf(k: ConnectionView): Connected['needs'] {
  const words = k.health ?? 'It needs you.'
  if (k.settings)
    return { words, press: 'Open System Settings', fix: { do: 'settings', pane: k.settings } }
  if (k.state === 'needs_sign_in')
    return {
      words,
      press: 'Sign in again',
      fix:
        k.inBrowser || k.signsInWith
          ? { do: 'sign_in', connection: k.id }
          : { do: 'form', connector: k.connector, account: k.account },
    }
  return { words, press: 'Try again', fix: { do: 'again', connection: k.id } }
}

const broken = (k: ConnectionView) =>
  k.loaded && ['needs_sign_in', 'broken', 'waiting'].includes(k.state)

export function connectedApps(v: Views): Connected[] {
  const { connectors, connections } = v.connectors
  const of = (name: string) => connectors.find((c) => c.name === name)
  const out: Connected[] = []
  // a computer is one connection, what it lends its switches
  for (const pc of v.computers?.computers ?? []) {
    const bad = connections.find((k) => k.computer?.name === pc.name && broken(k))
    out.push({
      key: `computer:${pc.id}`,
      name: pc.name,
      sub: pc.here ? 'The computer Alpha runs on' : 'Your computer',
      picture: 'computer',
      tone: 4,
      state: pc.here || pc.online ? (bad ? 'needs' : 'connected') : 'away',
      needs: bad && pc.online ? needsOf(bad) : null,
      can: [],
      asks: null,
      never: null,
      mine: true,
      computer: pc,
    })
  }
  // an account, with its mail and its calendar on one line
  for (const l of v.accounts?.lines ?? []) {
    if (l.state === 'off') continue
    const ks = l.connections.flatMap((x) => connections.find((k) => k.id === x.id) ?? [])
    const bad = ks.find(broken)
    const p = PROVIDER[l.provider]
    const read = ks.flatMap((k) => of(k.connector) ?? [])
    const asks = read.find((c) => c.asks)?.asks ?? null
    out.push({
      key: l.key,
      name: p?.name ?? l.title,
      sub: l.account,
      picture: 'letter',
      tone: p?.tone ?? toneOf(l.title),
      state: bad ? 'needs' : 'connected',
      needs: bad ? needsOf(bad) : null,
      can: [...new Set(ks.flatMap((k) => of(k.connector)?.can ?? []))],
      asks,
      // an account whose mail it sends changes something there, so only one it just reads says this
      never: asks ? null : (read.find((c) => c.never)?.never ?? null),
      mine: l.mine,
      line: l,
    })
  }
  // every other app
  for (const k of connections) {
    const c = of(k.connector)
    if (k.state === 'paused' || k.computer || (c && (ofComputer(c) || isMail(c)))) continue
    if (FAMILY.includes(k.connector)) continue
    out.push({
      key: k.id,
      name: k.title,
      // a site read as its person has no account to name
      sub: !k.inBrowser ? k.account : broken(k) ? (c?.site ?? '') : 'Signed in as you',
      picture: 'letter',
      tone: toneOf(k.title),
      state: !k.loaded || broken(k) ? 'needs' : 'connected',
      needs: broken(k) ? needsOf(k) : null,
      ...(c ? reachOf(c) : { can: [], asks: null, never: null }),
      mine: v.owner || k.owner === 'You',
      connection: k,
    })
  }
  // a website signed in to, unless it is an app's own (LinkedIn's)
  for (const s of v.sites) {
    if (out.some((a) => a.connection && of(a.connection.connector)?.site === s.site)) continue
    out.push({
      key: `site:${s.site}`,
      name: s.site,
      sub: 'Signed in as you',
      picture: 'site',
      tone: 6,
      state: 'connected',
      needs: null,
      ...onSite(s.site),
      mine: true,
      site: s,
    })
  }
  // what needs the person comes first
  return out.sort((a, b) => Number(b.state === 'needs') - Number(a.state === 'needs'))
}

export function offeredApps(v: Views): Offered[] {
  const { connectors, connections } = v.connectors
  const out: Offered[] = []
  for (const kind of ['google', 'microsoft'] as const)
    if (v.accounts?.[kind].loaded) {
      const p = PROVIDER[kind] as (typeof PROVIDER)[string]
      out.push({ ...p, key: kind, picture: 'letter', offer: { kind } })
    }
  const others = connectors.filter((c) => !FAMILY.includes(c.name) && !ofComputer(c))
  for (const c of others.filter((x) => !isMail(x))) {
    // a site is signed in to once
    if (c.auth === 'browser' && connections.some((k) => k.connector === c.name)) continue
    out.push({
      key: c.name,
      name: c.title,
      sub: c.site
        ? 'The whole site, as you'
        : c.can
            .join(', ')
            .replace(/(^|, )Your /g, '$1')
            .replace(/^./, (x) => x.toUpperCase()),
      picture: 'letter',
      tone: toneOf(c.title),
      find: c.name,
      offer: { kind: 'app', connector: c },
    })
  }
  const mail = others.filter(isMail)
  if (mail.length)
    out.push({
      key: 'mail',
      name: 'Other email',
      sub: 'Any mailbox with a password',
      picture: 'mail',
      tone: 8,
      find: `imap inbox ${mail.map((c) => c.title).join(' ')}`,
      offer: { kind: 'mail', connectors: mail },
    })
  if (v.computers?.downloads.length)
    out.push({
      key: 'computer',
      name: 'Your Mac or PC',
      sub: 'Calendar, contacts, folders',
      picture: 'computer',
      tone: 4,
      find: 'computer laptop files folder browsing apps windows',
      offer: { kind: 'computer' },
    })
  out.push({
    key: 'site',
    name: 'A website',
    sub: 'Any site you sign in to',
    picture: 'site',
    tone: 6,
    find: 'web page portal chrome browser',
    offer: { kind: 'site' },
  })
  return out
}

// What a search finds: apps by any of their words, and a website when an address is typed.
export function found(apps: Offered[], words: string): Offered[] {
  const w = words.trim().toLowerCase()
  if (!w) return apps
  const hits = apps.filter((a) => `${a.name} ${a.sub} ${a.find}`.toLowerCase().includes(w))
  const address = w.replace(/^(https?:\/\/)?(www\.)?/, '').replace(/\/.*$/, '')
  const app = apps.find((a) => a.offer.kind === 'app' && a.offer.connector.site === address)
  if (app) return [app]
  if (!/^[\w-]+(\.[\w-]+)+$/.test(address)) return hits
  return [
    {
      key: `site:${address}`,
      name: address,
      sub: 'Sign in to this website',
      picture: 'site',
      tone: 6,
      find: '',
      offer: { kind: 'site', address },
    },
    ...hits,
  ]
}
