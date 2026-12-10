import { describe, expect, it } from 'vitest'
import { BLANK } from './engine.ts'
import { drawing, drawnAs, switched, viewOf } from './working.ts'

const board = { ...BLANK, kind: 'board' as const, group: 'stage', by: 'd1', measure: 'm1' }

describe('how a table is drawn, apart from the list', () => {
  it('keeps the list as saved when the person has no view', () => {
    expect(drawnAs(board, undefined)).toBe(board)
  })

  it('draws a list in the person’s kind, keeping its rows', () => {
    const list = { ...board, search: 'acme' }
    const drawn = drawnAs(list, viewOf({ ...BLANK, kind: 'table' }))
    expect(drawn.kind).toBe('table')
    expect(drawn.search).toBe('acme')
    expect(drawn.group).toBe('stage') // a table's group is the list's own
    expect(drawn.by).toBeNull()
  })

  it('takes a board’s group from the person', () => {
    expect(drawnAs(BLANK, viewOf({ ...board, group: 'owner' })).group).toBe('owner')
  })

  it('leaves a board’s columns behind when the person picks a calendar', () => {
    const list = { ...BLANK, group: null }
    const next = switched(board, { ...board, kind: 'calendar', by: 'd1' }, list)
    expect(next.group).toBeNull() // the list's own grouping, so the list is not changed
    expect(switched(BLANK, { ...BLANK, kind: 'board', group: 'stage' }, list).group).toBe('stage')
  })

  it('leaves no grouping behind when a board list is drawn as a calendar', () => {
    expect(switched(board, { ...board, kind: 'calendar' }, board).group).toBeNull()
  })

  it('opens a saved list in its own view, and All as the person drew it', () => {
    const person = viewOf({ ...BLANK, kind: 'calendar', by: 'd1' })
    expect(drawing('v_1', board, person).kind).toBe('board')
    expect(drawing(null, BLANK, person).kind).toBe('calendar')
  })
})
