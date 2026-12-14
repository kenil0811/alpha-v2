import { describe, expect, it } from 'vitest'
import { BLANK } from './engine.ts'
import { drawing, drawnAs, inOrder, onRow, opening, openOn, switched, viewOf } from './working.ts'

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

describe('which list a table opens on (T1)', () => {
  const v = (id: string, name: string, isDefault = false, more = {}) => ({
    id,
    name,
    isDefault,
    config: { ...BLANK, filters: { match: 'all' as const, rules: [] }, ...more },
  })
  const some = { search: 'open' }
  const names = (views: ReturnType<typeof v>[], order: string[]) =>
    inOrder(views, order).map((x) => x?.name ?? 'All')

  it('is always the first of its row, as the person ordered it', () => {
    const views = [v('a', 'Board', true, some), v('b', 'Sent', false, some)]
    expect(names(views, [])).toEqual(['Board', 'All', 'Sent'])
    expect(openOn(views, [])).toBe('a')
    expect(openOn(views, ['b', 'a'])).toBe('b')
    expect(openOn(views, ['all', 'b'])).toBeNull()
    // a list that is gone from the order is passed by, not opened as All
    expect(openOn(views, ['gone', 'b'])).toBe('b')
  })

  it('opens on a list named All that keeps every row, where there is no plain All', () => {
    const views = [v('a', 'All jobs'), v('b', 'Today', false, some)]
    expect(names(views, [])).toEqual(['All jobs', 'Today'])
    expect(openOn(views, [])).toBe('a')
  })

  it('comes back from a row to the list it was left on, and to the first when none was', () => {
    const views = [v('a', 'To apply', true, some), v('b', 'Applied')].map((x) => ({
      ...x,
      madeBy: 'kit' as const,
      about: null,
    }))
    const was = { view: 'b', config: { ...BLANK, search: 'ann' } }
    expect(opening(was, views, [])).toEqual(was)
    expect(opening(null, views, []).view).toBe('a')
    expect(opening({ ...was, view: 'gone' }, views, []).view).toBe('a')
    expect(opening(null, views, []).config.search).toBe('open')
  })

  it('keeps what was left open only for the way back from a row', () => {
    expect(onRow('#/row/r_1')).toBe(true)
    expect(onRow('#/table/t_1')).toBe(false)
  })
})
