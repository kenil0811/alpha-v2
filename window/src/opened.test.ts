// Tasks, runs, people and rows open beside the page, kept in the address.
import { describe, expect, it } from 'vitest'
import { connectionHref } from './connect/apps.ts'
import { linkBeside, pageOf, ranHref, splitBeside, withBeside } from './opened.ts'
import { forward, placeOf } from './place.ts'
import { stepHref } from './WorkflowDid.tsx'

describe('what is open beside the page', () => {
  it('is kept in the address, beside the page’s own', () => {
    expect(withBeside('#/module/m_1', { kind: 'task', id: 't_1' })).toBe(
      '#/module/m_1?beside=task/t_1',
    )
    expect(withBeside('#/table/t_9?only=r_1,r_2', { kind: 'person', id: 'p_3' })).toBe(
      '#/table/t_9?only=r_1,r_2&beside=person/p_3',
    )
    expect(splitBeside('#/table/t_9?only=r_1,r_2&beside=person/p_3')).toEqual({
      base: '#/table/t_9?only=r_1,r_2',
      opened: { kind: 'person', id: 'p_3' },
    })
    expect(splitBeside('#/module/m_1')).toEqual({ base: '#/module/m_1', opened: null })
    // the page under it is the same place it was
    expect(placeOf('#/module/m_1?beside=task/t_1')).toEqual(placeOf('#/module/m_1'))
  })

  it('opens from a link to a task, a run, a person, a row or a card; a person not on People', () => {
    expect(linkBeside('#/tasks/t_1', '#/')).toEqual({ kind: 'task', id: 't_1' })
    expect(linkBeside('#/run/r_1', '#/module/m_1')).toEqual({ kind: 'run', id: 'r_1' })
    expect(linkBeside('#/people/p_1', '#/table/t_1')).toEqual({ kind: 'person', id: 'p_1' })
    expect(linkBeside('#/row/r_1', '#/tasks/t_1')).toEqual({ kind: 'row', id: 'r_1' })
    expect(linkBeside('#/tasks/t_1', '#/tasks?list=open')).toEqual({ kind: 'task', id: 't_1' }) // on Tasks too
    expect(linkBeside('#/tasks/setup', '#/tasks')).toBeNull() // Tasks' Setup tab is a screen
    expect(linkBeside('#/card/c_1', '#/')).toEqual({ kind: 'card', id: 'c_1' }) // Needs you's card
    expect(linkBeside('#/people/p_1', '#/people')).toBeNull()
    expect(linkBeside('#/module/m_1', '#/')).toBeNull() // a screen is a place, not beside
  })

  it('opens something connected beside Connections, which has no page of its own', () => {
    const href = connectionHref({ key: 'google:sam+x@example.com' })
    const at = linkBeside(href, '#/settings/connections')
    expect(at).toEqual({ kind: 'connection', id: 'google:sam%2Bx%40example.com' })
    const hash = withBeside('#/settings/connections', at)
    expect(splitBeside(hash)).toEqual({ base: '#/settings/connections', opened: at })
    expect(decodeURIComponent(at?.id ?? '')).toBe('google:sam+x@example.com')
    expect(pageOf({ kind: 'connection', id: 'k_1' })).toBeUndefined()
    // its address alone is Connections with it open
    expect(forward(connectionHref({ key: 'site:example.com' }))).toBe(
      '#/settings/connections?beside=connection/site:example.com',
    )
  })

  it('has its own page', () => {
    expect(pageOf({ kind: 'run', id: 'r_1' })).toBe('#/run/r_1')
    expect(pageOf({ kind: 'person', id: 'p_1' })).toBe('#/people/p_1')
  })

  it('opens a rule and the rows a figure counted too, but a workflow goes to its own page', () => {
    // a workflow goes to its own page; its steps open beside it (Kenil, 8 Dec)
    expect(linkBeside('#/automation/a_1', '#/settings/workflows')).toBeNull()
    expect(linkBeside('#/automation/a_1?step=2', '#/automation/a_1')).toEqual({
      kind: 'step',
      id: 'a_1:2',
    })
    expect(linkBeside('#/rule/u_1', '#/settings/permissions')).toEqual({ kind: 'rule', id: 'u_1' })
    const rows = linkBeside('#/table/t_9?only=r_1,r_2', '#/module/m_1')
    expect(rows).toEqual({ kind: 'rows', id: 't_9:r_1,r_2' })
    // kept in the address, so a reload keeps it; its page is the table, filtered
    const at = withBeside('#/module/m_1', rows)
    expect(splitBeside(at).opened).toEqual(rows)
    expect(pageOf({ kind: 'rows', id: 't_9:r_1,r_2' })).toBe('#/table/t_9?only=r_1,r_2')
  })

  it('a figure that counted no rows opens beside as well, on none of them', () => {
    // a 0 on a page opened the whole table once, as if nothing had been counted
    const none = linkBeside('#/table/t_9?only=', '#/module/m_1')
    expect(none).toEqual({ kind: 'rows', id: 't_9:' })
    expect(splitBeside(withBeside('#/module/m_1', none)).opened).toEqual(none)
    // and its page is the table showing none of its rows, never all of them
    const page = placeOf(pageOf({ kind: 'rows', id: 't_9:' }) ?? '')
    expect(page).toMatchObject({ at: 'table', id: 't_9', only: [] })
    expect(placeOf('#/table/t_9')).toMatchObject({ at: 'table', only: null })
  })

  it('opens a file beside the page, its page one click away', () => {
    expect(linkBeside('#/file/0123456789abcdef', '#/module/m_1')).toEqual({
      kind: 'file',
      id: '0123456789abcdef',
    })
    expect(pageOf({ kind: 'file', id: '0123456789abcdef' })).toBe('#/file/0123456789abcdef')
  })

  // a count of a workflow's step opens the rows that step's run counted (ui-rules M6)
  it('opens the rows a count of a step counted, a name kept whole, its page the run', () => {
    const href = ranHref('r_7', 'outcome', "Counts a lot (the job's)")
    expect(href).toBe('#/run/r_7?rows=outcome:Counts%20a%20lot%20%28the%20job%27s%29')
    const ran = linkBeside(href, '#/module/m_1/setup')
    expect(ran).toEqual({ kind: 'ran', id: 'r_7:outcome:Counts%20a%20lot%20%28the%20job%27s%29' })
    const at = withBeside('#/module/m_1/setup', ran)
    expect(splitBeside(at)).toEqual({ base: '#/module/m_1/setup', opened: ran })
    expect(linkBeside(ranHref('r_7', 'added', 't_3'), '#/')).toEqual({
      kind: 'ran',
      id: 'r_7:added:t_3',
    })
    expect(pageOf({ kind: 'ran', id: 'r_7:failed' })).toBe('#/run/r_7')
    // a ⌘-click goes to the run's page
    expect(placeOf(href)).toEqual({ at: 'item', kind: 'run', id: 'r_7' })
  })

  // a step's chip or › on the Workflows card opens its panel (ui-rules M7)
  it('opens a workflow’s step beside the page, its page the workflow', () => {
    const href = stepHref('sch_1', 1)
    expect(href).toBe('#/automation/sch_1?step=2')
    const step = linkBeside(href, '#/module/m_1/setup')
    expect(step).toEqual({ kind: 'step', id: 'sch_1:2' })
    const at = withBeside('#/module/m_1/setup', step)
    expect(splitBeside(at)).toEqual({ base: '#/module/m_1/setup', opened: step })
    expect(pageOf({ kind: 'step', id: 'sch_1:2' })).toBeUndefined()
    expect(placeOf(href)).toEqual({ at: 'item', kind: 'automation', id: 'sch_1' })
  })
})
