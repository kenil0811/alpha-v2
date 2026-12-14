// A hosted Alpha for several people who share nothing (docs/rules.md, A9): its front door, over two spaces
// that are each a whole core with a world of its own, all listening on this machine. Each person is
// tried against the other's space through every way the door has in.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Bridge, pair } from '@alpha/bridge'
import type { Config } from '@alpha/bridge/config'
import { inMemory } from '@alpha/bridge/keys'
import { WebSocket } from 'ws'
import { buildServer } from '../api/server.ts'
import type { SpacesView } from '../api/space-types.ts'
import { bridges } from '../bridge/hub.ts'
import type { Ask } from '../door/asks.ts'
import { buildDoor } from '../door/door.ts'
import { ownPart, saidFor, spaceIn } from '../door/names.ts'
import { Computers, Seen, type Space, Spaces } from '../door/spaces.ts'
import { decide } from '../gates/gates.ts'
import { all, run } from '../world/db.ts'
import { rule } from './rule.ts'
import { RuleWorld } from './world.ts'

const freePort = () =>
  new Promise<number>((ok) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const a = s.address()
      s.close(() => ok(typeof a === 'object' && a ? a.port : 0))
    })
  })
const PASSWORD = 'correct horse battery'
const KEY = 'k'.repeat(43)

