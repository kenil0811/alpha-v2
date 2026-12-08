// The export tool (files step 3): a file made for the person who asked, on their own words in
// their conversation (call 24), from a connection's reads, a query on Alpha's tables, or a file the
// agent wrote itself (call 16). Code reads and writes every row (call 15); the model is handed the
// counts and each sheet's first few rows. The file is the asker's alone (rules F1).
import { existsSync, realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { z } from 'zod'
import { config } from '../../config.ts'
import { mcpName } from '../../connectors/service.ts'
import type { FileSpec, MadeSpec, SheetSpec } from '../../made/store.ts'
import { Refused } from '../../world/kinds.ts'
import type { ToolEntry } from '../registry.ts'
import type { Tooling } from './common.ts'
import { guardAsync, ok, tool } from './common.ts'
import { quoted } from './run.ts'
import { within } from './waiting.ts'

const Sheet = z.object({
  name: z.string().min(1),
  connector: z.string().optional(),
  account: z.string().optional(),
  read: z.string().optional(),
  input: z.record(z.string(), z.unknown()).optional(),
  query: z.string().optional(),
})

const File = z.object({
  name: z.string().min(1),
  as: z.enum(['xlsx', 'csv', 'docx', 'pdf', 'same']).optional(),
  sheets: z.array(Sheet).optional(),
  from: z.string().optional(),
})

// A file's name as a file takes it: no folder in it, no ending (the format gives it).
const fileName = (s: string) =>
  s
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\.(xlsx|csv|docx|pdf|zip)$/i, '')
    .replace(/\s+/g, ' ')
    .trim() || 'Export'

