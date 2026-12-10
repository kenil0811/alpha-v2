// The checks on a state: a job picked up and then moved on (Shortlisted, then Applied) was
// shortlisted all the same, and a check that reads every row that came to it counts it.
import { expect, it } from 'vitest'
import { RuleWorld } from '../rules/world.ts'
import { workflowCheck } from './workflow-checks.ts'

it('counts a row that came to a state and was moved on', async () => {
  const w = await RuleWorld.open(['jobs'])
  try {
    const add = async (table: string, values: Record<string, unknown>) =>
      String((await w.post(`/api/tables/${w.table(table).id}/rows`, { values })).body.id)
    const check = (c: object) => workflowCheck(c, w.world)?.ok
    const pickedUp = { picked_up: { state: 'Shortlisted', by: 'appl' } }
    w.world.shape.addFields(
      w.table('Applications').id,
      [{ name: 'For', kind: 'relation', relatesTo: w.table('Jobs').id }],
      { actor: { kind: 'system' }, user: w.user.id },
    )
    const job = await add('Jobs', { Title: 'Data analyst', Status: 'Shortlisted' })
    await w.personSets({ table: 'Jobs', row: job, key: null, field: 'Status' }, 'Applied')

    expect(check({ in_state: { state: 'Shortlisted', at_least: 1 } })).toBe(false)
    expect(check({ in_state: { state: 'Shortlisted', ever: true, at_least: 1 } })).toBe(true)
    // moved on with nothing pointing at it: not picked up
    expect(check(pickedUp)).toBe(false)
    await add('Applications', { Job: 'Data analyst', For: job })
    expect(check(pickedUp)).toBe(true)
  } finally {
    await w.close()
  }
})
