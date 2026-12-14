// A build's first real rows, compared with their pages before it ends (the job search plan, 13 Dec),
// on the made-up Job watch kit whose source step reads made-up pages.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { describe, expect, it } from 'vitest'
import { RuleWorld } from '../rules/world.ts'
import { BUILD_TITLE } from '../world/tasks/types.ts'
import { automations } from './automations.ts'
import { keepCompared, looksDue, lookWords, owedLook } from './first-look.ts'
import { AutomationRunner } from './runs/index.ts'
import { wakeLooks } from './runs/waits.ts'

const PAGES = `export default async (alpha) => {
  const row = alpha.input.row
  const titles = String(row.values.Lists ?? '').split(',').map((t) => t.trim()).filter(Boolean)
  await alpha.rows.land('Jobs', titles.map((t, i) => ({
    key: t.toLowerCase(),
    url: 'https://jobs.example.com/' + i,
    values: { Title: t, Source: row.name },
  })))
  return { words: titles.length + ' jobs listed.' }
}
`

async function built(w: RuleWorld) {
  const m = w.table('Jobs').module
  const person = { actor: { kind: 'person' as const, id: w.user.id }, user: w.user.id }
  const task = w.world.tasks.add(
    { title: `${BUILD_TITLE}Job watch`, owner: { kind: 'alpha', id: null } },
    person,
  )
  // its Turn it on, as the draft's putting in journals it
  w.world.line({
    actor: person.actor,
    kind: 'built',
    words: 'Job watch is in.',
    data: { module: m.id, build: task.id },
    user: w.user.id,
    module: m.id,
  })
  return { task: task.id, module: m }
}

const run = async (w: RuleWorld, r: AutomationRunner) => {
  const a = automations(w.world, w.table('Jobs').module.id).find((x) => x.name === 'Find jobs')
  if (!a) throw new Error('No Find jobs.')
  return r.runAutomation(a, { user: w.user.id, turn: null }, {}, { asked: true })
}

describe('the first real rows of a build', () => {
  it('are put to its builder, a few, until it says how each compared with its page', async () => {
    const w = await RuleWorld.open(['jobs'])
    try {
      const b = await built(w)
      // nothing read yet, and a module that reads nothing outside Alpha: nothing to compare
      expect(owedLook(w.world, b.task)).toBeNull()
      writeFileSync(join(b.module.dir, 'scripts', 'source.js'), PAGES)
      await w.post(`/api/tables/${w.table('Sources').id}/rows`, {
        values: { Name: 'Made-up board', Kind: 'Board', Lists: 'A, B, C, D, E, F, G' },
      })
      const woken: string[] = []
      const r = new AutomationRunner(w.world, () => ({}) as unknown as BrowserEngine, {
        owner: w.user.id,
      })
      r.give = (_by, task) => woken.push(task)
      await run(w, r)
      const owed = owedLook(w.world, b.task)
      if (!owed || owed === 'waiting') throw new Error('No rows owed.')
      expect(owed.rows).toHaveLength(5)
      expect(owed.rows[0]?.url).toMatch(/^https:\/\/jobs\.example\.com\//)
      expect(lookWords(owed)).toMatch(/action compared/)
      // the builder is woken once for rows that came
      expect(woken).toEqual([b.task])
      wakeLooks(r, b.module.id)
      expect(woken).toEqual([b.task])
      expect(looksDue(w.world, b.module.id)).toEqual([])
      // every row is said, by its id
      const by = { actor: { kind: 'alpha' as const, id: 'builder' }, user: w.user.id }
      expect(() => keepCompared(w.world, owed, [{ row: owed.rows[0]?.id ?? '' }], by)).toThrow(
        /not said/,
      )
      const said = keepCompared(
        w.world,
        owed,
        owed.rows.map((x, i) =>
          i === 0
            ? { row: x.id, wrong: [{ field: 'Source', page_says: 'Acme board' }] }
            : { row: x.id },
        ),
        by,
      )
      expect(said).toMatch(/mend/)
      expect(owedLook(w.world, b.task)).toBeNull()
    } finally {
      await w.close()
    }
  })
})
