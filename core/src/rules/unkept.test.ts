// A turn never ends with a module's file written and not kept (docs/rules.md, D20): what it wrote
// in a module's places with the shell or the file tools is listed when the turn would end, and the
// turn goes on until each is kept or removed.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { keep } from '../modules/keep.ts'
import { unkeptSince } from '../modules/unkept.ts'
import { rule } from './rule.ts'

const PAGE = `<title>Suppliers</title>
<script>alpha.page(async () => [{ heading: 'Suppliers' }])</script>
`

rule('D20', 'a turn never ends with a module’s file written and not kept', {
  cases: {
    'a page written with the shell is listed until it is kept': async (w) => {
      const bakery = w.world.shape.module('Bakery')
      if (!bakery) throw new Error('The rule world has no Bakery.')
      const since = Date.now() - 1000
      const modules = dirname(bakery.dir)
      mkdirSync(join(bakery.dir, 'pages'), { recursive: true })
      writeFileSync(join(bakery.dir, 'pages', 'suppliers.html'), PAGE)
      // a stray file outside the module's places is no module file
      writeFileSync(join(bakery.dir, 'scratch.txt'), 'notes')
      const before = await unkeptSince(modules, since)
      await keep(w.world, bakery, 'pages/suppliers.html', PAGE, {
        actor: { kind: 'alpha' },
        user: w.user.id,
        turn: 't1',
      })
      const after = await unkeptSince(modules, since)
      return (
        before.length === 1 &&
        before[0]?.endsWith('/pages/suppliers.html') === true &&
        !after.some((p) => p.endsWith('pages/suppliers.html'))
      )
    },
  },
})
