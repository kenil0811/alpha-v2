// Read now on a table: the connections that fill it, found by its lasting key,
// each with when it was read and why it can't be read now; one press reads every one that can.
// On recorded answers (two made-up Gmail accounts filling Mail), never a real account.
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MemorySecrets } from '@alpha/connector-sdk'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { loadSet, STANDARD_DIR } from '../connectors/discover.ts'
import { ConnectorService } from '../connectors/service.ts'
import { Engine } from '../engine/engine.ts'
import { World } from '../world/world.ts'
import { buildServer } from './server.ts'
import type { ConnectionAboutView, SyncView, TableView } from './types.ts'

const token = 'secret-token'
const ok = { host: '127.0.0.1:4700', 'x-alpha-token': token }
let home: string
let world: World
let engine: Engine
let svc: ConnectorService

function record(name: string, args: unknown, answer: unknown) {
  const hash = createHash('sha256')
    .update(JSON.stringify(args ?? null))
    .digest('hex')
    .slice(0, 10)
  mkdirSync(join(home, 'fixtures', 'gmail'), { recursive: true })
  writeFileSync(join(home, 'fixtures', 'gmail', `${name}-${hash}.json`), JSON.stringify(answer))
}

const page = (id: string, subject: string, last = 1) => ({
  validity: '7',
  modseq: String(last * 100),
  last,
  total: last,
  marks: [],
  headers: [
    {
      id,
      thread: id,
      from: 'Priya <priya@harbor.example>',
      fromAddress: 'priya@harbor.example',
      to: 'me@example.com',
      cc: '',
      subject,
      date: '2026-10-18T09:00:00.000Z',
      labels: 'Inbox',
      direction: 'received',
      toAddresses: 'me@example.com',
      ccAddresses: '',
      attachments: '',
      unread: true,
      starred: false,
    },
  ],
})

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'alpha-readnow-'))
  world = await World.open(join(home, 'tenants', 't_test'))
  const known = (await loadSet(STANDARD_DIR)).connectors
  svc = new ConnectorService(world, {
    secrets: new MemorySecrets(),
    fixtures: join(home, 'fixtures'),
    known,
  })
  engine = new Engine(world, { connectors: svc })
  record('check', {}, '[Gmail]/All Mail')
  record('sync', { cursor: null }, page('<a@x>', 'Deal'))
  record('sync', { cursor: 'v2:7:1:100' }, page('<b@x>', 'Hello', 2))
})

// connected, and its first read done
const connected = async (account: string) => {
  const k = await svc.connect('gmail', account, 'pass', 'u_1', true)
  await svc.sync(k.id)
  return k
}
const cursor = (id: string) => world.connections.get(id)?.cursor

afterEach(() => {
  engine.close()
  world.close()
  rmSync(home, { recursive: true, force: true })
})

const app = () => buildServer({ engine, user: world.owner('Kenil'), token, ports: [4700] })

