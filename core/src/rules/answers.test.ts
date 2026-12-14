// What goes in a form (docs/rules.md, W21), on the made-up Job watch kit: each question of a job's form
// with what the form takes there, on a tab Alpha draws.
import { appendFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import type { DrawnAnswers } from '../api/ask-types.ts'
import type { RowPageView } from '../api/row-types.ts'
import { approvalOf, giving, notGiven } from '../engine/approved.ts'
import { automations } from '../modules/automations.ts'
import { keep } from '../modules/keep.ts'
import { goOnAnswered, waitingOn } from '../modules/runs/asks.ts'
import { AutomationRunner } from '../modules/runs/index.ts'
import { syncTabs } from '../world/tabs/store.ts'
import { rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

const NAME = 'Send an application'
const WORKFLOW = `---
name: ${NAME}
trigger: { becomes: Shortlisted, in: Jobs }
steps:
  - name: Look at it
    does: Looks at the job.
    on: Jobs
    runs: { script: scripts/answers.js }
  - name: Review
    does: Shows you the answers.
    on: Jobs
    asks:
      shows: [Form, Resume]
      yes: Approve
      no: Not for me
      says: { one: '{name} is ready to check', many: '{n} jobs are ready to check' }
    outcomes:
      - { name: Not for me, does: The job goes no further., sets: { Status: Not a fit } }
  - name: Submit
    does: Sends it on the site.
    on: Jobs
    wakes: true
---
Sends what you approved.
`
const LOOK = `export default async (alpha) => {
  const row = alpha.input.row ?? alpha.input.handed.changed[0]
  await alpha.rows.land('Jobs', [{ key: String(row.values.Title).toLowerCase(), row: row.id, values: { Source: 'Seen' } }])
  return { words: 'Seen.' }
}
`

const TABS = `
tabs:
  - key: questions
    title: Questions
    table: Jobs
    draws:
      as: answers
      part: Form answers
      document: Resume
      asks: [Review]
      fills: { question: Question, answer: Answer, takes: Takes }
      defaults: { table: My answers, question: Question, answer: Answer, same: Same as }
`

// A shortlisted job whose form asks for pay as a number and for the resume, with one answer of the
// person's kept as a default, up to the card that waits for their yes.
async function given(w: RuleWorld) {
  const jobs = w.table('Jobs')
  const ctx = { actor: { kind: 'person' as const, id: w.user.id }, user: w.user.id }
  writeFileSync(join(jobs.module.dir, 'scripts', 'answers.js'), LOOK)
  w.world.shape.setDocuments(jobs.id, ['Resume'], ctx)
  await w.post(`/api/tables/${jobs.id}/fields`, { name: 'Form', kind: 'link' })
  w.world.shape.makeTable(
    jobs.module.id,
    'Form answers',
    [
      { name: 'Question', kind: 'text' },
      { name: 'Answer', kind: 'text' },
      {
        name: 'Takes',
        kind: 'choice',
        choices: ['Words', 'A number', 'A file', 'Kept on the site'],
      },
      { name: 'Same as', kind: 'text' },
      { name: 'Job', kind: 'relation', relatesTo: 'Jobs', partOf: true },
    ],
    ctx,
  )
  w.world.shape.makeTable(
    jobs.module.id,
    'My answers',
    [
      { name: 'Question', kind: 'text' },
      { name: 'Answer', kind: 'text' },
    ],
    ctx,
  )
  appendFileSync(join(jobs.module.dir, 'module.yaml'), TABS)
  syncTabs(w.world, jobs.module)
  await keep(w.world, jobs.module, 'workflows/send-an-application.md', WORKFLOW, ctx)
  w.world.db.exec("UPDATE automations SET state = 'on'")
  const job = String(
    (
      await w.post(`/api/tables/${jobs.id}/rows`, {
        values: {
          Title: 'Data analyst',
          Status: 'Shortlisted',
          Form: 'https://jobs.example.com/apply/1',
        },
      })
    ).body.id,
  )
  const add = async (table: string, values: Record<string, unknown>) =>
    String((await w.post(`/api/tables/${w.table(table).id}/rows`, { values })).body.id)
  await add('My answers', { Question: 'Notice period', Answer: 'One month' })
  const pay = await add('Form answers', {
    Question: 'Expected pay',
    Answer: 'Open to discussion',
    Takes: 'A number',
    Job: job,
  })
  const notice = await add('Form answers', {
    Question: 'How soon can you start?',
    Answer: 'One month',
    'Same as': 'Notice period',
    Job: job,
  })
  const r = new AutomationRunner(w.world, () => ({}) as unknown as BrowserEngine, {
    owner: w.user.id,
  })
  const a = automations(w.world, jobs.module.id).find((x) => x.name === NAME)
  if (!a) throw new Error('No workflow.')
  const tasks: string[] = []
  r.give = (_by, task) => tasks.push(task)
  await r.runAutomation(a, { user: w.user.id, turn: null }, {}, { asked: true })
  const tab = (
    (await w.get(`/api/rows/${job}/tabs`)).body as unknown as { id: string; title: string }[]
  ).find((t) => t.title === 'Questions')?.id
  const drawn = async () =>
    (await w.get(`/api/rows/${job}/drawn?tab=${tab}`)).body as unknown as DrawnAnswers
  const type = (row: string, value: string) =>
    w.post(`/api/tables/${w.table('Form answers').id}/rows/${row}`, { field: 'Answer', value })
  const yes = () =>
    w.post(`/api/cards/${waitingOn(w.world, a.id, 'Review', job)[0]?.id}`, { answer: 'Approve' })
  const asDefault = (answer: string) => w.post(`/api/rows/${job}/drawn/default`, { tab, answer })
  const kept = () =>
    w.world.records
      .list(w.table('My answers').id)
      .map((x) => Object.values(x.values).join(': '))
      .sort()
  return { job, pay, notice, drawn, type, yes, asDefault, kept, r, tasks }
}

rule('W21', 'what goes in a form is what the form takes, and what the person looked at', {
  world: [['jobs']],
  timeout: 30_000,
  cases: {
    'their yes waits while an answer is not one the form takes, and goes once it is': async (w) => {
      const g = await given(w)
      const before = await g.drawn()
      const no = await g.yes()
      await g.type(g.pay, '42000')
      const after = await g.drawn()
      const ok = await g.yes()
      return (
        before.waits === 1 &&
        before.items[0]?.row === g.pay && // what holds it back comes first
        /takes a number/.test(before.items[0]?.wrong ?? '') &&
        no.status !== 200 &&
        /Expected pay: It takes a number/.test(JSON.stringify(no.body)) &&
        after.waits === 0 &&
        ok.status === 200
      )
    },
    'an answer is marked as one of their defaults or new, and saved as a default in one press':
      async (w) => {
        const g = await given(w)
        const of = async (row: string) => (await g.drawn()).items.find((i) => i.row === row)
        const was = await of(g.notice)
        await g.type(g.notice, 'Two weeks')
        const changed = await of(g.notice)
        // over the one it was taken from, by its own question
        await g.asDefault(g.notice)
        const saved = await of(g.notice)
        // a question no default holds is added as it was asked
        await g.type(g.pay, '42000')
        const fresh = await of(g.pay)
        await g.asDefault(g.pay)
        return (
          was?.from === 'defaults' &&
          !was.savable &&
          changed?.from === 'changed' &&
          changed.savable &&
          saved?.from === 'defaults' &&
          fresh?.from === 'new' &&
          (await of(g.pay))?.from === 'defaults' &&
          g.kept().join(' | ') === 'Expected pay: 42000 | Notice period: Two weeks'
        )
      },
    'on Home it says what it is, opens the row’s own page, and cleared from there it waits on':
      async (w) => {
        const g = await given(w)
        type On = {
          id: string
          cleared?: boolean
          home?: { one: string; href: string; module: string }
        }
        const card = async () =>
          ((await w.get('/api/stream')).body as unknown as { cards: On[] }).cards.find(
            (c) => c.home,
          )
        const shown = await card()
        await w.post('/api/cards/clear', { ids: [shown?.id] })
        const off = await card()
        await w.post('/api/cards/clear', { ids: [shown?.id], on: false })
        const back = await card()
        await w.post('/api/cards/clear', { ids: [shown?.id] })
        await g.type(g.pay, '42000')
        return (
          shown?.home?.one === 'Data analyst is ready to check' &&
          shown.home.href === `#/row/${g.job}` &&
          !shown.cleared &&
          off?.cleared === true &&
          back?.cleared === false &&
          (await g.yes()).status === 200
        )
      },
    'its page is a flow while the row is theirs to go through, and says which is next': async (
      w,
    ) => {
      const g = await given(w)
      const jobs = w.table('Jobs')
      w.world.shape.setWritten(jobs.id, {
        opens: 'page',
        flow: { steps: ['questions'], while: { Status: ['Shortlisted'] }, no: 'Skip' },
        yours: { Status: ['Shortlisted'] },
      })
      const next = String(
        (
          await w.post(`/api/tables/${jobs.id}/rows`, {
            values: { Title: 'Data engineer', Status: 'Shortlisted' },
          })
        ).body.id,
      )
      const page = async () =>
        (await w.get(`/api/rows/${g.job}`)).body as unknown as Pick<RowPageView, 'flow' | 'turn'>
      const now = await page()
      await w.personSets({ table: 'Jobs', row: g.job, key: null, field: 'Status' }, 'Applied')
      const gone = await page()
      return (
        now.flow?.steps.length === 1 &&
        now.turn?.rows.length === 2 &&
        now.turn.rows[now.turn.at] === g.job &&
        gone.flow === undefined &&
        gone.turn?.at === -1 &&
        gone.turn.rows.join() === next
      )
    },
    'the form is not sent before it has been given the document they looked at': async (w) => {
      const g = await given(w)
      const file = (name: string, kind: string) => {
        const f = w.world.files.take(Buffer.from(`%PDF ${name}`), name, 'application/pdf', {
          actor: { kind: 'system' },
        }).file
        w.world.placeFile(f.hash, g.job, kind, { actor: { kind: 'system' } })
        return f.hash
      }
      const resume = file('Sam Arden.pdf', 'Resume')
      await g.type(g.pay, '42000')
      await g.yes()
      await goOnAnswered(g.r)
      const turn = `task:${g.tasks[0]}:1`
      const a = approvalOf(w.world, turn)
      if (!a) return false
      const held = notGiven(w.world, a, turn)
      const again = notGiven(w.world, a, turn) // a form with no place for it
      const other = `task:${g.tasks[0]}:2`
      giving(w.world, other, resume)
      return (
        /not been given Sam Arden\.pdf/.test(held ?? '') &&
        again === null &&
        notGiven(w.world, a, other) === null
      )
    },
  },
})
