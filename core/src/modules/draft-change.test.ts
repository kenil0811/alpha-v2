// A change's copy and the module it was made from: a copy brought back with one file changed
// leaves every table, list and setting of the module as it was, and a table the copy did not touch
// is never shaped again.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { RuleWorld } from '../rules/world.ts'
import { draftDir } from './build-draft.ts'
import { applyChange, changeBase, changeSummary, stageChange } from './draft-change.ts'

let w: RuleWorld
beforeEach(async () => {
  w = await RuleWorld.open(['jobs'])
})
afterEach(async () => {
  await w.close()
})

// Every table of the module as the world holds it, its lists with it.
const shapeOf = (moduleId: string) =>
  JSON.stringify(
    w.world.shape.tables(moduleId).map((t) => [t, w.world.views.list(t.id).map((v) => v.name)]),
  )

it('brings back a copy with one file changed and leaves the tables as they were', async () => {
  const jobs = w.table('Jobs').module
  const task = 'k_change'
  const dir = stageChange(w.world, task, jobs)
  const base = changeBase(w.world, task)
  const before = shapeOf(jobs.id)
  expect(existsSync(join(dir, 'workflows', 'find-jobs.md'))).toBe(true)
  expect(Object.keys(base?.flows ?? {}).sort()).toEqual([
    'workflows/find-jobs.md',
    'workflows/prepare-an-application.md',
  ])
  // nothing changed yet: nothing to say
  expect(changeSummary(w.world, task)?.changes).toEqual([])
  writeFileSync(join(dir, 'NOTES.md'), '# Job watch\n\nRewritten by its build.\n')
  const out = await applyChange(w.world, task, {
    actor: { kind: 'person', id: w.user.id },
    user: w.user.id,
  })
  expect(out.flows).toEqual([])
  expect(out.kept).toEqual([])
  expect(readFileSync(join(jobs.dir, 'NOTES.md'), 'utf8')).toMatch(/Rewritten by its build/)
  expect(shapeOf(jobs.id)).toBe(before)
  expect(draftDir(w.world, task)).toBe(dir)
})

it('names a workflow whose step’s code changed, and no other', async () => {
  const jobs = w.table('Jobs').module
  const task = 'k_code'
  const dir = stageChange(w.world, task, jobs)
  const rank = join(dir, 'scripts', 'rank.js')
  writeFileSync(rank, `${readFileSync(rank, 'utf8')}\n// ranked another way\n`)
  const said = changeSummary(w.world, task)?.changes ?? []
  expect(said.some((c) => /^Find jobs changes/.test(c))).toBe(true)
  const out = await applyChange(w.world, task, {
    actor: { kind: 'person', id: w.user.id },
    user: w.user.id,
  })
  expect(out.flows).toContain('workflows/find-jobs.md')
  expect(out.fresh).toEqual([])
})