describe('Read now on a table', () => {
  it('lists what fills it, by its key after a rename, and reads every one that can be read', async () => {
    const work = await connected('work@example.com')
    const home2 = await connected('home@example.com')
    const mail = world.shape.table('Mail') as { id: string }
    world.shape.rename({ table: mail.id }, 'Inbox', { actor: { kind: 'person', id: 'u_1' } })
    const a = app()
    const view = async () =>
      (await a.inject({ url: `/api/tables/${mail.id}`, headers: ok })).json() as TableView
    const by = (await view()).readBy
    expect(by.map((r) => [r.title, r.account, r.reason])).toEqual([
      ['Gmail', 'work@example.com', null],
      ['Gmail', 'home@example.com', null],
    ])
    expect(by.every((r) => r.lastReadAt)).toBe(true)
    // one press reads both: each goes on from where it was
    expect([cursor(work.id), cursor(home2.id)]).toEqual(['v2:7:1:100', 'v2:7:1:100'])
    const res = await a.inject({ method: 'POST', url: `/api/tables/${mail.id}/read`, headers: ok })
    expect(res.json()).toEqual({ read: ['Gmail', 'Gmail'] })
    expect([cursor(work.id), cursor(home2.id)]).toEqual(['v2:7:2:200', 'v2:7:2:200'])
    expect(world.records.list(mail.id).map((r) => r.values.subject)).toContain('Hello')
    await a.close()
  })

  it('greys one waiting on a sign-in with its reason, and reads the others', async () => {
    const work = await connected('work@example.com')
    const other = await connected('home@example.com')
    world.connections.setState(other.id, 'needs_sign_in', null, 'Gmail needs you.', {
      actor: { kind: 'connector', id: 'gmail' },
    })
    const mail = world.shape.table('Mail') as { id: string }
    const a = app()
    const by = (
      (await a.inject({ url: `/api/tables/${mail.id}`, headers: ok })).json() as TableView
    ).readBy
    expect(by.find((r) => r.connection === other.id)?.reason).toBe(
      'Gmail needs you to sign in again, in Settings › Connections.',
    )
    const res = await a.inject({ method: 'POST', url: `/api/tables/${mail.id}/read`, headers: ok })
    expect(res.json()).toEqual({ read: ['Gmail'] })
    expect([cursor(work.id), cursor(other.id)]).toEqual(['v2:7:2:200', 'v2:7:1:100'])
    expect(world.connections.get(other.id)?.state).toBe('needs_sign_in')
    await a.close()
  })

  it('says so on a table nothing reads into', async () => {
    const m = world.shape.makeModule('Garden', { actor: { kind: 'alpha' } })
    const beds = world.shape.makeTable(m.id, 'Beds', [{ name: 'Name', kind: 'text' }], {
      actor: { kind: 'alpha' },
    })
    const a = app()
    const view = (
      await a.inject({ url: `/api/tables/${beds.id}`, headers: ok })
    ).json() as TableView
    expect(view.readBy).toEqual([])
    const res = await a.inject({ method: 'POST', url: `/api/tables/${beds.id}/read`, headers: ok })
    expect(res.json().problem).toBe('Nothing reads into Beds: it is kept by hand.')
    await a.close()
  })
})

