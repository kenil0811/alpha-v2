// What of a connection is kept in Alpha (docs/rules.md, D22): connecting copies nothing; a ready-made
// sync starts on the person's own words or their press, and never on an agent's idea. Tried with a
// made-up calendar that can be read live and kept, and a made-up folder that can only be copied.
import { type Call, type Connector, defineTool, keeps, MemorySecrets } from '@alpha/connector-sdk'
import { z } from 'zod'
import { keep, syncsOf } from '../connectors/keeping.ts'
import { ConnectorService } from '../connectors/service.ts'
import type { Tooling } from '../engine/tools/common.ts'
import { syncTools } from '../engine/tools/sync.ts'
import { wouldStart } from '../modules/starts-keeping.ts'
import { run } from '../world/db.ts'
import { rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

const table = (name: string) => ({ name, fields: [{ name: 'Title', kind: 'text' as const }] })
const reads: string[] = []
const DIARY = {
  manifest: {
    name: 'diary',
    title: 'Diary',
    auth: 'path',
    account: { label: 'You' },
    pace: { perMinute: 600 },
    syncEveryMinutes: 15,
  },
  guide: 'A made-up diary.',
  module: 'Diary',
  tables: [table('Events'), table('Friends')],
  tools: {
    today: defineTool({
      description: 'What is on today',
      input: { day: z.string().optional() },
      effect: 'read',
      run: async () => ['Harbor call'],
    }),
  },
  check: async () => undefined,
  sync: async (c: Call) => {
    for (const t of ['Events', 'Friends'])
      if (keeps(c, t)) {
        reads.push(t)
        await c.host.land(t, [{ key: `${t}-1`, values: { Title: `One of ${t}` } }])
      }
    // what a connector lands without asking what is kept is not taken either
    await c.host.land('Friends', [{ key: 'pushed', values: { Title: 'Pushed' } }])
    return { rows: 1, sawNew: true }
  },
} as unknown as Connector
const FOLDER = {
  ...DIARY,
  manifest: { ...DIARY.manifest, name: 'drawer', title: 'Drawer' },
  module: 'Drawer',
  tables: [table('Papers')],
  tools: {},
  sync: async (c: { host: { land(t: string, i: unknown[]): unknown } }) => {
    await c.host.land('Papers', [{ key: 'p1', values: { Title: 'A paper' } }])
    return { rows: 1, sawNew: true }
  },
} as unknown as Connector

async function connected(w: RuleWorld, all = false) {
  reads.length = 0
  const service = new ConnectorService(w.world, {
    secrets: new MemorySecrets(),
    known: [DIARY, FOLDER],
  })
  const conn = await service.connect('diary', 'you', null, w.user.id, all)
  const by = { actor: { kind: 'person' as const, id: w.user.id }, user: w.user.id }
  const rows = (t: string) => w.world.records.count(w.table(t).id)
  // a turn of the person's, or of no one's, and the tool as its agent holds it
  const tool = async (input: Record<string, unknown>, message: string | null) => {
    w.here.current = {
      ...w.here.current,
      message,
      said: message ? { message: 1, user: w.user.id } : null,
    }
    const [t] = syncTools({
      world: w.world,
      here: w.here,
      connectors: service,
      ctx: () => by,
    } as unknown as Tooling)
    const r = await t?.handler(input)
    return {
      refused: !!r?.isError,
      text: r?.content.map((c) => ('text' in c ? c.text : '')).join('') ?? '',
    }
  }
  return { service, conn, by, rows, tool }
}

rule('D22', 'connecting an app copies nothing until its person asks', {
  cases: {
    'connected, it can be read when asked and has copied nothing, at its next time either': async (
      w,
    ) => {
      const { service, conn, rows } = await connected(w)
      await service.syncDue(Date.now() + 3 * 86_400_000)
      const live = await service.readThrough(conn.id, 'today', {}, w.user.id)
      return (
        conn.state === 'connected' &&
        rows('Events') === 0 &&
        rows('Friends') === 0 &&
        !reads.length &&
        JSON.stringify(live) === '["Harbor call"]' &&
        syncsOf(service, w.world).length === 0
      )
    },
    'one kind kept copies that kind alone, whatever the connector lands, and stopping keeps the rows':
      async (w) => {
        const { service, conn, by, rows } = await connected(w)
        keep(service, w.world, { connection: conn.id, keeps: 'Calendar', on: true }, by)
        await service.sync(conn.id)
        const on = syncsOf(service, w.world)
        keep(service, w.world, { connection: conn.id, keeps: 'Events', on: false }, by)
        reads.length = 0
        await service.sync(conn.id)
        const off = syncsOf(service, w.world)
        return (
          rows('Events') === 1 &&
          rows('Friends') === 0 &&
          on.length === 1 &&
          on[0]?.name === 'Calendar' &&
          on[0].often === 'Every 15 minutes' &&
          on[0].table?.id === w.table('Events').id &&
          // switched off it still shows, with the table its rows are in
          off.length === 1 &&
          off[0]?.on === false &&
          !reads.length
        )
      },
    'an agent starts one only on the person’s own words, and may always look': async (w) => {
      const { service, tool } = await connected(w)
      const start = { action: 'start', connector: 'diary', what: 'Calendar' }
      const unasked = await tool({ ...start, asked_in: 'keep my calendar' }, null)
      const made = await tool({ ...start, asked_in: 'keep my calendar' }, 'what is on today?')
      const none = syncsOf(service, w.world).length
      const look = await tool({ action: 'list' }, null)
      const asked = await tool(
        { ...start, asked_in: 'keep my calendar in Alpha' },
        'please keep my calendar in Alpha',
      )
      return (
        unasked.refused &&
        made.refused &&
        none === 0 &&
        !look.refused &&
        /"kept": false/.test(look.text) &&
        !asked.refused &&
        /Kept in sync/.test(asked.text) &&
        syncsOf(service, w.world)[0]?.on === true
      )
    },
    'a module turned on starts what it reads, and only that': async (w) => {
      const { service, by } = await connected(w)
      const uses = [{ module: w.table('Friends').module.name, tables: ['Friends'] }]
      const started = wouldStart(service, w.world, uses)
      for (const s of started)
        keep(service, w.world, { connection: s.connection, keeps: s.keeps, on: true }, by)
      return (
        started.length === 1 &&
        syncsOf(service, w.world)
          .map((s) => s.name)
          .join() === 'Friends'
      )
    },
    'one that can only be copied is kept from its connecting; one made before keeps all it kept':
      async (w) => {
        const { service, conn, by, rows } = await connected(w)
        await service.connect('drawer', 'you', null, by.user)
        await service.sync(w.world.connections.find('drawer', 'you')?.id ?? '')
        run(w.world.db, 'UPDATE connections SET keeps = NULL WHERE id = ?', conn.id)
        await service.sync(conn.id)
        return rows('Papers') === 1 && rows('Events') === 1 && rows('Friends') === 2
      },
  },
})