export function exportTools({ world, here, hands, connectors }: Tooling): ToolEntry[] {
  return [
    tool(
      'export',
      [
        'Make a file for the person who asked for one in their own words this conversation (export, download, a file, Excel, a spreadsheet, a CSV, Word, a PDF). Code reads every row from its source and writes it straight into the file, so a list of any size goes whole and you never carry its rows: never read a list yourself to put it in a file.',
        'files: each file to make. Rows of data go in sheets, each a name and its source: a connection’s read (connector by name; account when it is connected for several; read: one of its reads by name, as your tools list it, mcp__<connector>__<read>; input: what that read takes) or query (SQL on Alpha’s tables, as query takes it). as: xlsx, the default (an About sheet first, then a sheet per list, a list inside a row on a sheet of its own), csv when they ask for CSV, or docx or pdf when they ask for Word or a PDF (the same About and lists, each a table). Something you wrote yourself in your own folder (a summary, a report, a letter, a chart): from, its path there; as docx or pdf to make its Markdown into Word or a PDF, or same for the file as it is.',
        'All the data of a system is every list it has, each on its own sheet, and its general ledger where it keeps one. Ask only what you cannot know: which client when several are connected, the period for a report. One file per client; several files go as one zip, named zip.',
        'asked_in: their words asking for it, quoted from their message, or from their answer on your card when they chose the file there. It runs beside the conversation: its line under your reply counts as it reads and turns into the file. What comes back is each sheet’s rows and its first few rows, to tell them what is in it, or that it goes on by itself. The file is theirs alone: nobody else here opens it, the owner included.',
      ].join('\n'),
      {
        files: z.array(File).min(1),
        zip: z.string().optional(),
        asked_in: z.string(),
      },
      async (a) =>
        guardAsync(async () => {
          const maker = hands?.maker
          if (!maker) throw new Refused('Files are not made in this core.')
          const cur = here.current
          // only the person's own ask in their conversation (call 24): never an automation's run,
          // a teammate's ask or a subagent, and only on their own words this turn: a message they
          // typed (said), or their answer on a question card of this conversation (8 Dec)
          const words = cur.said ? cur.message : (cur.answered?.words ?? null)
          if (here.firmOnly || here.fromSubagent || cur.ask || !words)
            throw new Refused(
              'A file is made only for a person who asks for it in their own conversation.',
            )
          if (!quoted(a.asked_in, words))
            throw new Refused(
              'asked_in must quote the person’s own words asking for the file, from their message or their answer on your card this turn.',
            )
          const user = cur.user.id
          const agent = cur.agent ?? null
          const files: FileSpec[] = []
          for (const f of a.files) {
            const name = fileName(f.name)
            if (f.sheets?.length) {
              const sheets: SheetSpec[] = []
              for (const s of f.sheets) sheets.push(await sheetOf(s))
              const as = f.as === 'csv' || f.as === 'docx' || f.as === 'pdf' ? f.as : 'xlsx'
              files.push({ name, as, sheets })
            } else if (f.from) {
              const desk = realpathSync(world.deskDir(user, agent ?? undefined))
              const path = resolve(desk, f.from)
              if (!path.startsWith(`${desk}/`) || !existsSync(path))
                throw new Refused(`There is no ${f.from} in your own folder (${desk}).`)
              files.push({ name, as: f.as ?? 'same', from: path })
            } else throw new Refused(`${f.name} has no sheets and no file to make it from.`)
          }
          const spec: MadeSpec = {
            files,
            zip: a.zip ? fileName(a.zip) : null,
            asked: a.asked_in,
          }
          const name = spec.zip ?? (files[0] as FileSpec).name
          const { done } = maker.start({ madeFor: user, agent, turn: cur.turn, name, spec })
          const out = await within(done, config.limits().run_wait_seconds.export)
          if (!out.done)
            return ok(
              `${name} is being made beside the conversation: its line under your reply counts as it reads and turns into the file when it is done. Say so in a line; do not wait for it.`,
            )
          const m = out.out.made
          const missing = m.sheets.filter((s) => s.problem)
          return ok({
            made: m.state === 'made' ? name : null,
            problem: m.problem,
            sheets: m.sheets
              .filter((s) => !s.problem)
              .map((s) => ({
                sheet: s.name,
                rows: s.rows,
                ...(() => {
                  const f = out.out.first.find((x) => x.sheet === s.name)
                  return f ? { header: f.header, first_rows: f.rows } : {}
                })(),
              })),
            ...(missing.length
              ? { not_read: missing.map((s) => ({ sheet: s.name, why: s.problem })) }
              : {}),
            said:
              m.state === 'made'
                ? 'The file is on its line under your reply, theirs alone. Tell them what is in it in a line or two, and first what could not be read, if anything.'
                : 'Nothing could be read: say why in a line. Its line has Retry.',
          })
        }),
    ),
  ]

  // A sheet's source, checked before anything is read: a connection's read that is a read, or a
  // query that runs.
  async function sheetOf(s: z.infer<typeof Sheet>): Promise<SheetSpec> {
    if (s.query) {
      world.sql.query(s.query, 0)
      return { name: s.name, query: s.query }
    }
    if (!s.connector || !s.read)
      throw new Refused(`${s.name}: give a connector and its read, or a query.`)
    if (!connectors) throw new Refused('Connections are not set up in this core.')
    const c = connectors.connector(s.connector.replace(/^mcp__|__.*$/g, ''))
    const conn = connectors.connectionFor(c, s.account)
    // its name alone, or as the tools list it (mcp__<connector>__<read>)
    const read = s.read.split('__').at(-1) ?? s.read
    if (!c.tools[read])
      throw new Refused(
        `${c.manifest.title} has no read called ${read}: ${Object.keys(c.tools).join(', ')}.`,
      )
    const input = s.input ?? {}
    const effect = (await connectors.says(mcpName(c.manifest.name, read), input))?.effect
    if (effect !== 'read')
      throw new Refused(`${c.manifest.title}’s ${read} is not a read: a file is made from reads.`)
    return { name: s.name, connection: conn.id, read, input }
  }
}
