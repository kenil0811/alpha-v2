// Rows worked each on its own (docs/rules.md, W22), on the made-up Job watch kit: a workflow whose agent
// looks into every job that became Shortlisted.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { config } from '../config.ts'
import { keep } from '../modules/keep.ts'
import { AutomationRunner } from '../modules/runs/index.ts'
import { all } from '../world/db.ts'
import { rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

const WORKFLOW = `---
name: Look into it
trigger: { becomes: Shortlisted, in: Jobs }
steps:
  - name: Get ready
    does: Says it is on it.
    on: Jobs
    runs: { script: scripts/ready.js }
  - name: Look
    does: Looks into the job.
    on: Jobs
    wakes: true
  - name: Mark
    does: Marks the job Applied.
    on: Jobs
    runs: { script: scripts/mark.js }
    outcomes:
      - { name: Looked, does: It is done., sets: { Status: Applied } }
---
Looks into each shortlisted job.
`
// notes when it began and ended, to see that no two are at work at once
const READY = `export default async (alpha) => {
  const { row } = alpha.input
  await alpha.rows.land('Jobs', [{ key: String(row.values.Title).toLowerCase(), row: row.id, values: { Source: 'on it' } }])
  return { words: 'Ready.' }
}
`
const MARK = `export default async (alpha) => {
  const ids = [...(alpha.input.handed?.changed ?? [])].filter((r) => r.table === 'Jobs')
  for (const r of ids) {
    if (/broken/i.test(String(r.values.Title))) throw new Error('its page was not there')
    await alpha.rows.land('Jobs', [{ key: String(r.values.Title).toLowerCase(), row: r.id, values: { Status: 'Applied' } }])
  }
  return { words: ids.length + ' marked.' }
}
`

async function given(w: RuleWorld, titles: string[]) {
  const jobs = w.table('Jobs')
  const ctx = { actor: { kind: 'person' as const, id: w.user.id }, user: w.user.id }
  writeFileSync(join(jobs.module.dir, 'scripts', 'ready.js'), READY)
  writeFileSync(join(jobs.module.dir, 'scripts', 'mark.js'), MARK)
  await keep(w.world, jobs.module, 'workflows/look-into-it.md', WORKFLOW, ctx)
  w.world.db.exec(
    "UPDATE automations SET state = CASE name WHEN 'Look into it' THEN 'on' ELSE 'paused' END",
  )
  const ids: string[] = []
  for (const Title of titles)
    ids.push(
      String(
        (await w.post(`/api/tables/${jobs.id}/rows`, { values: { Title, Status: 'Shortlisted' } }))
          .body.id,
      ),
    )
  const tasks: string[] = []
  const r = new AutomationRunner(w.world, () => ({}) as unknown as BrowserEngine, {
    owner: w.user.id,
  })
  r.give = (_by, task) => {
    tasks.push(task)
    w.world.tasks.setState(task, 'doing', { actor: { kind: 'alpha' } })
  }
  const end = (i: number, state: 'done' | 'waiting' = 'done') =>
    w.world.tasks.setState(String(tasks[i]), state, { actor: { kind: 'alpha' } })
  const status = (i: number) => w.value('Jobs', String(ids[i]), 'Status')
  return { ids, tasks, r, end, status }
}
const SIX = ['Baker', 'Clerk', 'Driver', 'Editor', 'Farmer', 'Gardener']
const MOST = config.limits().rows_at_once

rule('W22', 'a workflow that wakes an agent for rows works each on its own, a few side by side', {
  world: [['jobs']],
  timeout: 60_000,
  cases: {
    'as many as there is room for run at once, and each goes on as its own agent is done': async (
      w,
    ) => {
      const g = await given(w, SIX)
      await g.r.runDue()
      await g.r.runDue()
      const first = g.tasks.length
      g.end(1)
      await g.r.runDue()
      const went = g.status(1) === 'Applied' && g.status(0) === 'Shortlisted'
      await g.r.runDue()
      return first === MOST && went && g.tasks.length === MOST + 1
    },
    'one that waits for the person takes no place, and holds up no other': async (w) => {
      const g = await given(w, SIX)
      await g.r.runDue()
      for (let i = 0; i < MOST; i++) g.end(i, 'waiting')
      await g.r.runDue()
      return g.tasks.length === MOST * 2
    },
    'two looks at once start a row once': async (w) => {
      const g = await given(w, ['Baker', 'Clerk'])
      await Promise.all([g.r.runDue(), g.r.runDue(), g.r.runDue()])
      return g.tasks.length === 2
    },
    'one that fails goes again by itself, then asks about that row alone, and the rest go on':
      async (w) => {
        const g = await given(w, ['Broken link', 'Clerk'])
        await g.r.runDue()
        g.end(0)
        g.end(1)
        for (let i = 0; i < 4; i++) await g.r.runDue()
        const asked = w.world.cards.waiting().filter((c) => /did not finish/.test(c.words))
        return (
          g.status(1) === 'Applied' &&
          g.status(0) === 'Shortlisted' &&
          g.tasks.length === 2 && // it goes on from where it stopped: its agent is not woken again
          asked.length === 1 &&
          /on Broken link: .*page was not there/.test(asked[0]?.words ?? '')
        )
      },
    'their scripts are never at work side by side': async (w) => {
      const g = await given(w, SIX.slice(0, 3))
      await g.r.runDue()
      const runs = all<{ started_at: string; ended_at: string }>(
        w.world.db,
        "SELECT started_at, ended_at FROM runs WHERE step = 'Get ready' ORDER BY started_at",
      )
      return (
        runs.length === 3 &&
        runs.every((x, i) => i === 0 || x.started_at >= String(runs[i - 1]?.ended_at))
      )
    },
    'a row that left the state while it waited its turn is passed by': async (w) => {
      const g = await given(w, SIX)
      await g.r.runDue()
      await w.personSets(
        { table: 'Jobs', row: String(g.ids[MOST]), key: null, field: 'Status' },
        'Not a fit',
      )
      g.end(0)
      g.end(1)
      for (let i = 0; i < 3; i++) await g.r.runDue()
      const on = all<{ row: string }>(
        w.world.db,
        "SELECT json_extract(data, '$.alone') AS row FROM runs WHERE parent IS NULL AND data LIKE '%alone%'",
      ).map((x) => x.row)
      return !on.includes(String(g.ids[MOST])) && on.includes(String(g.ids[MOST + 1]))
    },
  },
})
