// The front door of a hosted Alpha (docs/rules.md, A9; Kenil, 14 Dec: one Alpha for his friends, each with
// their own data apart): one address and one sign-in page, and behind it a space for each person, an
// Alpha of its own. The door opens nothing by itself. It finds whose a request is (the email they sign in
// with, the name in front of their one-time link or pairing code, the space their browser last signed
// in to, a paired computer's id) and carries it there with that space's own session and no other;
// the space proves who it is, as every Alpha does. So a guess at the door only ever reaches a space that
// turns it away.
import { randomBytes, scrypt } from 'node:crypto'
import { createReadStream, existsSync, statSync } from 'node:fs'
import {
  createServer,
  type IncomingHttpHeaders,
  type IncomingMessage,
  request,
  type Server,
  type ServerResponse,
} from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import type { Duplex } from 'node:stream'
import { WebSocket, WebSocketServer } from 'ws'
import type { SpacesView } from '../api/space-types.ts'
import type { Answered, Ask } from './asks.ts'
import { DOOR_CHALLENGE, DOOR_KEY, spaceIn } from './names.ts'
import type { Computers, Seen, Space, Spaces } from './spaces.ts'

export interface DoorOptions {
  spaces: Spaces
  computers: Computers
  windowDir: string | null // the built window, for someone not signed in yet
  build: string | null // its build, as a core says it
  version: string
  secure?: boolean // reached over https: its cookie says so
  seen?: Seen // the last day each was in
  ask?: (ask: Ask) => Promise<Answered> // the machine, asked to make a space (asks.ts)
}

const VISITS = 'alpha_visit' // the space whoever runs this Alpha has opened, over their own
const COOKIE = 'alpha_space' // which space this browser signed in to: a way to it, never a way in
const DAYS = 30
const SMALL = 64 * 1024 // a sign-in's body
const WRONG = 'That email and password do not match.' // a core's own words (world/accounts.ts)
const AWAY = 'Your Alpha is not answering right now. Try again in a moment.'
// what only the machine's own commands and the door may say to a core
const OURS = new Set(['x-alpha-cli', 'x-alpha-token', DOOR_KEY, DOOR_CHALLENGE])
// what belongs to one hop of the way, never carried on
const HOP = new Set(['connection', 'keep-alive', 'proxy-connection', 'te', 'trailer', 'upgrade'])
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
}

const cookies = (header: string | undefined) =>
  (header ?? '').split(';').flatMap((part) => {
    const [k = '', ...v] = part.trim().split('=')
    return k ? [[k, v.join('=')] as const] : []
  })
const sessionOf = (s: Space) => `alpha_session_${s.port}`

// The headers as that space is to see them: its own session among the cookies and no other's, and
// nothing a stranger could pass off as the door's or the machine's word.
function headersFor(s: Space, given: IncomingHttpHeaders): IncomingHttpHeaders {
  const out: IncomingHttpHeaders = {}
  for (const [k, v] of Object.entries(given))
    if (!OURS.has(k) && !HOP.has(k) && k !== 'cookie') out[k] = v
  const own = cookies(given.cookie).find(([k]) => k === sessionOf(s))
  if (own) out.cookie = `${own[0]}=${own[1]}`
  return out
}

const say = (res: ServerResponse, code: number, body: unknown) => {
  if (res.headersSent) return res.destroy()
  res.writeHead(code, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body))
}

const pathOf = (url: string | undefined): { path: string; query: URLSearchParams } => {
  const [raw = '/', q = ''] = (url ?? '/').split('?')
  let path = raw
  try {
    path = decodeURIComponent(raw)
  } catch {}
  return { path: path.replace(/\/{2,}/g, '/'), query: new URLSearchParams(q) }
}

