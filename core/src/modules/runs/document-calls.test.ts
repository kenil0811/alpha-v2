// A script's PDF from LaTeX, put on a row (kit API 7): the newest of its kind alone on the row, and
// never on a row of another module. The engine is here only where a journey fetched it.
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { doclingEnv } from '@alpha/connector-files'
import type { BrowserEngine } from '@alpha/connector-sdk'
import { describe, expect, it } from 'vitest'
import { keepEngineIn } from '../../files/latex.ts'
import { RuleWorld } from '../../rules/world.ts'
import { AutomationRunner } from './index.ts'

const ENVS = join(import.meta.dirname, '..', '..', '..', '..', '.data', 'envs')
const here = existsSync(join(ENVS, 'tectonic', 'cache', 'bundles'))

const MAKE = `export default async (alpha) => {
  const { table, row, words } = alpha.input
  const latex = '\\\\documentclass{article}\\\\begin{document}' + words + '\\\\end{document}'
  const made = await alpha.documents.make({ name: 'Resume', latex, table, row, kind: 'Resume' })
  return { words: made.name + ', ' + made.pages + ' pages' }
}
`

describe('a script that makes a PDF', () => {
  it.runIf(here)(
    'puts it on the row, the one before it of that kind off',
    async () => {
      keepEngineIn(ENVS)
      const w = await RuleWorld.open(['jobs'])
      try {
        const m = w.table('Jobs').module
        writeFileSync(join(m.dir, 'scripts', 'make.js'), MAKE)
        const r = new AutomationRunner(w.world, () => ({}) as unknown as BrowserEngine, {
          owner: w.user.id,
        })
        const add = async (table: string, values: object) =>
          String((await w.post(`/api/tables/${w.table(table).id}/rows`, { values })).body.id)
        const job = await add('Jobs', { Title: 'Data analyst' })
        const make = (words: string, table = 'Jobs', row = job) =>
          r.runScript(m, 'scripts/make.js', { table, row, words }, 'Find jobs', null)
        expect((await make('First')).words).toMatch(/Resume\.pdf, 1 pages/)
        expect((await make('One\\newpage Two')).words).toMatch(/, 2 pages/)
        // a world of its own (a try, a module's check) fetches no reader of its own: some gigabytes
        expect(existsSync(join(w.world.paths.envs, 'docling'))).toBe(false)
        expect((await make('Second')).state).toBe('ok')
        const on = w.world.rowFiles(job)
        expect(on.map((f) => [f.file.name, f.kind, f.file.mime])).toEqual([
          ['Resume.pdf', 'Resume', 'application/pdf'],
        ])
        const other = await add('Suppliers', { Name: 'Mill Lane Flour' })
        expect((await make('Third', 'Suppliers', other)).words).toMatch(/Suppliers/)
        expect(w.world.rowFiles(other)).toEqual([])
        expect((await make('\\badcommand')).words).toMatch(/The LaTeX has a fault: line 1/)
      } finally {
        await w.close()
      }
    },
    60_000,
  )

  it('reads a PDF with the one copy of the readers this process keeps, never one for each world', async () => {
    const kept = mkdtempSync(join(tmpdir(), 'alpha-readers-'))
    try {
      mkdirSync(join(kept, 'docling'), { recursive: true })
      writeFileSync(join(kept, 'docling', '.ready'), '')
      keepEngineIn(kept)
      expect(await doclingEnv('/a/world/of/its/own')).toBe(join(kept, 'docling', 'bin', 'python'))
    } finally {
      keepEngineIn(ENVS)
      rmSync(kept, { recursive: true, force: true })
    }
  })
})
