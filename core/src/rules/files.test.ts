// A file made from a conversation (docs/rules.md, F1): its person's alone. Made here for a member
// from a made-up business connection, then tried through every door a file opens by: the window's
// routes as the member and as the owner (the file, its view, its pictures, Files' list, its
// making), a sheet's import, an agent's file tool's lookup, a row, Delete, and Logs' line.
import { type Connector, defineTool, MemorySecrets } from '@alpha/connector-sdk'
import { buildServer } from '../api/server.ts'
import { ConnectorService } from '../connectors/service.ts'
import { Maker } from '../made/maker.ts'
import { rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

const BASE = { host: '127.0.0.1:4700' }
const PASSWORD = 'correct horse battery'

// A made-up business system: its items, each with words a Logs line must never carry.
const BOOKS = {
  manifest: {
    name: 'books',
    title: 'Books',
    auth: 'path',
    account: { label: 'Company' },
    pace: { perMinute: 600 },
    business: true,
  },
  guide: 'A made-up business system.',
  module: 'Books',
  tables: [],
  tools: {
    list: defineTool({
      description: 'Its items',
      input: {},
      effect: 'read',
      words: () => 'Read the items',
      run: async () => ({
        items: [
          { Id: '1', Name: 'Rye flour', Price: 4 },
          { Id: '2', Name: 'Sea salt', Price: 2 },
          { Id: '3', Name: 'Caster sugar', Price: 3 },
        ],
      }),
    }),
  },
} as unknown as Connector

// The rule world's core asking people to sign in, its owner and Priya signed in, and a file made
// for Priya from the books.
async function made(w: RuleWorld) {
  const app = buildServer({
    engine: w.engine,
    user: w.user,
    token: 'rule-token',
    ports: [4700],
    signIn: { days: 30 },
  })
  await app.ready()
  const inAs = async (token: string, email?: string) => {
    const out = await app.inject({
      method: 'POST',
      url: '/api/session/link',
      headers: BASE,
      payload: { token, password: PASSWORD, ...(email ? { email } : {}) },
    })
    return { ...BASE, cookie: String(out.headers['set-cookie']).split(';')[0] as string }
  }
  const owner = await inAs(w.world.accounts.ownerLink(w.user) as string, 'kenil@example.com')
  const priya = w.world.accounts.add('Priya', 'priya@example.com', {
    actor: { kind: 'person', id: w.user.id },
    user: w.user.id,
  })
  const member = await inAs(priya.link)
  const service = new ConnectorService(w.world, { secrets: new MemorySecrets(), known: [BOOKS] })
  const conn = w.world.connections.add('books', 'Harbor Plumbing', null, 'Books', {
    actor: { kind: 'system' },
  })
  const { done } = new Maker(w.world, service).start({
    madeFor: priya.id,
    agent: null,
    turn: null,
    name: 'Books',
    spec: {
      files: [
        {
          name: 'Books',
          as: 'xlsx',
          sheets: [{ name: 'Items', connection: conn.id, read: 'list' }],
        },
      ],
      zip: null,
      asked: 'every item as Excel',
    },
  })
  const out = await done
  const hash = out.made.fileHash as string
  const get = async (url: string, headers: Record<string, string>) =>
    (await app.inject({ url, headers })).statusCode
  const listed = async (headers: Record<string, string>) =>
    (await app.inject({ url: '/api/files', headers })).body.includes(hash)
  return { app, owner, member, priya: priya.id, hash, id: out.made.id, get, listed }
}

rule('F1', 'a file made from a conversation is its person’s alone', {
  cases: {
    'it opens for its person, in Files and beside the conversation': async (w) => {
      const m = await made(w)
      return (
        (await m.get(`/api/files/${m.hash}`, m.member)) === 200 &&
        (await m.get(`/api/files/${m.hash}/view`, m.member)) === 200 &&
        (await m.get(`/api/made/${m.id}`, m.member)) === 200 &&
        (await m.listed(m.member))
      )
    },
    'nobody else opens it, lists it or sees its making, the owner included': async (w) => {
      const m = await made(w)
      const doors = await Promise.all(
        [
          `/api/files/${m.hash}`,
          `/api/files/${m.hash}/view`,
          `/api/files/${m.hash}/page/1`,
          `/api/pictures/${m.hash}`,
          `/api/made/${m.id}`,
        ].map((u) => m.get(u, m.owner)),
      )
      return doors.every((s) => s >= 400) && !(await m.listed(m.owner))
    },
    'nobody else imports it or finds it by its name for an agent': async (w) => {
      const m = await made(w)
      const t = w.table('Suppliers')
      const tried = await m.app.inject({
        method: 'POST',
        url: `/api/tables/${t.id}/import`,
        headers: m.owner,
        payload: { file: 'Books.xlsx', columns: {} },
      })
      return (
        tried.statusCode >= 400 &&
        !w.world.files.findFile('Books.xlsx', w.user.id) &&
        !w.world.files.findFile(m.hash, w.user.id) &&
        w.world.files.findFile('Books.xlsx', m.priya)?.hash === m.hash
      )
    },
    'it is never put on a row': async (w) => {
      const m = await made(w)
      const row = w.world.records.list(w.table('Suppliers').id)[0]
      try {
        w.world.placeFile(m.hash, row?.id ?? '', null, { actor: { kind: 'alpha' }, user: m.priya })
        return false
      } catch {
        return !w.world.rowFiles(row?.id ?? '').some((f) => f.file.hash === m.hash)
      }
    },
    'only its person deletes it': async (w) => {
      const m = await made(w)
      const del = (headers: Record<string, string>) =>
        m.app.inject({ method: 'DELETE', url: `/api/files/${m.hash}`, headers })
      const theirs = (await del(m.owner)).statusCode >= 400 && !!w.world.files.file(m.hash)
      return theirs && (await del(m.member)).statusCode === 200 && !w.world.files.file(m.hash)
    },
    'its Logs line says who exported what and how many rows, never what is in it': async (w) => {
      const m = await made(w)
      const line = w.world.lines({ kinds: ['exported'] }).at(-1)
      return (
        !!line &&
        /for Priya: 3 rows/.test(line.words) &&
        /Books \(Harbor Plumbing\)/.test(line.words) &&
        !/Rye|salt|sugar/i.test(JSON.stringify(line)) &&
        line.data.file === m.hash
      )
    },
  },
})