describe('Something connected', () => {
  it('says since when, what was read and what the person’s own agents did there, newest first', async () => {
    const owner = world.owner('Kenil')
    const k = await svc.connect('gmail', 'work@example.com', 'pass', owner.id, true)
    await svc.sync(k.id)
    const used = (words: string, tool: string, user: string, input = {}) =>
      world.line({ actor: { kind: 'alpha' }, kind: 'call', words, data: { tool, input }, user })
    used('Searched Gmail for “Harbor”', 'mcp__gmail__search', owner.id)
    used('Searched Gmail for “Harbor”', 'mcp__gmail__search', owner.id)
    used('Searched Gmail for “pay”', 'mcp__gmail__search', 'u_someone')
    const open = (url: string) => used(`Opened ${new URL(url).host}`, 'browse', owner.id, { url })
    open('https://app.example.com/inbox')
    open('https://www.example.org/')
    const a = app()
    const about = async (query: string) =>
      (
        await a.inject({ url: `/api/connections/about?${query}`, headers: ok })
      ).json() as ConnectionAboutView
    const seen = await about(`ids=${k.id}`)
    expect(seen.since).toBe(world.connections.get(k.id)?.createdAt)
    // said once though done twice; another person's is not shown
    expect(seen.did.map((d) => [d.words, d.by])).toEqual([
      ['Searched Gmail for “Harbor”', 'Chief of staff'],
      ['1 new in Mail', null],
    ])
    // a website: what was opened on it, by any of its names, and nothing of another site
    expect((await about('site=example.com')).did.map((d) => d.words)).toEqual([
      'Opened app.example.com',
    ])
    await a.close()
  })

  it('says what the person let go without asking there, theirs alone, and what was typed there', async () => {
    const owner = world.owner('Kenil')
    const asOwner = { actor: { kind: 'person' as const, id: owner.id }, user: owner.id }
    const always = (site: string, user: string) => {
      const covered = {
        action: 'act_on_site',
        automation: null,
        module: null,
        place: { agent: 'chief', site, user },
      }
      for (let i = 0; i < 3; i++)
        world.rules.decided(covered, { yes: true, changed: false }, asOwner)
      const words = `Chief of staff may act on ${site} as you without asking`
      return world.rules.grant(covered, words, asOwner)
    }
    const mine = always('www.example.com', owner.id)
    always('www.example.com', 'u_someone')
    always('www.example.org', owner.id)
    // a step that typed there, done on the Always; and one that did not work
    const step = (call: string, good: boolean) => {
      const at = { user: owner.id }
      const tool = { tool: 'browse', input: { action: 'type', text: 'Hello' }, call }
      world.line({
        actor: { kind: 'alpha' },
        kind: 'call',
        words: 'Typed “Hello”',
        data: tool,
        ...at,
      })
      const did = { site: 'www.example.com', words: 'Typed “Hello” into textbox “Note”' }
      const data = { call, ok: good, did }
      world.line({ actor: { kind: 'alpha' }, kind: 'called', words: 'Done.', data, ...at })
    }
    step('c1', true)
    step('c2', false)
    const a = app()
    const about = async (query: string) =>
      (
        await a.inject({ url: `/api/connections/about?${query}`, headers: ok })
      ).json() as ConnectionAboutView
    const site = await about('site=example.com')
    expect(site.boundaries.map((r) => [r.id, r.side, r.where])).toEqual([
      [mine.id, 'may', "Kenil's own"],
    ])
    expect(site.letsGo).toBe(true)
    // in the words it was given in, its names bold
    expect(site.boundaries[0]?.parts).toEqual([
      { text: 'Chief of staff', bold: true },
      { text: ' may act on ', bold: false },
      { text: 'www.example.com', bold: true },
      { text: ' as you without asking', bold: false },
    ])
    // and in a list, what it lets go alone, with whose agent does it
    expect(site.boundaries[0]?.act.map((x) => x.text).join('')).toBe('Type and post on example.com')
    expect(site.boundaries[0]?.on).toMatchObject({ agent: 'Chief of staff', person: null })
    expect(site.did.map((d) => d.words)).toEqual(['Typed “Hello” into textbox “Note”'])
    // switched off there, it is said as off
    await a.inject({ method: 'POST', url: `/api/rules/${mine.id}/off`, headers: ok })
    const off = await about('site=example.com')
    expect([!!off.boundaries[0]?.offAt, off.letsGo]).toEqual([true, false])
    // mail: a module's drafts let go are about what sends mail, never about a site
    const k = await svc.connect('gmail', 'work@example.com', 'pass', owner.id, true)
    await svc.sync(k.id)
    const send = {
      action: 'send_email',
      automation: 'Reminders',
      module: null,
      place: { kind: 'x' },
    }
    for (let i = 0; i < 3; i++) world.rules.decided(send, { yes: true, changed: false }, asOwner)
    const sends = world.rules.grant(send, 'Always send reminders', asOwner)
    expect((await about(`ids=${k.id}`)).boundaries.map((r) => r.id)).toEqual([sends.id])
    expect((await about('site=example.org')).boundaries).toHaveLength(1)
    await a.close()
  })

  it('is listed under Kept in sync while it is copied, its table in the sidebar or out of it', async () => {
    const owner = world.owner('Kenil')
    const k = await svc.connect('gmail', 'work@example.com', 'pass', owner.id, true)
    await svc.sync(k.id)
    const a = app()
    const list = async () =>
      (await a.inject({ url: '/api/syncs', headers: ok })).json() as SyncView[]
    const [mail] = await list()
    expect(mail).toMatchObject({ name: 'Mail', app: 'Gmail', on: true, table: { rows: 1 } })
    const was = mail?.table?.sidebar
    const url = `/api/tables/${mail?.table?.id}/sidebar`
    await a.inject({ method: 'POST', url, headers: ok, payload: { shown: !was } })
    expect((await list())[0]?.table?.sidebar).toBe(!was)
    await a.close()
  })
})
