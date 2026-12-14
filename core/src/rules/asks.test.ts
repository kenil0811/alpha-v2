// A workflow's step that asks the person (docs/rules.md, W17), on the made-up Job watch kit: the
// answers for a shortlisted job are written, put to the person, and sent only once they approve.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { approvalOf, covers, keepSent } from '../engine/approved.ts'
import { fillingOf, holds, refusesFilling, sends } from '../engine/filling.ts'
import { browseTools } from '../engine/tools/browse.ts'
import type { Tooling } from '../engine/tools/common.ts'
import { automations } from '../modules/automations.ts'
import { keep } from '../modules/keep.ts'
import { askedOf, goOnAnswered, sentIn, waitingOn } from '../modules/runs/asks.ts'
import { AutomationRunner } from '../modules/runs/index.ts'
import { all } from '../world/db.ts'
import { rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

const NAME = 'Prepare an application'
const WORKFLOW = `---
name: ${NAME}
trigger: { becomes: Shortlisted, in: Jobs }
steps:
  - name: Write the answers
    does: Writes the answers for each shortlisted job.
    on: Jobs
    runs: { script: scripts/answers.js }
  - name: Review
    does: Shows you the answers.
    on: Jobs
    asks: { shows: [Source], yes: Approve, no: Not for me, change: Write the answers }
    outcomes:
      - { name: Not for me, does: The job goes no further., sets: { Status: Not a fit } }
  - name: Submit
    does: Sends what you approved.
    on: Jobs
    runs: { script: scripts/submit.js }
    outcomes:
      - { name: Sent, does: The job is marked Applied., sets: { Status: Applied } }
---
Prepares an application for each shortlisted job and sends it once you approve.
`
const ANSWERS = `export default async (alpha) => {
  const row = alpha.input.row ?? alpha.input.handed.changed[0]
  if (/broken/i.test(String(row.values.Title))) throw new Error('its form did not open')
  await alpha.rows.land('Jobs', [{ key: String(row.values.Title).toLowerCase(), row: row.id, values: { Source: alpha.input.change ? 'Answers, ' + alpha.input.change : 'Answers' } }])
  return { words: 'Written.' }
}
`
const SUBMIT = `export default async (alpha) => {
  const rows = alpha.input.approved
  await alpha.rows.land('Applications', rows.map((r) => ({ key: r.id, values: { Job: r.values.Title } })))
  await alpha.rows.land('Jobs', rows.map((r) => ({ key: String(r.values.Title).toLowerCase(), row: r.id, values: { Status: 'Applied' } })))
  return { words: rows.length + ' sent.' }
}
`

const runnerIn = (w: RuleWorld) =>
  new AutomationRunner(w.world, () => ({}) as unknown as BrowserEngine, { owner: w.user.id })

async function given(w: RuleWorld, titles: string[]) {
  const m = w.table('Jobs').module
  writeFileSync(join(m.dir, 'scripts', 'answers.js'), ANSWERS)
  writeFileSync(join(m.dir, 'scripts', 'submit.js'), SUBMIT)
  await keep(w.world, m, 'workflows/prepare-an-application.md', WORKFLOW, {
    actor: { kind: 'person', id: w.user.id },
    user: w.user.id,
  })
  w.world.db.exec("UPDATE automations SET state = 'on'")
  const ids: string[] = []
  for (const t of titles) ids.push(await shortlisted(w, t))
  return ids
}

// A job the person shortlists by hand.
async function shortlisted(w: RuleWorld, title: string): Promise<string> {
  const r = await w.post(`/api/tables/${w.table('Jobs').id}/rows`, {
    values: { Title: title, Status: 'Shortlisted' },
  })
  if (r.status !== 200) throw new Error(JSON.stringify(r.body))
  return String(r.body.id)
}

const prepare = (w: RuleWorld) => {
  const a = automations(w.world, w.table('Jobs').module.id).find((x) => x.name === NAME)
  if (!a) throw new Error('No workflow.')
  return a
}
const run = (r: AutomationRunner, w: RuleWorld) =>
  r.runAutomation(prepare(w), { user: w.user.id, turn: null }, {}, { asked: true })

const cardOf = (w: RuleWorld, row: string) => waitingOn(w.world, prepare(w).id, 'Review', row)[0]
async function answers(w: RuleWorld, r: AutomationRunner, row: string, words: string) {
  const c = cardOf(w, row)
  if (!c) throw new Error('No card waits.')
  w.world.cards.answer(c.id, words, { kind: 'person', id: w.user.id })
  await goOnAnswered(r)
}
const sent = (w: RuleWorld) =>
  w.world.records
    .list(w.table('Applications').id)
    .map((r) => String(w.value('Applications', r.id, 'Job')))
    .sort()
    .join()
const running = (w: RuleWorld) =>
  all(w.world.db, "SELECT 1 FROM runs WHERE state = 'running'").length

rule('W17', 'a step that asks puts each row to the person, and only their yes takes it on', {
  world: [['jobs']],
  timeout: 30_000,
  cases: {
    'each row waits on a card of its own, on no run, and Approve takes that one alone on': async (
      w,
    ) => {
      const [one, two] = (await given(w, ['Data analyst', 'Office manager'])) as [string, string]
      const r = runnerIn(w)
      const out = await run(r, w)
      const asked = cardOf(w, one)
      const waiting =
        out.state === 'ok' &&
        running(w) === 0 &&
        sent(w) === '' &&
        asked?.words === 'Data analyst' &&
        /\*\*Source\*\*\s+Answers/.test(asked.detail ?? '') &&
        !!cardOf(w, two)
      await answers(w, r, one, 'Approve')
      return (
        waiting &&
        sent(w) === 'Data analyst' &&
        w.value('Jobs', one, 'Status') === 'Applied' &&
        w.value('Jobs', two, 'Status') === 'Shortlisted' &&
        !!cardOf(w, two)
      )
    },
    'their words take it back to the step that made it, handed the words, and to them again':
      async (w) => {
        const [one] = (await given(w, ['Data analyst'])) as [string]
        const r = runnerIn(w)
        await run(r, w)
        await answers(w, r, one, 'say I can start in March')
        const again = cardOf(w, one)
        const back = sent(w) === '' && /say I can start in March/.test(again?.detail ?? '')
        await answers(w, r, one, 'Approve')
        return back && sent(w) === 'Data analyst'
      },
    'turned down, it goes no further and is left as its outcome says': async (w) => {
      const [one] = (await given(w, ['Data analyst'])) as [string]
      const r = runnerIn(w)
      await run(r, w)
      await answers(w, r, one, 'Not for me')
      return sent(w) === '' && w.value('Jobs', one, 'Status') === 'Not a fit' && !cardOf(w, one)
    },
    'a row that reaches the state while others wait is taken up, and one that failed is not asked about':
      async (w) => {
        const [one] = (await given(w, ['Data analyst'])) as [string]
        const r = runnerIn(w)
        await run(r, w)
        const later = await shortlisted(w, 'Data engineer')
        const broken = await shortlisted(w, 'Broken form')
        const a = prepare(w)
        const due = r.isDue(a, Date.now()) === true
        await run(r, w)
        // the first is answered after the workflow ran again: it still goes on, and takes nothing
        // else with it
        await answers(w, r, one, 'Approve')
        return due && !!cardOf(w, later) && !cardOf(w, broken) && sent(w) === 'Data analyst'
      },
    'a try asks nobody and goes on as if approved, the rows handed on the same way': async (w) => {
      await given(w, ['Data analyst', 'Office manager'])
      class Trying extends AutomationRunner {
        override readonly wakesNobody = true
      }
      const out = await run(
        new Trying(w.world, () => ({}) as unknown as BrowserEngine, { owner: w.user.id }),
        w,
      )
      return (
        out.state === 'ok' &&
        /goes on as if each was answered Approve/.test(out.words) &&
        w.world.cards.waiting().length === 0 &&
        sent(w) === 'Data analyst,Office manager'
      )
    },
    'a step that asks beside a script, first, or going back to a step that is not there is refused':
      async (w) => {
        const m = w.table('Jobs').module
        const said = (text: string) =>
          keep(w.world, m, 'workflows/odd.md', text, {
            actor: { kind: 'alpha' },
            user: w.user.id,
          }).then(
            () => '',
            (err: Error) => err.message,
          )
        await given(w, [])
        const both = await said(
          WORKFLOW.replace(`name: ${NAME}`, 'name: Odd').replace(
            '    asks:',
            '    runs: { script: scripts/answers.js }\n    asks:',
          ),
        )
        const gone = await said(
          WORKFLOW.replace(`name: ${NAME}`, 'name: Odd').replace(
            'change: Write the answers',
            'change: Draft them',
          ),
        )
        const field = await said(
          WORKFLOW.replace(`name: ${NAME}`, 'name: Odd').replace(
            'shows: [Source]',
            'shows: [Resume]',
          ),
        )
        return (
          /does only that/.test(both) &&
          /is a step before it/.test(gone) &&
          /shows the person Resume/.test(field)
        )
      },
  },
})

// The same workflow, its last step an agent's: it fills in the job's form and sends it.
const SENT_BY_AGENT = WORKFLOW.replace('runs: { script: scripts/submit.js }', 'wakes: true')

rule(
  'W18',
  'the yes at a step that asks is their yes to sending what they saw, there and only that',
  {
    world: [['jobs']],
    timeout: 30_000,
    cases: {
      'it holds on the sites the card names, for what they saw, once they approve': async (w) => {
        const [one] = (await given(w, ['Data analyst'])) as [string]
        const jobs = w.table('Jobs')
        await w.post(`/api/tables/${jobs.id}/fields`, { name: 'Form', kind: 'link' })
        await w.personSets(
          { table: 'Jobs', row: one, key: null, field: 'Form' },
          'https://jobs.example.com/apply/1',
        )
        await keep(w.world, jobs.module, 'workflows/prepare-an-application.md', SENT_BY_AGENT, {
          actor: { kind: 'person', id: w.user.id },
          user: w.user.id,
        })
        w.world.db.exec("UPDATE automations SET state = 'on'")
        const tasks: string[] = []
        const r = runnerIn(w)
        r.give = (_by, task) => tasks.push(task)
        await run(r, w)
        const card = cardOf(w, one)
        const named = /send it on jobs\.example\.com as you/.test(card?.detail ?? '')
        await answers(w, r, one, 'Approve')
        const turn = `task:${tasks[0]}:1`
        const a = approvalOf(w.world, turn)
        if (!a) return false
        const pdf = w.world.files.take(Buffer.from('%PDF-1'), 'Resume.pdf', 'application/pdf', {
          actor: { kind: 'system' },
        }).file
        const other = w.world.files.take(Buffer.from('%PDF-2'), 'Payslip.pdf', 'application/pdf', {
          actor: { kind: 'system' },
        }).file
        w.world.placeFile(pdf.hash, one, null, { actor: { kind: 'system' } })
        const on = (host: string, input: object, kind: 'act' | 'each' = 'act') =>
          covers(w.world, a, { host, kind }, input as Record<string, unknown>)
        const here = 'jobs.example.com'
        const picture = w.world.files.keepPicture(Buffer.from('a picture'))
        keepSent(w.world, turn, { site: here }, picture)
        return (
          named &&
          on(here, { action: 'type', text: 'Answers' }) &&
          !on(here, { action: 'type', text: 'I can start on Monday' }) &&
          !on('mail.example.org', { action: 'type', text: 'Answers' }) &&
          on(here, { action: 'upload', file: 'Resume.pdf' }) &&
          !on(here, { action: 'upload', file: other.hash }) &&
          on(here, { action: 'click', n: 4 }) &&
          !on(here, { action: 'click', n: 4 }, 'each') &&
          approvalOf(w.world, 'task:t_other:1') === null &&
          w.world.rowFiles(one).some((f) => f.file.name === 'Sent on jobs.example.com.jpg') &&
          sentIn(w.world, tasks[0] ?? '', [{ id: one } as never]).length === 1 &&
          sentIn(w.world, 't_other', [{ id: one } as never]).length === 0
        )
      },
      'words of what to change are no approval': async (w) => {
        const [one] = (await given(w, ['Data analyst'])) as [string]
        const text = SENT_BY_AGENT.replace('runs: { script: scripts/answers.js }', 'wakes: true')
        const r = runnerIn(w)
        await run(r, w)
        await keep(w.world, w.table('Jobs').module, 'workflows/prepare-an-application.md', text, {
          actor: { kind: 'person', id: w.user.id },
          user: w.user.id,
        })
        w.world.db.exec("UPDATE automations SET state = 'on'")
        const tasks: string[] = []
        r.give = (_by, task) => tasks.push(task)
        await answers(w, r, one, 'say it shorter')
        return tasks.length === 1 && approvalOf(w.world, `task:${tasks[0]}:1`) === null
      },
    },
  },
)

// A question a step asks (fills): the row of it here is a job, its answer the job's Source.
const QUESTION = `---
name: ${NAME}
trigger: { becomes: Shortlisted, in: Jobs }
steps:
  - name: Look again
    does: Looks for the answer once more.
    on: Jobs
    runs: { script: scripts/look.js }
  - name: Questions
    does: Each question is asked once.
    on: Jobs
    asks: { shows: [Status], fills: Source, yes: Answered }
  - name: Take the answer
    does: Puts the answer where it was needed.
    on: Jobs
    runs: { script: scripts/submit.js }
---
Asks what only the person knows.
`
async function questions(w: RuleWorld, titles: string[]): Promise<string[]> {
  const ids = await given(w, titles)
  const m = w.table('Jobs').module
  writeFileSync(
    join(m.dir, 'scripts', 'look.js'),
    "export default async () => ({ words: 'Only they know.' })\n",
  )
  await keep(w.world, m, 'workflows/prepare-an-application.md', QUESTION, {
    actor: { kind: 'person', id: w.user.id },
    user: w.user.id,
  })
  w.world.db.exec("UPDATE automations SET state = 'on'")
  return ids
}

rule('W20', 'a question a step asks is asked once, and its answer goes on its row as theirs', {
  world: [['jobs']],
  timeout: 30_000,
  cases: {
    'their words are the answer, kept on the row, and that row alone goes on': async (w) => {
      const [one, two] = (await questions(w, ['Notice period?', 'Pay?'])) as [string, string]
      const r = runnerIn(w)
      await run(r, w)
      const asked = waitingOn(w.world, prepare(w).id, 'Questions')
      const card = asked.find((c) => askedOf(c)?.row === one)
      if (asked.length !== 2 || !card) return false
      w.world.cards.answer(card.id, '2 months', { kind: 'person', id: w.user.id })
      await goOnAnswered(r)
      const by = w.world.records.get(one)?.record.provenance.source
      return (
        w.value('Jobs', one, 'Source') === '2 months' &&
        by?.kind === 'stated' &&
        (w.value('Jobs', two, 'Source') ?? null) === null &&
        sent(w) === 'Notice period?' &&
        waitingOn(w.world, prepare(w).id, 'Questions').length === 1
      )
    },
    'once its row has left the state it was asked about in, its card goes': async (w) => {
      const [one, two] = (await questions(w, ['Notice period?', 'Pay?'])) as [string, string]
      const r = runnerIn(w)
      await run(r, w)
      await w.personSets({ table: 'Jobs', row: one, key: null, field: 'Status' }, 'Not a fit')
      await goOnAnswered(r)
      const left = waitingOn(w.world, prepare(w).id, 'Questions').map((c) => askedOf(c)?.row)
      return left.join() === two && sent(w) === ''
    },
    'typed on its row in the table, it is the same answer': async (w) => {
      const [one] = (await questions(w, ['Notice period?'])) as [string]
      const r = runnerIn(w)
      await run(r, w)
      await w.personSets({ table: 'Jobs', row: one, key: null, field: 'Source' }, '1 month')
      await goOnAnswered(r)
      return (
        sent(w) === 'Notice period?' &&
        waitingOn(w.world, prepare(w).id, 'Questions').length === 0 &&
        w.value('Jobs', one, 'Source') === '1 month'
      )
    },
  },
})

const READS_FORM = SENT_BY_AGENT.replace(
  / {2}- name: Review[\s\S]*?(?= {2}- name: Submit)/,
  '',
).replace('    wakes: true\n', '    wakes: true\n    reads_form: true\n')

rule('W19', 'a step that reads a form fills in only what the row holds, and never sends it', {
  world: [['jobs']],
  timeout: 30_000,
  cases: {
    'its agent works one row a task, types what stands on the row, and what sends is refused':
      async (w) => {
        const ids = await given(w, ['Data analyst', 'Data engineer'])
        const jobs = w.table('Jobs')
        await w.post(`/api/tables/${jobs.id}/fields`, { name: 'Form', kind: 'link' })
        for (const row of ids)
          await w.personSets(
            { table: 'Jobs', row, key: null, field: 'Form' },
            'https://jobs.example.com/apply/1',
          )
        await keep(w.world, jobs.module, 'workflows/prepare-an-application.md', READS_FORM, {
          actor: { kind: 'person', id: w.user.id },
          user: w.user.id,
        })
        w.world.db.exec("UPDATE automations SET state = 'on'")
        const tasks: string[] = []
        const r = runnerIn(w)
        r.give = (_by, task) => tasks.push(task)
        await run(r, w)
        const row = fillingOf(w.world, `task:${tasks[0]}:1`)
        // a task for each row, side by side, and never one for two
        const other = fillingOf(w.world, `task:${tasks[1]}:1`)
        if (tasks.length !== 2 || !row || !other || row === other || !ids.includes(row))
          return false
        const on = (host: string, button: object = {}) =>
          ({
            url: () => `https://${host}/apply/1`,
            getByRef: () => ({
              evaluate: async () => ({
                words: '',
                submits: false,
                within: 'form',
                boxes: 3,
                ...button,
              }),
            }),
          }) as unknown as Parameters<typeof refusesFilling>[1]
        const may = async (page: ReturnType<typeof on>, input: Record<string, unknown>) =>
          (await refusesFilling(w.world, page, row, input)) === null
        const here = on('jobs.example.com')
        // a puzzle or a code is said on the row: no card asks them onto the page, holding up the rest
        const cards = w.world.cards.waiting().length
        const browse = browseTools({
          world: w.world,
          here: { current: { turn: `task:${tasks[0]}:1`, user: w.user } },
          hands: { browser: () => ({ as: () => ({}) }) },
          ctx: () => ({ actor: { kind: 'alpha' } }),
        } as unknown as Tooling)[0]
        const said = JSON.stringify(
          await browse?.handler({ action: 'hand_over', words: 'It wants a code.' }),
        )
        if (!/nobody is asked onto the page/.test(said) || w.world.cards.waiting().length !== cards)
          return false
        return (
          (await may(here, { action: 'type', n: 2, text: 'Answers' })) &&
          !(await may(here, { action: 'type', n: 2, text: 'I can start on Monday' })) &&
          !(await may(here, { action: 'type', n: 2, text: 'Answers', enter: true })) &&
          !(await may(here, { action: 'key', keys: 'Enter' })) &&
          !(await may(on('mail.example.org'), { action: 'type', n: 2, text: 'Answers' })) &&
          !(await may(here, { action: 'upload', n: 3, file: 'Payslip.pdf' })) &&
          (await may(on('jobs.example.com', { words: 'Next', submits: true }), {
            action: 'click',
            n: 4,
          })) &&
          !(await may(on('jobs.example.com', { words: 'Submit application' }), {
            action: 'click',
            n: 4,
          })) &&
          !(await may(here, { action: 'click', x: 10, y: 20 }))
        )
      },
    'a button sends by its word, or where the page has it submit and it does not only go on':
      async () => {
        const b = (words: string, submits = false, within: 'form' | 'page' = 'form', boxes = 2) =>
          sends({ words, submits, within, boxes })
        return (
          b('Submit application') &&
          b('Submit application', false, 'page') &&
          b('Apply', false) &&
          !b('Easy Apply', false, 'page') &&
          b('Absenden', true) &&
          !b('Review', true) &&
          !b('Save and continue', true) &&
          !b('Submit a question', false, 'page', 0) &&
          holds('full name: sam arden', 'Sam Arden') &&
          !holds('full name: sam arden', ' ')
        )
      },
  },
})
