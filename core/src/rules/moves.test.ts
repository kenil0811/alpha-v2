// A row's one-press moves (docs/rules.md, D24), on the made-up Job watch kit.
import { moveRow, movesOf } from '../api/routes/moves.ts'
import { rule } from './rule.ts'
import type { RuleWorld } from './world.ts'

function given(w: RuleWorld) {
  w.world.shape.setWritten(w.table('Jobs').id, {
    moves: [
      { name: 'Add to shortlist', sets: { Status: 'Shortlisted' }, when: { Status: ['New'] } },
      { name: 'Sell', sets: { Status: 'Sold' } }, // a choice the field does not have
    ],
  })
}
const added = async (w: RuleWorld, title: string, Status: string): Promise<string> => {
  const r = await w.post(`/api/tables/${w.table('Jobs').id}/rows`, {
    values: { Title: title, Status },
  })
  return String(r.body.id)
}

rule('D24', "a row's move is the person's own, in one press, only where it is offered", {
  world: [['jobs']],
  cases: {
    'its value is theirs and Undo puts back what was there': async (w) => {
      given(w)
      const row = await added(w, 'Data analyst', 'New')
      const r = await w.post(`/api/rows/${row}/move`, { name: 'Add to shortlist' })
      const now = w.value('Jobs', row, 'Status')
      const by = w.world.records.get(row)?.record.provenance.status?.kind
      const back = await w.post(`/api/rows/${row}/move/back`, r.body)
      return (
        r.status === 200 &&
        now === 'Shortlisted' &&
        by === 'stated' &&
        back.status === 200 &&
        w.value('Jobs', row, 'Status') === 'New'
      )
    },
    "what a script had set there comes back with Reset, and is the script's again": async (w) => {
      given(w)
      const t = w.table('Jobs')
      w.world.records.land(
        t.id,
        [{ key: 'a', values: { Title: 'Data analyst', Status: 'New' } }],
        { connector: 'automation:Find jobs', account: 'Find jobs' },
        { actor: { kind: 'automation', id: 'Find jobs' } },
      )
      const row = w.world.records.byKey(t.id, 'a') ?? ''
      const did = moveRow(w.world, w.user.id, row, 'Add to shortlist')
      const back = await w.post(`/api/rows/${row}/move/back`, did as never)
      const status = w.world.records.get(row)?.record.provenance.status?.kind
      return (
        !('value' in (did.back[0] ?? {})) &&
        back.status === 200 &&
        w.value('Jobs', row, 'Status') === 'New' &&
        status !== 'stated'
      )
    },
    'a row that moved on, a name there is none of and a choice that is gone are refused': async (
      w,
    ) => {
      given(w)
      const row = await added(w, 'Data analyst', 'Shortlisted')
      const refuses = (name: string) => {
        try {
          moveRow(w.world, w.user.id, row, name)
          return false
        } catch {
          return true
        }
      }
      return (
        refuses('Add to shortlist') &&
        refuses('Delete') &&
        refuses('Sell') &&
        movesOf(w.world, w.table('Jobs')).moves?.length === 1
      )
    },
  },
})

rule('D25', 'a field that follows the work is set by no hand, only by its workflows and moves', {
  world: [['jobs']],
  cases: {
    'typed, pasted and added are refused, with what does change it; a move goes': async (w) => {
      const t = w.table('Jobs')
      const row = await added(w, 'Data analyst', 'New')
      w.world.shape.setWritten(t.id, {
        auto: ['Status'],
        moves: [{ name: 'Skip', sets: { Status: 'Not a fit' } }],
      })
      const typed = await w.post(`/api/tables/${t.id}/rows/${row}`, {
        field: 'Status',
        value: 'Shortlisted',
      })
      const pasted = await w.post(`/api/tables/${t.id}/rows/many`, {
        set: [{ row, values: { Status: 'Shortlisted' } }],
      })
      const made = await w.post(`/api/tables/${t.id}/rows`, {
        values: { Title: 'Data engineer', Status: 'Shortlisted' },
      })
      const stood = w.value('Jobs', row, 'Status') === 'New'
      const moved = await w.post(`/api/rows/${row}/move`, { name: 'Skip' })
      return (
        typed.status === 409 &&
        /Skip on the row/.test(JSON.stringify(typed.body)) &&
        pasted.status === 409 &&
        made.status === 409 &&
        stood &&
        moved.status === 200 &&
        w.value('Jobs', row, 'Status') === 'Not a fit'
      )
    },
  },
})
