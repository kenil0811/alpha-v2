// What Settings › Connections shows, worked out from what the core says: one line for each thing
// connected, whatever is behind it, and one tile for each that could be.
import type {
  AccountLine,
  ConnectionView,
  ConnectorsView,
  ConnectorView,
  SiteView,
} from '@alpha/core/api'
import { describe, expect, it } from 'vitest'
import { connectedApps, found, offeredApps, type Views } from './apps.ts'

const connector = (name: string, over: Partial<ConnectorView> = {}): ConnectorView => ({
  name,
  title: name,
  auth: 'oauth',
  icon: 'plug',
  account: { label: 'Address' },
  can: [],
  ...over,
})
const connection = (connector: string, over: Partial<ConnectionView> = {}): ConnectionView => ({
  id: connector,
  connector,
  title: connector,
  account: 'sam@example.com',
  inBrowser: false,
  signsInWith: null,
  loaded: true,
  state: 'connected',
  owner: 'You',
  health: null,
  lastSyncAt: null,
  tables: [],
  settings: null,
  reaches: [],
  refused: [],
  canAllow: false,
  computer: null,
  leftOut: 0,
  ...over,
})
const line = (over: Partial<AccountLine>): AccountLine => ({
  key: 'google:sam@example.com',
  provider: 'google',
  title: 'Google',
  account: 'sam@example.com',
  state: 'connected',
  problem: null,
  landed: [],
  reads: [],
  by: 'You',
  mine: true,
  connections: [],
  adds: [],
  ...over,
})
const CONNECTORS = [
  connector('gmail', { title: 'Gmail', auth: 'secret', icon: 'mail', can: ['Your mail'] }),
  connector('google', { title: 'Google', icon: 'mail', can: ['Your calendar', 'Your contacts'] }),
  connector('outlook', { title: 'Outlook', icon: 'mail' }),
  connector('post', { title: 'Post', auth: 'secret', icon: 'mail' }),
  connector('linkedin', {
    title: 'LinkedIn',
    auth: 'browser',
    icon: 'network',
    site: 'linkedin.com',
    can: ['Your connections', 'The job searches you give it'],
  }),
  connector('calendar', { title: 'Calendar', auth: 'system', icon: 'calendar', onComputer: true }),
  connector('folder', { title: 'Folder', auth: 'path', icon: 'folder', onComputer: true }),
]
const pc = {
  id: 'pc1',
  name: 'Sam’s laptop',
  platform: 'darwin',
  online: true,
  paused: null,
  pairedAt: null,
  lastSeenAt: null,
  version: '1.0.0',
  here: false,
  browser: true,
  chrome: true,
  sites: [],
  reads: [],
  turnsOn: true,
  lends: [],
}
const views = (over: {
  connections?: ConnectionView[]
  lines?: AccountLine[]
  sites?: SiteView[]
  computers?: (typeof pc)[]
}): Views => ({
  connectors: {
    connectors: CONNECTORS,
    connections: over.connections ?? [],
    added: [],
    failed: [],
    signInApps: [],
  } satisfies ConnectorsView,
  accounts: {
    lines: over.lines ?? [],
    left: [],
    google: { loaded: true, ready: true, mail: true },
    microsoft: { loaded: true, ready: false },
    other: ['post'],
    appPassword: [],
    owner: true,
    ownerName: 'Sam',
  },
  computers: {
    computers: over.computers ?? [],
    downloads: [{ platform: 'darwin-arm64', title: 'Mac', url: '/x', kind: 'installer' }],
  },
  sites: over.sites ?? [],
  owner: true,
})
const at = '2026-01-05T09:00:00.000Z'

