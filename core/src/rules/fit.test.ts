// What a person is looking for (docs/rules.md, W23), on a made-up kit of homes: what a home must have, and
// what is better in its order, held to each home, tried before it is saved. The model is a stub.
import { cpSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import type { FitRowView, FitView } from '../api/fit-types.ts'
import type { ModuleStory } from '../api/module-story-types.ts'
import type { TableView } from '../api/types.ts'
import { automations } from '../modules/automations.ts'
import { update } from '../modules/kits/index.ts'
import { AutomationRunner } from '../modules/runs/index.ts'
import { rule } from './rule.ts'
import { KITS, type RuleWorld } from './world.ts'

const HOMES = [
  ['1 Mill Lane', 'A garden, on a quiet street', 3],
  ['2 High Road', 'A garden, on a busy road', 5],
  ['3 Oak Close', 'A garden', 4],
  ['4 The Quay', 'No garden, on a quiet street', 6],
] as const

// The homes, with a stub that judges a line by its last word and counts what it was asked.
async function given(w: RuleWorld) {
  const asked: string[] = []
  const judge = async (prompt: string) => {
    asked.push(prompt)
    const lines = [...prompt.matchAll(/^- (L\d+): (.*)$/gm)]
    const rows = [...prompt.matchAll(/^- (R\d+): (.*)\n {2}judge against: (.*)$/gm)]
    const verdicts = rows.flatMap(([, row, text = '', on = '']) =>
      on.split(', ').map((line) => {
        const words = lines.find(([, id]) => id === line)?.[2] ?? ''
        const no =
          (/garden/.test(words) && /no garden/i.test(text)) ||
          (/quiet/.test(words) && /busy/.test(text)) ||
          (/Mill/.test(words) && /Mill/.test(text))
        const says = /Mill/.test(words) || text.includes(words.split(' ').at(-2) ?? '')
        return { row, line, verdict: no ? 'no' : says ? 'yes' : 'unknown', why: 'its own words' }
      }),
    )
    return { answer: { verdicts }, tokens: 0 }
  }
  const runner = new AutomationRunner(w.world, () => ({}) as unknown as BrowserEngine, {
    owner: w.user.id,
    ask: async () => ({ answer: { judge: true }, tokens: 0 }),
    judgeLines: judge,
  })
  ;(w.engine as unknown as { options: Record<string, unknown> }).options.hands = { runner }
  const homes = w.table('Homes')
  for (const [Address, Says, Rooms] of HOMES)
    await w.post(`/api/tables/${homes.id}/rows`, {
      values: { Address, Says, Rooms, Status: 'New' },
    })
  const pick = automations(w.world).find((a) => a.name === 'Pick homes')
  const of = (name: string) => {
    const slug = w.table('Homes').fields.find((f) => f.name === name)?.slug ?? name
    return Object.fromEntries(
      w.world.records
        .list(homes.id)
        .map((r) => [String(r.values.address), r.values[slug] ?? null] as const),
    )
  }
  const wish = w.table('Wish list')
  const fit = async () => (await w.get(`/api/fit/${wish.id}`)).body as unknown as FitView
  const draft = (v: FitView) => v.lines.map(({ key, under, words }) => ({ key, under, words }))
  const tried = async (lines: unknown) =>
    (await w.post(`/api/fit/${wish.id}/try`, { lines })).body as unknown as FitView
  const run = async () => {
    if (!pick) throw new Error('No workflow.')
    const out = await runner.runAutomation(
      pick,
      { user: w.user.id, turn: null },
      {},
      { asked: true },
    )
    if (out.state !== 'ok') throw new Error(out.words ?? 'It did not run.')
  }
  return { asked, homes, of, wish, fit, draft, tried, run }
}
const names = (rows: FitRowView[]) => rows.map((r) => r.name.slice(0, 1)).join('')

rule(
  'W23',
  'what fits is the person’s lines in their order, never points, and tried before it is saved',
  {
    world: [['homes']],
    cases: {
      'a must missed is out; the first line met comes before all the rest': async (w) => {
        const g = await given(w)
        await g.run()
        return (
          JSON.stringify(g.of('Status')) ===
            JSON.stringify({
              '1 Mill Lane': 'Shortlisted', // quiet, though it has three rooms
              '2 High Road': 'New', // five rooms, on a busy road
              '3 Oak Close': 'Shortlisted', // four rooms, and does not say
              '4 The Quay': 'Not for us', // no garden, whatever else
            }) &&
          g.of('Match')['4 The Quay'] === null &&
          g.of('Match')['1 Mill Lane'] === 'Good match' &&
          names((await g.fit()).rows) === '132'
        )
      },
      'another order is shown at once, judges nothing again and saves nothing': async (w) => {
        const g = await given(w)
        await g.run()
        const now = await g.fit()
        const n = g.asked.length
        const [garden, quiet, rooms] = g.draft(now)
        const then = await g.tried([garden, rooms, quiet])
        return (
          names(then.rows) === '321' &&
          then.rows[2]?.was === 'down' &&
          g.asked.length === n &&
          names((await g.fit()).rows) === '132'
        )
      },
      'a new line says which rows it puts out before it is saved, and is judged once': async (
        w,
      ) => {
        const g = await given(w)
        await g.run()
        const now = await g.fit()
        const lines = [
          ...g.draft(now),
          { key: null, under: 'Must have', words: 'Not on Mill Lane' },
        ]
        const then = await g.tried(lines)
        const n = g.asked.length
        const before = g.of('Order')['1 Mill Lane']
        const saved = await w.post(`/api/fit/${g.wish.id}/save`, { lines })
        return (
          then.rows.find((r) => r.name === '1 Mill Lane')?.was === 'out' &&
          then.change?.out === 0 && // it was decided already: the workflow picked it
          before !== null &&
          saved.status === 200 &&
          g.asked.length === n &&
          g.of('Order')['1 Mill Lane'] === null &&
          g.of('Status')['1 Mill Lane'] === 'Shortlisted' &&
          (await g.fit()).lines.length === 4
        )
      },
      'a line taken off says what comes back, and its rows are held to it no more': async (w) => {
        const g = await given(w)
        await g.run()
        const lines = g.draft(await g.fit()).slice(1)
        const then = await g.tried(lines)
        await w.post(`/api/fit/${g.wish.id}/save`, { lines })
        return then.change?.back === 1 && g.of('Match')['4 The Quay'] !== null
      },
      'a table says each row’s marks, in the order of its lines': async (w) => {
        const g = await given(w)
        await g.run()
        const t = (await w.get(`/api/tables/${g.homes.id}`)).body as unknown as TableView
        const quay = t.rows.find((r) => r.values.address === '4 The Quay')
        return (
          t.fit?.lines.map((l) => l.must).join() === 'true,false,false' &&
          quay?.fit?.map((m) => m.verdict).join() === 'no,yes,yes' &&
          t.moves?.[0]?.why?.table === g.wish.id
        )
      },
    },
  },
)

rule('M11', 'a module’s Setup tells what happens in it, step by step, with the rows at each', {
  world: [['homes', 'jobs']],
  cases: {
    'as its module tells it, the workflows behind each step found by name': async (w) => {
      const g = await given(w)
      await g.run()
      const { story } = (await w.get(`/api/modules/${g.homes.module.id}/story`)).body as {
        story: ModuleStory
      }
      return (
        story.told &&
        story.steps[0]?.does.length === 1 &&
        story.steps[0].change[0]?.name === 'Wish list' &&
        story.steps[1]?.you === true &&
        story.steps[1].now?.words === '2 to visit' &&
        (story.steps[1].now.href ?? '').includes('?only=')
      )
    },
    'a newer version of its kit brings its story, and what was judged stands': async (w) => {
      const g = await given(w)
      await g.run()
      const next = join(w.home, 'homes-next')
      cpSync(KITS.homes, next, { recursive: true })
      const file = join(next, 'module.yaml')
      writeFileSync(
        file,
        readFileSync(file, 'utf8')
          .replace('version: 0.1.0', 'version: 0.2.0')
          .replace('What happens to a home', 'From a listing to a visit')
          .replace('Strong match, Good match', 'Great fit, Good match'),
      )
      const ctx = { actor: { kind: 'person' as const, id: w.user.id }, user: w.user.id }
      await update(w.world, 'Home hunt', next, ctx)
      const { story } = (await w.get(`/api/modules/${g.homes.module.id}/story`)).body as {
        story: ModuleStory
      }
      return story.title === 'From a listing to a visit' && g.of('Match')['1 Mill Lane'] !== null
    },
    'the step at work is lit, with the row it is on, and no longer once it is done': async (w) => {
      const g = await given(w)
      const story = async () =>
        ((await w.get(`/api/modules/${g.homes.module.id}/story`)).body as { story: ModuleStory })
          .story
      const before = await story()
      const pick = automations(w.world).find((a) => a.name === 'Pick homes')
      const row = w.world.records.list(g.homes.id)[0]?.id
      const run = (id: string, parent: string | null, step: string | null, data: object) =>
        w.world.db
          .prepare(
            "INSERT INTO runs (id, automation_id, module_id, started_at, state, data, parent, step) VALUES (?, ?, ?, ?, 'running', ?, ?, ?)",
          )
          .run(
            id,
            pick?.id ?? '',
            g.homes.module.id,
            '2026-12-14T09:00:00Z',
            JSON.stringify(data),
            parent,
            step,
          )
      run('n_whole', null, null, { alone: row })
      run('n_step', 'n_whole', 'Pick', {})
      const now = await story()
      w.world.db.exec("UPDATE runs SET state = 'ok'")
      const after = await story()
      return (
        before.starts.join() === pick?.id &&
        before.steps.every((s) => !s.work) &&
        now.steps[0]?.work?.rows.join() === '1 Mill Lane' &&
        now.steps[1]?.work === null &&
        after.steps.every((s) => !s.work)
      )
    },
    'else from its workflows, a row’s button left out': async (w) => {
      const { story } = (await w.get(`/api/modules/${w.table('Jobs').module.id}/story`)).body as {
        story: ModuleStory
      }
      return !story.told && story.steps[0]?.name === 'Find jobs' && story.steps.length >= 2
    },
  },
})
