import { describe, expect, it } from 'vitest'
import { scene, steps, TURN, turned } from './chart-3d.tsx'
import { lookOffer } from './chart-card.tsx'

// six months, four parts: the first part largest, the last smallest
const COLUMNS = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'].map((at, i) => ({
  at,
  tip: at,
  values: [120 + i * 10, 80 + i * 10, 40 + i * 10, 20 + i * 5],
}))

describe('3D columns (L55)', () => {
  it('scales by round steps of 1, 2 or 5', () => {
    expect(steps(210)).toEqual([0, 50, 100, 150, 200, 250])
    expect(steps(90)).toEqual([0, 20, 40, 60, 80, 100])
    expect(steps(0)).toEqual([0, 1])
  })

  it('turns a quarter at most either way, never upside down', () => {
    expect(turned(TURN, -500, 0).yaw).toBe(-75)
    expect(turned(TURN, 500, 0).yaw).toBe(75)
    expect(turned(TURN, 0, 500).pitch).toBe(52)
    expect(turned(TURN, 0, -500).pitch).toBe(8)
  })

  it('stands the largest part at the back and draws the farthest first', () => {
    const sc = scene(COLUMNS, 4, TURN)
    // the back row is drawn highest on the page; the first part has the largest total
    const back = [...sc.rows].sort((a, b) => a.y - b.y)[0]
    expect(back?.part).toBe(0)
    // the first box drawn is in the back row, the last in the front one
    expect(sc.boxes[0]?.part).toBe(0)
    expect(sc.boxes.at(-1)?.part).toBe(3)
    expect(sc.boxes).toHaveLength(24)
  })

  it('stays inside its room at every turn', () => {
    for (const yaw of [-75, -30, 0, 30, 75])
      for (const pitch of [8, 24, 52]) {
        const pts = scene(COLUMNS, 4, { yaw, pitch }).boxes.flatMap((b) =>
          b.faces.flatMap((f) => f.points.split(' ').map((p) => p.split(',').map(Number))),
        )
        for (const [x, y] of pts) {
          expect(x).toBeGreaterThanOrEqual(0)
          expect(x).toBeLessThanOrEqual(720)
          expect(y).toBeGreaterThanOrEqual(0)
          expect(y).toBeLessThanOrEqual(380)
        }
      }
  })

  it('is offered last, only where parts stand behind one another, never first', () => {
    const looks = ['bars', 'columns', 'running', 'lines', 'table'] as const
    expect(lookOffer(looks, COLUMNS)).toEqual([...looks, '3d'])
    const one = COLUMNS.map((c) => ({ ...c, values: [c.values[0] ?? 0] }))
    expect(lookOffer(looks, one)).not.toContain('3d')
    expect(lookOffer(['bars', 'donut', 'table'], undefined)).not.toContain('3d')
    expect(lookOffer(looks, COLUMNS)[0]).not.toBe('3d')
  })
})