describe('What is connected', () => {
  it('is one line each: a computer with all it lends, an account with its mail and calendar', () => {
    const v = views({
      computers: [pc],
      connections: [
        connection('gmail'),
        connection('google', { signsInWith: 'Google' }),
        connection('calendar', { computer: { name: 'Sam’s laptop', online: true } }),
        connection('linkedin', { title: 'LinkedIn', inBrowser: true, account: 'linkedin.com' }),
      ],
      lines: [
        line({
          connections: [
            { id: 'gmail', connector: 'gmail', auth: 'secret', state: 'connected' },
            { id: 'google', connector: 'google', auth: 'oauth', state: 'connected' },
          ],
        }),
      ],
      sites: [
        { site: 'linkedin.com', at, on: null },
        { site: 'example.com', at, on: null },
      ],
    })
    const all = connectedApps(v)
    // LinkedIn's own site is LinkedIn, never a second line
    expect(all.map((a) => [a.name, a.sub, a.state])).toEqual([
      ['Sam’s laptop', 'Your computer', 'connected'],
      ['Google', 'sam@example.com', 'connected'],
      ['LinkedIn', 'Signed in as you', 'connected'],
      ['example.com', 'Signed in as you', 'connected'],
    ])
    expect(all[1]?.can).toEqual(['Your mail', 'Your calendar', 'Your contacts'])
  })

  it('says a site signed in to is the whole site, whatever its connector reads', () => {
    const v = views({
      connections: [connection('linkedin', { title: 'LinkedIn', inBrowser: true })],
      sites: [{ site: 'example.com', at, on: null }],
    })
    const asks = 'type, post or send anything'
    expect(connectedApps(v).map((a) => [a.can, a.asks, a.never])).toEqual([
      [['Anything you can do on LinkedIn, as you'], asks, null],
      [['Anything you can do on example.com, as you'], asks, null],
    ])
    const offered = offeredApps(views({})).find((o) => o.name === 'LinkedIn')
    expect(offered?.sub).toBe('The whole site, as you')
  })

  it('puts what needs the person first, with the one press that puts it right', () => {
    const v = views({
      computers: [pc],
      connections: [
        connection('linkedin', {
          title: 'LinkedIn',
          inBrowser: true,
          state: 'needs_sign_in',
          health: 'Sign in again.',
        }),
        connection('gmail', { state: 'needs_sign_in', health: 'The password changed.' }),
      ],
      lines: [
        line({
          state: 'failed',
          connections: [
            { id: 'gmail', connector: 'gmail', auth: 'secret', state: 'needs_sign_in' },
          ],
        }),
      ],
    })
    expect(connectedApps(v).map((a) => [a.name, a.state, a.needs?.press, a.needs?.fix])).toEqual([
      [
        'Google',
        'needs',
        'Sign in again',
        { do: 'form', connector: 'gmail', account: 'sam@example.com' },
      ],
      ['LinkedIn', 'needs', 'Sign in again', { do: 'sign_in', connection: 'linkedin' }],
      ['Sam’s laptop', 'connected', undefined, undefined],
    ])
  })

  it('leaves out what was disconnected, and says a computer that is off is off', () => {
    const v = views({
      computers: [{ ...pc, online: false }],
      connections: [connection('linkedin', { state: 'paused' })],
      lines: [line({ state: 'off' })],
    })
    expect(connectedApps(v).map((a) => [a.name, a.state])).toEqual([['Sam’s laptop', 'away']])
  })
})

describe('What could be connected', () => {
  it('is one tile for each app, never one for each way of reaching it', () => {
    expect(offeredApps(views({})).map((o) => o.name)).toEqual([
      'Google',
      'Microsoft 365',
      'LinkedIn',
      'Other email',
      'Your Mac or PC',
      'A website',
    ])
  })

  it('leaves out a site signed in to already, which is signed in to once', () => {
    const v = views({ connections: [connection('linkedin', { inBrowser: true })] })
    expect(offeredApps(v).map((o) => o.name)).not.toContain('LinkedIn')
  })

  it('is found by any of its words, and a website by its address', () => {
    const all = offeredApps(views({}))
    const names = (words: string) => found(all, words).map((o) => o.name)
    expect(names('gmail')).toEqual(['Google'])
    expect(names('outlook')).toEqual(['Microsoft 365'])
    expect(names('https://www.example.com/jobs')).toEqual(['example.com'])
    // a site that is an app is that app
    expect(names('www.linkedin.com')).toEqual(['LinkedIn'])
    expect(names('zzz')).toEqual([])
  })
})
