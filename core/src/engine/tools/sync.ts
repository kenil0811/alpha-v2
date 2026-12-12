// The sync tool: what of the person's connections is kept in Alpha (Kenil, 12 Dec). Connecting an app
// copies nothing; a ready-made sync starts and stops on the person's own words in their own
// conversation, never on an agent's idea (connectors/keeping.ts).
import { z } from 'zod'
import { called, type KeptSync, keep, offersOf, syncsOf } from '../../connectors/keeping.ts'
import { Refused } from '../../world/kinds.ts'
import type { ToolEntry } from '../registry.ts'
import type { Tooling } from './common.ts'
import { guard, ok, tool } from './common.ts'
import { quoted } from './run.ts'

const said = (s: KeptSync) => ({
  connector: s.connector,
  account: s.account,
  what: s.name,
  kept: s.on,
  often: s.often,
  ...(s.table ? { table: s.table.name, rows: s.table.rows } : {}),
  ...(s.lastAt ? { last_copied: s.lastAt } : {}),
  ...(s.problem ? { problem: s.problem } : {}),
})

export function syncTools({ world, here, connectors, ctx }: Tooling): ToolEntry[] {
  return [
    tool(
      'sync',
      [
        'What of the person’s connections is kept in Alpha, copied on a schedule into a table. Connecting an app lets you read it when asked and copies nothing; a ready-made sync keeps one kind of its data in step (their mail’s sender, subject and date; calendar; contacts; LinkedIn connections).',
        'list: every ready-made sync of what is connected, kept or not, with its table. start and stop (connector, what, account when it is connected for several): only when the person asks for it in their own words this conversation (keep, sync, bring in, copy, stop), asked_in quoting them. Stopping keeps what was copied. Tell them in a line what is kept now, how often, and that Settings › Workflows lists it under Kept in sync.',
        'Never start one on your own idea. When you keep reading the same data again and again, or a question spans more than you can read one by one, offer it in a line and wait for their word.',
        'With nothing ready-made for what they want kept, it is a module’s workflow that reads the connection and keeps the rows in that module’s table: say so, and hand it to the Module builder.',
      ].join('\n'),
      {
        action: z.enum(['list', 'start', 'stop']),
        connector: z.string().optional(),
        account: z.string().optional(),
        what: z.string().optional(),
        asked_in: z.string().optional(),
      },
      async (a) =>
        guard(() => {
          if (!connectors) throw new Refused('Connections are not set up in this core.')
          const there = syncsOf(connectors, world, { offered: true })
          if (a.action === 'list')
            return ok(there.length ? there.map(said) : 'Nothing is connected that can be kept.')
          const cur = here.current
          const words = cur.said ? cur.message : (cur.answered?.words ?? null)
          if (here.firmOnly || here.fromSubagent || cur.ask || !words || !quoted(a.asked_in, words))
            throw new Refused(
              `A sync ${a.action === 'start' ? 'starts' : 'stops'} only when the person asks for it: asked_in quotes their own words, from their message or their answer on your card this turn. Otherwise offer it, and wait.`,
            )
          if (!a.connector || !a.what)
            throw new Refused('Say which connector and what of it (list names them).')
          const c = connectors.connector(a.connector)
          if (!offersOf(c).length)
            throw new Refused(
              `${c.manifest.title} has nothing ready-made to keep: a module’s workflow reads it and keeps what it needs. Hand that to the Module builder.`,
            )
          const conn = connectors.connectionFor(c, a.account)
          const on = a.action === 'start'
          const s = keep(connectors, world, { connection: conn.id, keeps: a.what, on }, ctx())
          return ok(
            on
              ? `${called(s.keeps)} from ${s.app} (${s.account}) is kept in Alpha now, ${s.often.toLowerCase()}, in the table ${s.table?.name ?? 'Files'}. Its first copy is under way. It is listed in Settings › Workflows, under Kept in sync.`
              : `${called(s.keeps)} from ${s.app} (${s.account}) is not copied any more. What was copied stays in ${s.table?.name ?? 'Files'}.`,
          )
        }),
    ),
  ]
}