function read(req: IncomingMessage): Promise<Buffer> {
  return new Promise((ok, fail) => {
    const parts: Buffer[] = []
    let size = 0
    req.on('data', (c: Buffer) => {
      size += c.length
      if (size > SMALL) return fail(new Error('too much'))
      parts.push(c)
    })
    req.on('end', () => ok(Buffer.concat(parts)))
    req.on('error', fail)
  })
}
const asked = (body: Buffer): Record<string, unknown> => {
  try {
    const v = JSON.parse(body.toString('utf8')) as unknown
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}
// as long as a core takes over a wrong password, so an email nobody has is not told by the time
const nobody = () =>
  new Promise<void>((ok) =>
    scrypt('nobody', randomBytes(16), 64, { N: 32768, r: 8, p: 1, maxmem: 128 * 1024 * 1024 }, () =>
      ok(),
    ),
  )

export function buildDoor(options: DoorOptions): Server {
  const { spaces, computers } = options
  const kept = (key: string, name: string, days: number) =>
    `${key}=${name}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${days * 86_400}${options.secure ? '; Secure' : ''}`
  // signing in, or out, ends a visit in this browser too
  const cookie = (name: string, days: number) => [kept(COOKIE, name, days), kept(VISITS, '', 0)]
  const inCookie = (req: IncomingMessage, key: string): Space | null =>
    spaces.named(cookies(req.headers.cookie).find(([k]) => k === key)?.[1])
  // the space this browser signed in to, and the one its person has opened where they run this Alpha:
  // each only a way there, as ever, for that space to look at the session it is handed
  const ownOf = (req: IncomingMessage) => inCookie(req, COOKIE)
  const visited = (req: IncomingMessage) => {
    const own = ownOf(req)
    const at = own?.host ? inCookie(req, VISITS) : null
    return at && at.name !== own?.name ? at : null
  }
  const signedInTo = (req: IncomingMessage): Space | null => visited(req) ?? ownOf(req)

  // Carried to its space and back. `seen` reads a small answer on its way; `adds` is the door's own
  // cookie, put beside the space's.
  const carry = (
    req: IncomingMessage,
    res: ServerResponse,
    s: Space,
    body: Buffer | null = null,
    with_: {
      adds?: string[]
      seen?: (code: number, body: Buffer) => unknown
      path?: string
    } = {},
  ) => {
    const up = request(
      {
        host: '127.0.0.1',
        port: s.port,
        method: req.method ?? 'GET',
        path: with_.path ?? req.url ?? '/',
        headers: {
          ...headersFor(s, req.headers),
          ...(body ? { 'content-length': String(body.length) } : {}),
        },
      },
      (back) => {
        const ok = (back.statusCode ?? 500) < 300
        const headers = { ...back.headers }
        for (const h of HOP) delete headers[h]
        if (with_.adds && ok)
          headers['set-cookie'] = [...[headers['set-cookie'] ?? []].flat(), ...with_.adds]
        res.writeHead(back.statusCode ?? 502, headers)
        if (with_.seen) {
          const parts: Buffer[] = []
          back.on('data', (c: Buffer) => parts.push(c))
          back.on('end', () => with_.seen?.(back.statusCode ?? 500, Buffer.concat(parts)))
        }
        back.pipe(res)
      },
    )
    up.on('error', () => say(res, 502, { problem: AWAY }))
    res.on('close', () => up.destroy())
    if (body) up.end(body)
    else req.pipe(up)
  }

  // The window's own files, for someone who is nobody yet: the sign-in page draws itself from them.
  const file = (path: string, res: ServerResponse) => {
    const dir = options.windowDir
    const at = dir ? normalize(join(dir, path === '/' ? 'index.html' : path)) : ''
    if (!dir || !at.startsWith(normalize(dir) + sep) || !existsSync(at) || !statSync(at).isFile())
      return say(res, 404, { problem: 'There is nothing here.' })
    res.writeHead(200, { 'content-type': TYPES[extname(at)] ?? 'application/octet-stream' })
    createReadStream(at).pipe(res)
  }

  // Whether the session a request brings opens that space, asked of the space itself.
  const opens = (req: IncomingMessage, s: Space) => told(req, s, 'GET', '/api/me')
  // A request of the door's own to a space, under the session the browser holds for it.
  const told = (req: IncomingMessage, s: Space, method: string, path: string) =>
    new Promise<boolean>((ok) => {
      // a request of the door's own, with that session and nothing else of the one it came with
      const { cookie: own } = headersFor(s, req.headers)
      const up = request(
        {
          host: '127.0.0.1',
          port: s.port,
          method,
          path,
          headers: own ? { cookie: own } : {},
        },
        (back) => {
          back.resume()
          ok(back.statusCode === 200)
        },
      )
      up.on('error', () => ok(false))
      up.end()
    })

  // The people of this Alpha, for whoever runs it and no one else: who there is and the day each was last
  // in, someone added, a new link for one. The door knows nothing of what is in a space, so none is said; whoever
  // runs it opens one to see that, which the machine lets them do and the space writes down (rules A10).
  const people = async (req: IncomingMessage, res: ServerResponse, s: Space, path: string) => {
    const body = req.method === 'GET' ? {} : asked(await read(req))
    if (!s.host || !(await opens(req, s)))
      return say(res, 404, { problem: 'There is nothing here.' })
    if (req.method === 'GET')
      return say(res, 200, {
        people: spaces.all().map((x) => ({
          name: x.name,
          person: x.person,
          email: x.email,
          you: x.name === s.name,
          addedAt: x.madeAt,
          lastIn: options.seen?.last(x.name) ?? null,
        })),
      } satisfies SpacesView)
    // a page elsewhere never adds anyone, whatever the browser sends along
    const from = req.headers.origin
    if (from && from.replace(/^https?:\/\//, '') !== req.headers.host)
      return say(res, 403, { problem: 'This page is not Alpha’s.' })
    if (!options.ask) return say(res, 409, { problem: 'Nobody can be added from here.' })
    const open = /^\/api\/spaces\/([a-z0-9]+)\/open$/.exec(path)?.[1]
    if (open) {
      const to = spaces.named(open)
      if (!to || to.name === s.name) return say(res, 409, { problem: 'That person is not here.' })
      const session = cookies(req.headers.cookie).find(([k]) => k === sessionOf(s))?.[1] ?? ''
      const way = await options.ask({ do: 'visit', name: to.name, by: s.name, session })
      if (!way.code) return say(res, 409, { problem: way.problem ?? 'It did not open.' })
      // the way in is spent here, so it is never in a page or an address
      return carry(req, res, to, Buffer.from(JSON.stringify({ code: way.code })), {
        path: '/api/session/visit',
        adds: [kept(VISITS, to.name, 1)],
      })
    }
    const link = /^\/api\/spaces\/([a-z0-9]+)\/link$/.exec(path)?.[1]
    let ask: Ask
    if (link) {
      if (!spaces.named(link)) return say(res, 409, { problem: 'That person is not here.' })
      ask = { do: 'link', name: link }
    } else {
      const person = String(body.person ?? '')
        .replace(/\s+/g, ' ')
        .trim()
      const email = String(body.email ?? '')
        .trim()
        .toLowerCase()
      if (!/^\p{L}[\p{L}\p{M} .'’-]{0,59}$/u.test(person))
        return say(res, 409, { problem: 'Say the person’s name.' })
      if (!/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email))
        return say(res, 409, { problem: 'That is not an email address.' })
      if (spaces.ofEmail(email))
        return say(res, 409, { problem: `${email} has a space here already.` })
      ask = { do: 'add', person, email }
    }
    const done = await options.ask(ask)
    return done.problem
      ? say(res, 409, { problem: done.problem })
      : say(res, 200, { link: done.link ?? null })
  }

  const answer = async (req: IncomingMessage, res: ServerResponse) => {
    const { path, query } = pathOf(req.url)
    const post = req.method === 'POST'
    // signing in: whose, by their email; the space itself looks at the password
    if (post && path === '/api/session') {
      const body = await read(req)
      const s = spaces.ofEmail(String(asked(body).email ?? ''))
      if (s) return carry(req, res, s, body, { adds: cookie(s.name, DAYS) })
      await nobody()
      return say(res, 409, { problem: WRONG })
    }
    // a one-time link, by the name in front of its token
    if (path === '/api/session/link') {
      const body = post ? await read(req) : null
      const s = spaces.named(spaceIn(String((body ? asked(body).token : query.get('token')) ?? '')))
      if (s) return carry(req, res, s, body, post ? { adds: cookie(s.name, DAYS) } : {})
      return post
        ? say(res, 409, { problem: 'That link was used already, or is too old.' })
        : say(res, 200, { link: null, welcome: null })
    }
    // a computer pairing, by the name in front of its code; whose it is is kept for its way back
    if (post && path === '/api/bridge/pair') {
      const body = await read(req)
      const s = spaces.named(spaceIn(String(asked(body).code ?? '')))
      if (!s)
        return say(res, 409, { problem: 'That pairing link was used already, or is not one.' })
      return carry(req, res, s, body, {
        seen: (code, got) => {
          const pc = asked(got).computer
          if (code === 200 && typeof pc === 'string') computers.paired(pc, s.name)
        },
      })
    }
    // the Bridge's own signed files are the same in every space
    if (path.startsWith('/api/bridge/update/') || path.startsWith('/api/bridge/app/')) {
      const s = spaces.all()[0]
      return s ? carry(req, res, s) : say(res, 404, { problem: 'There is no Bridge here.' })
    }
    const s = signedInTo(req)
    const at = visited(req)
    // out of someone's space and back to one's own, whether or not that space answers
    if (at && post && (path === '/api/spaces/leave' || path === '/api/session/out')) {
      await told(req, at, 'POST', '/api/session/out')
      res.setHeader('set-cookie', kept(VISITS, '', 0))
      return say(res, 200, { ok: true })
    }
    // a visit that has ended by itself: their own space again
    if (at && path === '/api/session' && !(await opens(req, at)))
      return carry(req, res, ownOf(req) as Space, null, { adds: [kept(VISITS, '', 0)] })
    if (post && path === '/api/session/out') {
      if (s) return carry(req, res, s, null, { adds: cookie('', 0) })
      return say(res, 200, { ok: true })
    }
    if (s && (path === '/api/spaces' || path.startsWith('/api/spaces/')))
      return people(req, res, s, path)
    // what every window asks as it opens: answered by its space, so the person was in today
    if (s && !at && path === '/api/me')
      return carry(req, res, s, null, {
        seen: (code) => code === 200 && options.seen?.now(s.name),
      })
    if (s) return carry(req, res, s)
    if (path === '/api/session')
      return say(res, 200, { signIn: true, signedIn: false, microsoft: false })
    if (path === '/api/health')
      return say(res, 200, { ok: true, version: options.version, build: options.build })
    if (path.startsWith('/api') || path.startsWith('/ws'))
      return say(res, 401, { problem: 'Sign in to Alpha.' })
    return file(path, res)
  }

  const server = createServer((req, res) => {
    answer(req, res).catch(() => say(res, 400, { problem: 'That request is not right.' }))
  })

  // A window's sockets go to the space it is signed in to, as they came; a computer's is spoken to
  // here first (below).
  const sockets = new WebSocketServer({ noServer: true })
  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    socket.on('error', () => socket.destroy())
    const { path } = pathOf(req.url)
    if (path === '/ws/bridge')
      return sockets.handleUpgrade(req, socket, head, (ws) => computer(ws, spaces, computers))
    const s = path.startsWith('/ws') ? signedInTo(req) : null
    const no = (line: string) => socket.end(`HTTP/1.1 ${line}\r\nConnection: close\r\n\r\n`)
    if (!s) return no('401 Unauthorized')
    const up = request({
      host: '127.0.0.1',
      port: s.port,
      path: req.url ?? '/',
      headers: { ...headersFor(s, req.headers), connection: 'Upgrade', upgrade: 'websocket' },
    })
    up.on('upgrade', (back, upstream, first) => {
      const lines = back.rawHeaders.flatMap((h, i, all) => (i % 2 ? [] : [`${h}: ${all[i + 1]}`]))
      socket.write(`HTTP/1.1 101 Switching Protocols\r\n${lines.join('\r\n')}\r\n\r\n`)
      if (first.length) socket.write(first)
      if (head.length) upstream.write(head)
      upstream.on('error', () => socket.destroy())
      upstream.on('close', () => socket.destroy())
      socket.on('close', () => upstream.destroy())
      upstream.pipe(socket).pipe(upstream)
    })
    // turned away: said on, and its way to the space closed, or a refusal would hold one open
    up.on('response', (back) => {
      no(`${back.statusCode} ${back.statusMessage}`)
      up.destroy()
    })
    socket.on('close', () => up.destroy())
    up.on('error', () => no('502 Bad Gateway'))
    up.end()
  })
  return server
}

// A paired computer's one connection. Its Bridge says who it is only once it is asked, so the door asks,
// with a challenge of its own, and hands that challenge on to the computer's space, which checks the
// signature against the key it keeps: the door learns where to go and proves nothing.
function computer(ws: WebSocket, spaces: Spaces, computers: Computers): void {
  const challenge = randomBytes(32).toString('base64url')
  ws.send(JSON.stringify({ t: 'challenge', challenge }))
  // a ping now and then keeps the way open through proxies that close a quiet connection
  const ping = setInterval(() => ws.ping(), 25_000)
  let up: WebSocket | null = null
  const waiting: string[] = []
  const close = (code: number, why: string) => {
    // only what a close may say (RFC 6455): anything else is the way breaking
    if (ws.readyState === WebSocket.OPEN) ws.close(code >= 4000 || code === 1000 ? code : 1012, why)
  }
  ws.on('message', (data) => {
    const text = String(data)
    if (up) {
      if (up.readyState === WebSocket.OPEN) up.send(text)
      else waiting.push(text)
      return
    }
    let hello: { t?: string; computer?: string } = {}
    try {
      hello = JSON.parse(text) as typeof hello
    } catch {}
    if (hello.t !== 'hello') return close(4401, 'Say hello first.')
    const s = spaces.named(computers.space(String(hello.computer ?? '')))
    if (!s) return close(4403, 'This computer is not paired with this Alpha.')
    waiting.push(text)
    const to = new WebSocket(`ws://127.0.0.1:${s.port}/ws/bridge`, {
      headers: { [DOOR_KEY]: s.key, [DOOR_CHALLENGE]: challenge },
    })
    up = to
    to.on('open', () => {
      for (const w of waiting.splice(0)) to.send(w)
    })
    to.on('message', (m) => ws.readyState === WebSocket.OPEN && ws.send(String(m)))
    to.on('close', (code, why) => close(code, String(why)))
    to.on('error', () => close(1012, 'Alpha is starting again.'))
  })
  ws.on('close', () => {
    clearInterval(ping)
    up?.close()
  })
  ws.on('error', () => ws.terminate())
}
