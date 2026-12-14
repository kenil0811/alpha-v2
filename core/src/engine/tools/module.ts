// The module tool (the Module builder redesign, step 2): a door for every part of a module. read
// gives it whole in the kit format; set writes one part of module.yaml the core does not work out
// from the tables, checked and read in at once (modules/parts.ts); check gives every problem at
// once; test runs its own tests in worlds of their own.
import { z } from 'zod'
import { draftOf, refuseBeforeBrief } from '../../modules/builds.ts'
import { checkModule, PARTS, readModule, setPart, testModule } from '../../modules/parts.ts'
import { Refused } from '../../world/kinds.ts'
import type { ToolEntry } from '../registry.ts'
import type { Tooling } from './common.ts'
import { guardAsync, ok, tool } from './common.ts'

export function moduleTools({ world, hands, ctx }: Tooling): ToolEntry[] {
  return [
    tool(
      'module',
      [
        'A module as a whole, in the kit format (guide has each part’s words). Actions:',
        'read (module): its module.yaml, its files, whose it is, what it reads and what reads it.',
        'set (module, part, value; table for a table’s part): one part of module.yaml the core does not work out from the tables, its value as the kit format says it, the whole part at once: tabs (every tab of the module, a tab on another module’s table among them), uses (what it reads through: other modules’ tables, a connector), story (what happens in it, step by step, as its Setup tells the person first; null for one made from its workflows), text (table: a setup table’s rules written as text, its headings and how a line reads; null to stop), documents (table: the kinds of document its rows take; null for none). It is checked as a kit is before it is kept, and every problem is said at once; tables, fields, lists and the business case change with shape, files with keep.',
        'check (module): every problem the kit check finds in it now, and what it could say better.',
        'test (module, test?: one by name): its own tests (tests/<name>.yaml, kept with keep), each in a world of its own on its made-up rows; the model’s answers a case has not recorded yet are asked once and kept in it.',
      ].join('\n'),
      {
        action: z.enum(['read', 'set', 'check', 'test']),
        module: z.string(),
        part: z.enum(PARTS).optional(),
        table: z.string().optional(),
        value: z.unknown().optional(),
        test: z.string().optional(),
      },
      async (a) =>
        guardAsync(async () => {
          const m = world.shape.module(a.module)
          // a build's draft is no module yet: its files are read and written there, and checked whole
          const draft = m ? null : draftOf(world, ctx().turn)
          if (draft)
            throw new Refused(
              `There is no module called ${a.module} yet: this build's module is in its draft (${draft.dir}). Read and write its files there, and check and test the whole of it with the build tool (check).`,
            )
          if (!m) throw new Refused(`There is no module called ${a.module}.`)
          if (a.action === 'read') return ok(readModule(world, m))
          // a change made in a draft is checked and tested there: the module itself is as it was
          const changing = draftOf(world, ctx().turn)
          if (changing && (a.action === 'check' || a.action === 'test'))
            throw new Refused(
              `This build changes ${m.name} in its draft (${changing.dir}): check and test the whole of the draft with the build tool (check). ${m.name} itself is as it was until the person's Turn it on.`,
            )
          if (a.action === 'check') {
            const { problems, notes } = checkModule(world, m)
            return ok({
              problems: problems.length ? problems : 'none',
              ...(notes.length ? { could_say_better: notes } : {}),
            })
          }
          if (a.action === 'test')
            return ok(await testModule(world, m, hands?.runner.ask ?? null, a.test))
          if (!a.part) throw new Refused(`Name the part to set: ${PARTS.join(', ')}.`)
          refuseBeforeBrief(world, ctx().turn, `setting ${a.part}`)
          if (a.value === undefined) throw new Refused(`Give ${a.part}'s value, the whole part.`)
          return ok(await setPart(world, m, a.part, a.value, a.table ?? null, ctx()))
        }),
    ),
  ]
}
