// What a run reads off a page, looked over (docs/rules.md, D23), on the made-up Job watch kit: its
// source step made to read pages, one of whose values is the site's own words.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { automations } from '../modules/automations.ts'
import { AutomationRunner } from '../modules/runs/index.ts'
import { all } from '../world/db.ts'
import { settle } from '../world/doubts.ts'
import { rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

type Ask = NonNullable<ConstructorParameters<typeof AutomationRunner>[2]>['lookOver']

// The sources' jobs read off made-up pages: the first job's Source is what the page says there.
const PAGES = (first: string) => `export default async (alpha) => {
  const row = alpha.input.row
  const titles = String(row.values.Lists ?? '').split(',').map((t) => t.trim()).filter(Boolean)
  await alpha.rows.land('Jobs', titles.map((t, i) => ({
    key: t.toLowerCase(),
    url: 'https://jobs.example.com/' + i,
    values: { Title: t, Source: i === 0 ? ${JSON.stringify(first)} : row.name },
  })))
  return { words: titles.length + ' jobs listed.' }
}
`

async function given(w: RuleWorld, first: string) {
  const m = w.table('Jobs').module
  writeFileSync(join(m.dir, 'scripts', 'source.js'), PAGES(first))
  const r = await w.post(`/api/tables/${w.table('Sources').id}/rows`, {
    values: { Name: 'Made-up board', Kind: 'Board', Lists: 'Data analyst, Data engineer' },
  })
  if (r.status !== 200) throw new Error(JSON.stringify(r.body))
}

const runner = (w: RuleWorld, look?: Ask) =>
  new AutomationRunner(w.world, () => ({}) as unknown as BrowserEngine, {
    owner: w.user.id,
    ...(look ? { lookOver: look } : {}),
  })

const run = (r: AutomationRunner, w: RuleWorld, name: string) => {
  const a = automations(w.world, w.table('Jobs').module.id).find((x) => x.name === name)
  if (!a) throw new Error(`No workflow ${name}.`)
  return r.runAutomation(a, { user: w.user.id, turn: null }, {}, { asked: true })
}

const job = (w: RuleWorld, title: string) =>
  w.world.records.list(w.table('Jobs').id).find((r) => w.value('Jobs', r.id, 'Title') === title)
    ?.id ?? ''

// The table as the window reads it: each job's marks, by title.
async function marks(w: RuleWorld): Promise<Record<string, Record<string, string>>> {
  const t = (await w.get(`/api/tables/${w.table('Jobs').id}`)).body as {
    rows: { values: Record<string, unknown>; doubts?: Record<string, string> }[]
    fields: { name: string; slug: string }[]
  }
  const title = t.fields.find((f) => f.name === 'Title')?.slug ?? ''
  return Object.fromEntries(t.rows.map((r) => [String(r.values[title]), r.doubts ?? {}]))
}

const applications = (w: RuleWorld) =>
  w.world.records
    .list(w.table('Applications').id)
    .map((r) => String(w.value('Applications', r.id, 'Job')))

rule('D23', 'what a run reads off a page is looked over, and a row in doubt stays where it is', {
  world: [['jobs']],
  timeout: 30_000,
  cases: {
    "a site's own words are left out and marked, and that job is neither shortlisted nor handed on until the person settles it":
      async (w) => {
        await given(w, '3 notifications')
        const r = runner(w)
        const out = await run(r, w, 'Find jobs')
        const analyst = job(w, 'Data analyst')
        const marked = (await marks(w))['Data analyst']?.source ?? ''
        const held =
          (w.value('Jobs', analyst, 'Source') ?? null) === null &&
          /“3 notifications”/.test(marked) &&
          w.value('Jobs', analyst, 'Status') !== 'Shortlisted' &&
          w.value('Jobs', job(w, 'Data engineer'), 'Status') === 'Shortlisted' &&
          /Source on Data analyst/.test(out.words) &&
          /stays where it is/.test(out.words)
        // shortlisted by hand, it is still not handed on while it is in doubt
        await w.personSets(
          { table: 'Jobs', row: analyst, key: null, field: 'Status' },
          'Shortlisted',
        )
        await run(r, w, 'Prepare an application')
        const before = applications(w)
        const said = await w.post(`/api/rows/${analyst}/right`, { field: 'Source' })
        await run(r, w, 'Prepare an application')
        return (
          held &&
          before.join() === 'Data engineer' &&
          said.status === 200 &&
          applications(w).sort().join() === 'Data analyst,Data engineer' &&
          Object.keys((await marks(w))['Data analyst'] ?? {}).length === 0
        )
      },
    "Alpha's look marks what is not what its field holds, each value once, and nothing it was not asked":
      async (w) => {
        await given(w, 'Easy Apply')
        const asked: string[] = []
        const look: Ask = async (prompt) => {
          asked.push(prompt)
          return {
            answer: {
              wrong: [
                { row: 'R1', field: 'Source', why: 'an advert, not a source' },
                { row: 'R9', field: 'Source', why: 'no such row' },
                { row: 'R2', field: 'Score', why: 'never asked' },
              ],
            },
            tokens: 0,
            uses: [],
          }
        }
        const r = runner(w, look)
        const out = await run(r, w, 'Find jobs')
        const first = await marks(w)
        await run(r, w, 'Find jobs')
        return (
          /Source: Easy Apply/.test(asked[0] ?? '') &&
          first['Data analyst']?.source === 'an advert, not a source' &&
          Object.keys(first['Data engineer'] ?? {}).length === 0 &&
          /1 value looks wrong and is marked: Source on Data analyst/.test(out.words) &&
          asked.length === 1
        )
      },
    'a value typed in its place, or a newer read, ends the doubt': async (w) => {
      await given(w, '3 notifications')
      const r = runner(w)
      await run(r, w, 'Find jobs')
      const analyst = job(w, 'Data analyst')
      await w.personSets(
        { table: 'Jobs', row: analyst, key: null, field: 'Source' },
        'Made-up board',
      )
      const typed = Object.keys((await marks(w))['Data analyst'] ?? {}).length === 0
      // a newer read whose value is the site's own words leaves what is there
      await run(r, w, 'Find jobs')
      return typed && w.value('Jobs', analyst, 'Source') === 'Made-up board'
    },
    'a row read again with nothing wrong there goes on by itself': async (w) => {
      await given(w, '3 notifications')
      const r = runner(w)
      await run(r, w, 'Find jobs')
      const marked = Object.keys((await marks(w))['Data analyst'] ?? {}).length
      // the reader mended: it gives nothing where the page has nothing
      writeFileSync(
        join(w.table('Jobs').module.dir, 'scripts', 'source.js'),
        PAGES('3 notifications').replace('"3 notifications"', 'null'),
      )
      await run(r, w, 'Find jobs')
      return marked === 1 && Object.keys((await marks(w))['Data analyst'] ?? {}).length === 0
    },
    'only a person says a value is right': async (w) => {
      await given(w, '3 notifications')
      await run(runner(w), w, 'Find jobs')
      const t = w.table('Jobs')
      const field = t.fields.find((f) => f.name === 'Source')
      if (!field) return false
      const refused = (() => {
        try {
          settle(
            w.world.db,
            { row: job(w, 'Data analyst'), field, table: t, name: 'Data analyst' },
            { actor: { kind: 'automation', id: 'Find jobs' } },
          )
          return false
        } catch {
          return true
        }
      })()
      const left = all(w.world.db, 'SELECT 1 FROM doubts WHERE settled_at IS NULL').length
      return refused && left === 1
    },
  },
})