// Ann's space is the rule world's; Bob's is a second world beside it. Both behind one door, both signed in.
async function given(w: RuleWorld) {
  const home = mkdtempSync(join(tmpdir(), 'alpha-door-'))
  const other = await RuleWorld.open()
  const port = await freePort()
  const address = `http://127.0.0.1:${port}`
  const list: Space[] = []
  const asks: Ask[] = []
  const cores: { close(): Promise<unknown> }[] = []
  const make = async (name: string, rw: RuleWorld) => {
    const at = await freePort()
    const app = buildServer({
      engine: rw.engine,
      user: rw.user,
      token: `${name}-token`,
      ports: [at],
      signIn: { days: 30 },
      publicAddress: address,
      space: name,
      doorKey: `${name}${KEY}`,
    })
    await app.listen({ host: '127.0.0.1', port: at })
    cores.push(app)
    list.push({
      name,
      person: name,
      email: `${name}@example.com`,
      port: at,
      key: `${name}${KEY}`,
      madeAt: '2026-12-14T00:00:00Z',
      host: name === 'ann', // Ann runs this Alpha
    })
    return at
  }
  await make('ann', w)
  await make('bob', other)
  const file = join(home, 'spaces.json')
  writeFileSync(file, JSON.stringify(list))
  const computers = new Computers(join(home, 'computers.json'))
  const door = buildDoor({
    spaces: new Spaces(file),
    computers,
    windowDir: null,
    build: null,
    version: 'test',
    seen: new Seen(join(home, 'seen.json')),
    ask: async (a) => {
      asks.push(a)
      if (a.do !== 'visit') return { link: 'https://made.example/?link=cy.x' }
      // what the machine does (release/server/spaces.mjs): their own space says whose session it is
      const by = list.find((x) => x.name === a.by && x.host)
      const to = list.find((x) => x.name === a.name)
      const me = await fetch(`http://127.0.0.1:${by?.port}/api/me`, {
        headers: { cookie: `alpha_session_${by?.port}=${a.session}` },
      })
      if (!by || !to || me.status !== 200) return { problem: 'That is not yours to open.' }
      const got = await fetch(`http://127.0.0.1:${to.port}/api/visits`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-alpha-cli': '1',
          'x-alpha-token': `${to.name}-token`,
        },
        body: JSON.stringify({ space: by.name, name: 'Ann' }),
      })
      return (await got.json()) as { code: string }
    },
  })
  await new Promise<void>((ok) => door.listen(port, '127.0.0.1', ok))

  const ask = async (path: string, cookie: string | null, body?: unknown, more = {}) => {
    const r = await fetch(`${address}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        ...(cookie ? { cookie } : {}),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...more,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
    const jar = r.headers.getSetCookie().map((c) => c.split(';')[0] as string)
    const text = await r.text()
    let got: Record<string, unknown> = {}
    try {
      got = JSON.parse(text) as Record<string, unknown>
    } catch {}
    return { status: r.status, body: got, cookie: jar.join('; ') }
  }
  const signIn = async (name: string, rw: RuleWorld) => {
    const token = saidFor(name, rw.world.accounts.ownerLink(rw.user) as string)
    const r = await ask('/api/session/link', null, {
      token,
      password: PASSWORD,
      email: `${name}@example.com`,
    })
    if (r.status !== 200) throw new Error(`${name} could not sign in: ${JSON.stringify(r.body)}`)
    return r.cookie
  }
  const ann = await signIn('ann', w)
  const bob = await signIn('bob', other)
  const close = async () => {
    door.closeAllConnections()
    door.close()
    for (const c of cores) await c.close()
    await other.close()
    rmSync(home, { recursive: true, force: true })
  }
  return { w, other, address, ask, ann, bob, list, asks, computers, close }
}
type Given = Awaited<ReturnType<typeof given>>
const on = (f: (g: Given) => Promise<boolean>) => async (w: RuleWorld) => {
  const g = await given(w)
  try {
    return await f(g)
  } finally {
    await g.close()
  }
}
// what a browser holds after these, the later over the earlier and an empty one gone
const jar = (...cookies: string[]) => {
  const held = new Map<string, string>()
  for (const c of cookies.join('; ').split('; ')) {
    const [k = '', ...v] = c.split('=')
    if (v.join('=')) held.set(k, v.join('='))
    else held.delete(k)
  }
  return [...held].map(([k, v]) => `${k}=${v}`).join('; ')
}
// a cookie of one person with a piece of the other's put in
const part = (cookie: string, name: RegExp) =>
  cookie.split('; ').find((c) => name.test(c.split('=')[0] ?? '')) ?? ''
const opens = (url: string, cookie: string) =>
  new Promise<boolean>((ok) => {
    const ws = new WebSocket(url.replace('http', 'ws'), ['alpha'], { headers: { cookie } })
    ws.on('open', () => {
      ws.close()
      ok(true)
    })
    ws.on('error', () => ok(false))
  })

rule('A9', 'on a hosted Alpha each person has a space of their own, and no way into another', {
  cases: {
    'each signs in on one page and lands in their own, by email alone': on(async (g) => {
      const a = await g.ask('/api/session', null, { email: 'ANN@example.com', password: PASSWORD })
      const me = await g.ask('/api/me', a.cookie)
      const bobs = await g.ask('/api/me', g.bob)
      return (
        a.status === 200 &&
        me.status === 200 &&
        bobs.status === 200 &&
        (me.body.user as { id: string }).id === g.w.user.id &&
        (bobs.body.user as { id: string }).id === g.other.user.id &&
        g.w.user.id !== g.other.user.id
      )
    }),
    'one’s session opens nothing in the other’s space, however the browser names it': on(
      async (g) => {
        const tries = [
          // Ann's session, sent to Bob's space
          `${part(g.ann, /^alpha_session/)}; alpha_space=bob`,
          // her session's value under his session's name
          `${part(g.bob, /^alpha_session/).split('=')[0]}=${part(g.ann, /^alpha_session/).split('=')[1]}; alpha_space=bob`,
          'alpha_space=bob',
          'alpha_space=../bob',
        ]
        for (const cookie of tries) {
          if ((await g.ask('/api/me', cookie)).status !== 401) return false
          if ((await g.ask('/api/modules', cookie)).status !== 401) return false
          if (await opens(`${g.address}/ws`, cookie)) return false
        }
        return opens(`${g.address}/ws`, g.ann)
      },
    ),
    'what one writes is never in the other’s': on(async (g) => {
      const t = g.w.table('Suppliers')
      await g.ask(`/api/tables/${t.id}/rows`, g.ann, { values: { Name: 'Only Ann’s' } })
      const mine = await g.ask(`/api/tables/${t.id}`, g.ann)
      const theirs = await g.ask(`/api/tables/${t.id}`, g.bob)
      return (
        JSON.stringify(mine.body).includes('Only Ann’s') &&
        !JSON.stringify(theirs.body).includes('Only Ann’s') &&
        g.other.world.records
          .list(g.other.table('Suppliers').id)
          .every((r) => r.values.name !== 'Only Ann’s')
      )
    }),
    'the machine’s own words are not taken from outside': on(async (g) => {
      const said = {
        'x-alpha-cli': '1',
        'x-alpha-token': 'bob-token',
        'x-alpha-door': `bob${KEY}`,
      }
      const r = await g.ask('/api/me', 'alpha_space=bob', undefined, said)
      return r.status === 401
    }),
    'an email nobody has, and a wrong password, are told the same': on(async (g) => {
      const none = await g.ask('/api/session', null, { email: 'zoe@example.com', password: 'x' })
      const wrong = await g.ask('/api/session', null, { email: 'bob@example.com', password: 'x' })
      return (
        none.status === wrong.status && none.body.problem === wrong.body.problem && !none.cookie
      )
    }),
    'a link or a code that names one space proves nothing in another': on(async (g) => {
      const link = g.w.world.accounts.add('Cy', 'cy@example.com', {
        actor: { kind: 'person', id: g.w.user.id },
        user: g.w.user.id,
      }).link
      const asBobs = await g.ask('/api/session/link', null, {
        token: saidFor('bob', link),
        password: PASSWORD,
      })
      const bare = await g.ask('/api/session/link', null, { token: link, password: PASSWORD })
      const right = await g.ask(
        `/api/session/link?token=${encodeURIComponent(saidFor('ann', link))}`,
        null,
      )
      return (
        asBobs.status === 409 &&
        bare.status === 409 &&
        (right.body.link as { name: string } | null)?.name === 'Cy' &&
        spaceIn('../x.y') === null &&
        ownPart('ann', 'bob.t') === 'bob.t'
      )
    }),
    'a computer pairs through the door, and its Bridge finds its own person’s space': on(
      async (g) => {
        bridges.use(g.w.world, {
          notify: () => undefined,
          lend: async () => null,
          unlend: () => undefined,
          signedOut: () => undefined,
          back: () => undefined,
          sitesOn: () => [],
          offers: () => [],
        })
        const made = await g.ask('/api/computers/link', g.ann, {})
        const link = String(made.body.link)
        const keys = inMemory()
        // the Bridge takes an address of this machine over plain http, as a PC's own Alpha has
        const config: Config = await pair(link, keys, 'Ann’s Mac')
        if (g.computers.space(config.computer) !== 'ann') return false
        const bridge = new Bridge({
          config: () => config,
          keys,
          start: () => {
            throw new Error('Nothing runs here.')
          },
        })
        bridge.run()
        const until = Date.now() + 10_000
        while (!bridges.online(config.computer) && Date.now() < until)
          await new Promise((r) => setTimeout(r, 50))
        const there = bridges.online(config.computer)
        bridge.stop()
        // its space has heard that it went, before the world it is written in closes
        while (bridges.online(config.computer) && Date.now() < until)
          await new Promise((r) => setTimeout(r, 50))
        // a computer the door does not know is turned away, and reaches no space
        const stranger = await new Promise<number>((ok) => {
          const ws = new WebSocket(`${g.address.replace('http', 'ws')}/ws/bridge`)
          ws.on('message', () =>
            ws.send(
              JSON.stringify({ t: 'hello', computer: 'pc_none', signature: 'x', version: '1' }),
            ),
          )
          ws.on('close', (code) => ok(code))
        })
        return there && stranger === 4403
      },
    ),
    'only whoever runs it sees who there is and adds someone, and nobody adds one to a space': on(
      async (g) => {
        const cy = { person: 'Cy Doe', email: 'Cy@example.com' }
        await g.ask('/api/me', g.ann)
        const list = await g.ask('/api/spaces', g.ann)
        const bobs = await g.ask('/api/spaces', g.bob)
        const bobAdds = await g.ask('/api/spaces', g.bob, cy)
        const forged = await g.ask('/api/spaces', 'alpha_space=ann', cy)
        const elsewhere = await g.ask('/api/spaces', g.ann, cy, { origin: 'https://evil.example' })
        const before = g.asks.length
        const added = await g.ask('/api/spaces', g.ann, cy)
        const twice = await g.ask('/api/spaces', g.ann, { person: 'Bob', email: 'bob@example.com' })
        const odd = await g.ask('/api/spaces', g.ann, { person: '$(reboot)', email: 'x@y.zz' })
        const inside = await g.ask('/api/accounts', g.ann, { name: 'Cy', email: 'cy@example.com' })
        const seen = (list.body as unknown as SpacesView).people
        return (
          seen.map((p) => p.name).join() === 'ann,bob' &&
          seen[0]?.lastIn !== null &&
          seen[1]?.lastIn === null &&
          !JSON.stringify(list.body).includes(KEY) &&
          [bobs, bobAdds, forged].every((r) => r.status === 404) &&
          elsewhere.status === 403 &&
          before === 0 &&
          added.status === 200 &&
          JSON.stringify(g.asks) ===
            JSON.stringify([{ do: 'add', person: 'Cy Doe', email: 'cy@example.com' }]) &&
          twice.status === 409 &&
          odd.status === 409 &&
          inside.status === 409
        )
      },
    ),
    'signed out, the browser is nobody’s': on(async (g) => {
      const out = await g.ask('/api/session/out', g.ann, {})
      const now = await g.ask('/api/me', g.ann)
      const asks = await g.ask('/api/session', null)
      return (
        out.status === 200 &&
        /alpha_space=(;|$)/.test(out.cookie) &&
        now.status === 401 &&
        asks.body.signIn === true &&
        asks.body.signedIn === false
      )
    }),
  },
  timeout: 60_000,
})

// Ann runs this Alpha and opens Bob's space: what her browser holds then.
const opened = async (g: Given) => {
  const r = await g.ask('/api/spaces/bob/open', g.ann, {})
  if (r.status !== 200) throw new Error(`It did not open: ${JSON.stringify(r.body)}`)
  return jar(g.ann, r.cookie)
}
const fixing = async (g: Given) => {
  const cookie = await opened(g)
  await g.ask('/api/visit', cookie, { fixing: true })
  return cookie
}
const lines = (g: Given) =>
  all<{ actor_id: string | null; kind: string; words: string }>(
    g.other.world.db,
    'SELECT actor_id, kind, words FROM journal ORDER BY id DESC LIMIT 12',
  )

rule('A10', 'whoever runs a hosted Alpha opens any space on it, and is never its person', {
  cases: {
    'looking, they see what its person sees and change nothing': on(async (g) => {
      const at = await opened(g)
      const me = await g.ask('/api/me', at)
      const t = g.other.table('Suppliers')
      const add = await g.ask(`/api/tables/${t.id}/rows`, at, { values: { Name: 'By Ann' } })
      const say = await g.ask('/api/say', at, { text: 'Hello' })
      // what is new for its person stays new, whoever looks at it
      const db = g.other.world.db
      const row = g.other.world.records.list(t.id)[0]?.id ?? ''
      run(
        db,
        `INSERT INTO for_you (id, user_id, kind, record_id, by_kind, words, at)
         VALUES ('fy_1', ?, 'tagged', ?, 'person', 'Tagged you', '2026-12-14T00:00:00Z')`,
        g.other.user.id,
        row,
      )
      const kept = () =>
        JSON.stringify([all(db, 'SELECT * FROM preferences'), all(db, 'SELECT * FROM for_you')])
      const before = kept()
      for (const p of [`/api/tables/${t.id}`, `/api/rows/${row}`, `/api/rows/${row}/discussion`])
        if ((await g.ask(p, at)).status !== 200) return false
      const still = kept() === before
      return (
        (me.body.user as { id: string }).id === g.other.user.id &&
        JSON.stringify(me.body.visit) ===
          JSON.stringify({ person: g.other.user.name, fixing: false }) &&
        add.status === 409 &&
        say.status === 409 &&
        still &&
        g.other.world.records.list(t.id).every((r) => r.values.name !== 'By Ann')
      )
    }),
    'making changes, each is under their own name, and shown to them alone': on(async (g) => {
      const at = await fixing(g)
      const t = g.other.table('Suppliers')
      const add = await g.ask(`/api/tables/${t.id}/rows`, at, { values: { Name: 'By Ann' } })
      const row = g.other.world.records.list(t.id).find((r) => r.values.name === 'By Ann')
      await g.ask('/api/activity/seen', g.bob, {})
      const set = await g.ask(`/api/tables/${t.id}/rows/${row?.id}`, at, {
        field: 'Email',
        value: 'by@example.com',
      })
      const said = lines(g)
      const source = JSON.stringify((await g.ask(`/api/rows/${row?.id}`, g.bob)).body)
      await g.ask(`/api/tables/${t.id}/rows/remove`, at, { rows: [row?.id] })
      const bobs = JSON.stringify((await g.ask('/api/activity', g.bob)).body)
      const anns = JSON.stringify((await g.ask('/api/activity', at)).body)
      const news = await g.ask('/api/activity/new', g.bob)
      return (
        add.status === 200 &&
        set.status === 200 &&
        said[0]?.actor_id === 'u_host_ann' &&
        !said.some((l) => l.kind === 'visit') &&
        source.includes('Set by hand') &&
        !bobs.includes('By Ann') &&
        anns.includes('By Ann') &&
        news.body.marked === true &&
        news.body.count === 0 &&
        !g.other.world.users().some((u) => u.name === 'Ann')
      )
    }),
    'their sign-ins, boundaries, data and cards stay theirs': on(async (g) => {
      const at = await fixing(g)
      const card = g.other.world.cards.open({
        kind: 'permission',
        gate: 'leaves_world',
        words: 'Send it?',
        options: ['Send it', 'Not now'],
        actor: { kind: 'alpha' },
      })
      const own = g.other.world.cards.open({
        kind: 'question',
        words: 'Which one?',
        options: ['A', 'B'],
        user: g.other.user.id,
        actor: { kind: 'alpha' },
      })
      const no = [
        await g.ask('/api/session/password', at, { current: PASSWORD, password: 'another one 12' }),
        await g.ask(`/api/accounts/${g.other.user.id}/link`, at, {}),
        await g.ask('/api/computers/link', at, {}),
        await g.ask('/api/rules/ask-before-sites', at, { on: false }),
        await g.ask('/api/data/export', at, {}),
        await g.ask('/api/model/token', at, { token: 'x' }),
        await g.ask('/api/connections', at, {}),
        await g.ask(`/api/cards/${card.id}`, at, { answer: 'Send it' }),
      ]
      const theirs = await g.ask(`/api/cards/${own.id}`, at, { answer: 'A' })
      const live = await opens(`${g.address}/ws/live/${card.id}`, at)
      return (
        no.every((r) => r.status === 409) &&
        theirs.status === 404 &&
        !live &&
        g.other.world.cards.get(card.id)?.state === 'waiting' &&
        g.other.world.cards.get(own.id)?.state === 'waiting'
      )
    }),
    'what they ask an agent for goes nowhere outside, whatever is allowed here': on(async (g) => {
      await fixing(g)
      const sends = (user: string) =>
        decide(g.other.world, {
          call: { tool: 'gmail.send', input: { to: 'x@example.com' } },
          effect: 'outward',
          preview: 'Send it?',
          actor: { kind: 'alpha' },
          user,
        })
      const hers = sends('u_host_ann')
      const his = sends(g.other.user.id)
      const by = { actor: { kind: 'person' as const, id: 'u_host_ann' }, user: 'u_host_ann' }
      let kept = true
      try {
        g.other.world.rules.save(
          {
            side: 'may',
            module: null,
            agent: null,
            user: null,
            automation: null,
            covers: { does: ['send'] },
            said: null,
          },
          by,
        )
      } catch {
        kept = false
      }
      const ran = g.other.world.visits.ranFor({ user: 'u_host_ann', turn: null })
      return (
        !hers.pass &&
        hers.card === null &&
        !his.pass &&
        !!his.card &&
        !kept &&
        ran?.user === g.other.user.id
      )
    }),
    'nobody else opens one, and a name in a cookie is no way in': on(async (g) => {
      const bobs = await g.ask('/api/spaces/ann/open', g.bob, {})
      const forged = await g.ask('/api/spaces/bob/open', 'alpha_space=ann', {})
      const elsewhere = await g.ask(
        '/api/spaces/bob/open',
        g.ann,
        {},
        {
          origin: 'https://evil.example',
        },
      )
      const named = await g.ask('/api/me', jar(g.ann, 'alpha_visit=bob'))
      const asBob = await g.ask('/api/me', jar(g.bob, 'alpha_visit=ann'))
      // the machine's own ask, from a session of the space and from outside
      const self = await g.ask('/api/visits', g.bob, { space: 'ann', name: 'Ann' })
      const said = await g.ask(
        '/api/visits',
        g.bob,
        { space: 'ann', name: 'Ann' },
        {
          'x-alpha-cli': '1',
          'x-alpha-token': 'bob-token',
        },
      )
      // a code is good once
      const code = g.other.world.visits.invite('ann', 'Ann')
      g.other.world.visits.enter(code)
      const twice = await g.ask('/api/session/visit', g.bob, { code })
      return (
        bobs.status === 404 &&
        forged.status === 404 &&
        elsewhere.status === 403 &&
        named.status === 401 &&
        (asBob.body.user as { id: string }).id === g.other.user.id &&
        self.status === 409 &&
        said.status === 409 &&
        twice.status === 409
      )
    }),
    'they leave for their own space, and one that ends by itself takes them there too': on(
      async (g) => {
        const at = await opened(g)
        const left = await g.ask('/api/spaces/leave', at, {})
        const again = await g.ask('/api/me', at)
        const session = await g.ask('/api/session', at)
        const home = await g.ask('/api/me', jar(at, left.cookie))
        return (
          left.status === 200 &&
          again.status === 401 &&
          session.body.signedIn === true &&
          /alpha_visit=(;|$)/.test(session.cookie) &&
          (home.body.user as { id: string }).id === g.w.user.id &&
          home.body.visit === undefined
        )
      },
    ),
  },
  timeout: 60_000,
})
