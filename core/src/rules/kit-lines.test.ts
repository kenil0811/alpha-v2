// A kit's own lines (docs/rules.md K5; rules build step 4, 28 Nov), on the made-up Leads kit in
// journeys/fixtures/kits: 0.2.0 ships a Never on Interest and How to work lines for the module and
// for its agent Scout; 0.3.0 rewords one and adds one. Tried through the ways a line changes: an
// install, an update, the person's switch, Delete, a rewrite and a side picked on its line.
import { join } from 'node:path'
import { install, update } from '../modules/kits/index.ts'
import { run } from '../world/db.ts'
import { Refused } from '../world/kinds.ts'
import { removeLine, setSide } from '../world/rule-edits.ts'
import { rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

const KITS = join(import.meta.dirname, '..', '..', '..', 'journeys', 'fixtures', 'kits')

const person = (w: RuleWorld) => ({
  actor: { kind: 'person' as const, id: w.user.id },
  user: w.user.id,
})

async function leads(w: RuleWorld) {
  const m = await install(w.world, join(KITS, 'leads-2'), person(w))
  const never = w.world.rules.list().find((r) => r.kit?.key === 'interest-alone')
  return { m, never }
}

const refused = (go: () => unknown, words: RegExp): boolean => {
  try {
    go()
    return false
  } catch (err) {
    return err instanceof Refused && words.test(err.message)
  }
}

rule('K5', 'a kit’s own lines come in by their keys, and the firm’s are never touched', {
  cases: {
    'an install puts them in, switched on and holding, for its module and its agent': async (w) => {
      const { m, never } = await leads(w)
      const scout = w.world.agents.byName('Scout')
      const held = w.world.rules.inForce().modules.find((x) => x.module === m.name)
      return (
        !!never &&
        never.side === 'never' &&
        !never.offAt &&
        never.module === m.id &&
        !!held?.lines.some((l) => /Interest/.test(l)) &&
        w.world.how.list({ module: m.id }).some((l) => l.kit?.key === 'plain') &&
        !!scout &&
        w.world.how.list({ agent: scout.id }).some((l) => l.kit?.key === 'agents/scout:note-first')
      )
    },
    'an update replaces them by key and takes out one it no longer ships; the firm’s own and one switched off stay':
      async (w) => {
        const { m, never } = await leads(w)
        if (!never) return false
        const own = w.world.how.keep(
          'Write a lead’s Note in one line.',
          { module: m.id },
          person(w),
        )
        w.world.rules.switch(never.id, false, person(w))
        await update(w.world, 'Leads', join(KITS, 'leads-3'), person(w))
        const after = w.world.how.list({ module: m.id })
        const reworded =
          after.some((l) => l.kit?.key === 'plain' && /a sentence each/.test(l.words)) &&
          after.some((l) => l.kit?.key === 'contact') &&
          after.some((l) => l.id === own.id && l.words === own.words) &&
          !!w.world.rules.get(never.id)?.offAt
        // an older version that does not ship the new line takes it out
        await update(w.world, 'Leads', join(KITS, 'leads-2'), person(w))
        return (
          reworded &&
          !w.world.how.list({ module: m.id }).some((l) => l.kit?.key === 'contact') &&
          w.world.how.list({ module: m.id }).some((l) => l.id === own.id)
        )
      },
    'a kit’s line is never deleted, rewritten or re-sided here, only switched': async (w) => {
      const { m, never } = await leads(w)
      const how = w.world.how.list({ module: m.id }).find((l) => l.kit)
      if (!never || !how) return false
      const kit = /Leads's own/
      const spec = { ...never, covers: never.covers, replaces: never.id }
      return (
        refused(() => removeLine(w.world.db, never.id, person(w)), kit) &&
        refused(() => removeLine(w.world.db, how.id, person(w)), kit) &&
        refused(
          () => setSide(w.world.db, never, 'ask', (s) => w.world.rules.describe(s), person(w)),
          kit,
        ) &&
        refused(() => w.world.how.change(how.id, 'Say anything.', person(w)), kit) &&
        refused(() => w.world.rules.save(spec, person(w)), kit) &&
        !!w.world.rules.switch(never.id, false, person(w)).offAt &&
        !!w.world.how.switch(how.id, false, person(w)).offAt
      )
    },
    'in a module its maintainer manages, a kit’s line stays on': async (w) => {
      const { m, never } = await leads(w)
      if (!never) return false
      run(w.world.db, "UPDATE kits SET managed = 'Kenil' WHERE module_id = ?", m.id)
      return refused(
        () => w.world.rules.switch(never.id, false, person(w)),
        /managed by Kenil: its own lines stay on/,
      )
    },
  },
})
