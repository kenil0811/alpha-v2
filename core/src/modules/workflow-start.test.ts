// A workflow's start changed in place (the workflows design, step 4, call 9): its file's trigger
// alone written anew, kept by the person, the file the firm's own after.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { WorkflowView } from '../api/workflow-types.ts'
import { RuleWorld } from '../rules/world.ts'
import { run } from '../world/db.ts'
import { automations, setAutomationState } from './automations.ts'
import { yours } from './kits/yours.ts'

describe("a workflow's start, changed where it shows", () => {
  let w: RuleWorld
  beforeEach(async () => {
    w = await RuleWorld.open(['jobs'])
  })
  afterEach(() => w.close())

  const findJobs = () => {
    const module = w.table('Jobs').module
    const a = automations(w.world, module.id).find((x) => x.name === 'Find jobs')
    if (!a) throw new Error('Job watch has no Find jobs.')
    return { module, a, file: join(module.dir, a.file) }
  }

  it('writes its trigger alone, as the person, and the file is theirs after', async () => {
    const { module, a, file } = findJobs()
    const was = readFileSync(file, 'utf8')
    const r = await w.post(`/api/automations/${a.id}/change`, {
      when: { every: 'weekday', at: '06:30' },
    })
    expect(r.status).toBe(200)
    expect(r.body.when).toBe('every weekday at 06:30')
    const now = readFileSync(file, 'utf8')
    const changed = now.split('\n').filter((l, i) => l !== was.split('\n')[i])
    expect(changed).toEqual(["trigger: { every: weekday, at: '06:30' }"])
    expect(findJobs().a.trigger).toEqual({ every: 'weekday', at: '06:30' })
    const view = (await w.get(`/api/workflows/${a.id}`)).body as unknown as WorkflowView
    expect(view.when).toBe('every weekday at 06:30')
    expect(view.every).toEqual({ every: 'weekday', at: '06:30' })
    expect(yours(w.world, module.id).files).toContainEqual({
      path: 'workflows/find-jobs.md',
      state: 'changed',
    })
    const kept = w.world.lines({ kinds: ['kept'] }).at(-1)
    expect(kept?.actor).toEqual({ kind: 'person', id: w.user.id })
  })

  it('is refused for its name or what it does, and for a time Alpha does not read', async () => {
    const { a, file } = findJobs()
    const was = readFileSync(file, 'utf8')
    const named = await w.post(`/api/automations/${a.id}/change`, {
      name: 'Find work',
      when: { every: 'day', at: '06:00' },
    })
    expect(named.status).toBe(409)
    expect(String(named.body.problem)).toMatch(/by asking Alpha/)
    const odd = await w.post(`/api/automations/${a.id}/change`, { when: { cron: 'not a cron' } })
    expect(odd.status).not.toBe(200)
    expect(readFileSync(file, 'utf8')).toBe(was)
  })

  it('says no next run while a run of it is at work: the clock is judged once it ends', async () => {
    const { a } = findJobs()
    setAutomationState(w.world, a.id, 'on', w.user.id)
    const next = async () =>
      ((await w.get(`/api/workflows/${a.id}`)).body as unknown as WorkflowView).next
    expect(await next()).not.toBeNull()
    run(
      w.world.db,
      "INSERT INTO runs (id, automation_id, module_id, started_at, state) VALUES ('n_at_work', ?, ?, ?, 'running')",
      a.id,
      a.module,
      new Date().toISOString(),
    )
    expect(await next()).toBeNull()
  })

  it('is shown whatever its script gave back, a count called rows too', async () => {
    const { a } = findJobs()
    run(
      w.world.db,
      `INSERT INTO runs (id, automation_id, module_id, started_at, ended_at, state, words, data)
       VALUES ('n_count', ?, ?, ?, ?, 'ok', 'Made 1.', '{"rows":1,"made":1}')`,
      a.id,
      a.module,
      new Date().toISOString(),
      new Date().toISOString(),
    )
    const view = await w.get(`/api/workflows/${a.id}`)
    expect(view.status).toBe(200)
    const steps = (view.body as unknown as WorkflowView).steps
    expect(steps.every((s) => !s.last?.list)).toBe(true)
    for (const path of ['/api/workflows', '/api/syncs'])
      expect((await w.get(path)).status).toBe(200)
  })
})
