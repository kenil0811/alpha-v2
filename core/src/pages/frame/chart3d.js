// Alpha's page kit, a bar chart of several series in 3D (L55): the window's 3D columns
// (window/src/ui/chart-3d.tsx) drawn the same way in a page's frame. A chart whose bars are two
// or more series over its rows offers Flat and 3D beside it, Flat first; 3D stands each series in
// its own row on one floor, the largest total at the back, without perspective. It turns by a drag
// or Shift and the arrows, a quarter either way and tipped between nearly level and halfway down;
// Reset view puts it back, and the turn is not kept. Each column's tip is its flat bar's.
;(() => {
  const kit = window.alphaKit
  if (!kit) return
  const { el, svg, num } = kit.parts
  const TURN = { yaw: -32, pitch: 24 }
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
  const turned = (t, dy, dp) => ({
    yaw: clamp(t.yaw + dy, -75, 75),
    pitch: clamp(t.pitch + dp, 8, 52),
  })
  const SHADE = {
    front: (c) => c,
    top: (c) => `color-mix(in oklab, ${c} 78%, white)`,
    side: (c) => `color-mix(in oklab, ${c} 72%, black)`,
  }

  // the scale's steps: 1, 2 or 5 of a power of ten up to the tallest single column (not a stack)
  function scale(o) {
    let most = 0
    for (const r of o.rows) for (const s of o.series) most = Math.max(most, num(r[s.field]) || 0)
    if (!(most > 0)) return { top: 1, step: 1 }
    const ten = 10 ** Math.floor(Math.log10(most / 5))
    const step = ([1, 2, 5, 10].find((m) => m * ten >= most / 5) ?? 10) * ten
    return { top: Math.ceil(most / step - 1e-9) * step, step }
  }

  // the scene from a turn: everything in the drawing's own px
  function scene({ rows, series }, axis, turn, W, H) {
    const n = Math.max(1, rows.length)
    const m = Math.max(1, series.length)
    const value = (r, s) => Math.max(0, num(r[s.field]) || 0)
    const totals = series.map((s) => rows.reduce((a, r) => a + value(r, s), 0))
    const order = totals.map((t, p) => ({ t, p })).sort((a, b) => a.t - b.t || b.p - a.p)
    const rowOf = new Map(order.map((o, i) => [o.p, i])) // 0 at the front
    const deep = Math.max(2, Math.min(4.4, m * 1.1))
    const [kx, kz] = [6 / n, deep / m]
    const foot = 0.6 * Math.min(kx, kz)
    const [hx, hz] = [foot / kx / 2, foot / kz / 2]
    const tall = 3
    const diag = Math.hypot(6, deep)
    const s = Math.min((W - 150) / diag, (H - 40) / (tall * 0.62 + diag * 0.8))
    const a = (turn.yaw * Math.PI) / 180
    const b = (turn.pitch * Math.PI) / 180
    const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)]
    const raw = (x, y, z) => {
      const X = (x - n / 2) * kx
      const Z = (z - m / 2) * kz
      const xr = X * ca - Z * sa
      const zr = X * sa + Z * ca
      return [xr * s, -(y * cb + zr * sb) * s, zr * cb - y * sb]
    }
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const x of [0, n])
      for (const y of [0, tall])
        for (const z of [0, m]) {
          const [px, py] = raw(x, y, z)
          x0 = Math.min(x0, px)
          x1 = Math.max(x1, px)
          y0 = Math.min(y0, py)
          y1 = Math.max(y1, py)
        }
    const [ox, oy] = [W / 2 - (x0 + x1) / 2, H / 2 - (y0 + y1) / 2 - 6]
    const at = (x, y, z) => {
      const [px, py, d] = raw(x, y, z)
      return { x: px + ox, y: py + oy, d }
    }
    const poly = (pts) =>
      pts
        .map(([x, y, z]) => {
          const p = at(x, y, z)
          return `${p.x.toFixed(1)},${p.y.toFixed(1)}`
        })
        .join(' ')
    const h = (v) => (v / axis.top) * tall
    return { n, m, rowOf, hx, hz, kx, kz, tall, at, poly, h, value }
  }

  function draw(o, turn, W, H, focus) {
    const axis = { ...scale(o), label: o.axis.label }
    const { n, m, rowOf, hx, hz, kx, kz, tall, at, poly, h, value } = scene(o, axis, turn, W, H)
    const g = svg('svg', {
      class: 'ak-svg ak-3d',
      viewBox: `0 0 ${W} ${H}`,
      width: W,
      height: H,
      tabindex: 0,
      role: 'application',
      'aria-label': 'Drag to turn it; the arrow keys move between columns',
    })
    const back = turn.yaw <= 0 ? 0 : n
    const near = turn.yaw <= 0 ? n : 0
    for (const [i, pts] of [
      [
        [0, 0, 0],
        [n, 0, 0],
        [n, 0, m],
        [0, 0, m],
      ],
      [
        [0, 0, m],
        [n, 0, m],
        [n, tall, m],
        [0, tall, m],
      ],
      [
        [back, 0, 0],
        [back, 0, m],
        [back, tall, m],
        [back, tall, 0],
      ],
    ].entries())
      g.append(svg('polygon', { points: poly(pts), class: i ? 'ak-3d-wall' : 'ak-3d-floor' }))
    const out = (turn.yaw <= 0 ? -0.3 : 0.3) / kx
    for (let v = 0; v <= axis.top + 1e-9; v += axis.step) {
      if (v > 0)
        for (const [p, q] of [
          [at(0, h(v), m), at(n, h(v), m)],
          [at(back, h(v), 0), at(back, h(v), m)],
        ])
          g.append(svg('line', { x1: p.x, y1: p.y, x2: q.x, y2: q.y, class: 'ak-grid' }))
      const t = at(back + out, h(v), 0)
      g.append(
        svg('text', {
          x: t.x,
          y: t.y + 4,
          class: `ak-tick${turn.yaw <= 0 ? ' ak-tick--l' : ''}`,
          text: axis.label(v),
        }),
      )
    }
    // the columns, the farthest first: the side turned to us, the front, the top
    const boxes = []
    o.rows.forEach((r, i) => {
      o.series.forEach((s, p) => {
        const v = value(r, s)
        if (v <= 0) return
        const z = rowOf.get(p) ?? 0
        boxes.push({ r, s, i, p, v, z, d: at(i + 0.5, 0, z + 0.5).d })
      })
    })
    boxes.sort((a, b) => b.d - a.d)
    for (const bx of boxes) {
      const [X0, X1, Z0, Z1, y] = [
        bx.i + 0.5 - hx,
        bx.i + 0.5 + hx,
        bx.z + 0.5 - hz,
        bx.z + 0.5 + hz,
        h(bx.v),
      ]
      const sx = turn.yaw <= 0 ? X1 : X0
      const lit = focus && focus.i === bx.i && focus.p === bx.p
      const col = svg('g', {}, [svg('title', { text: o.tipOf(bx.r, bx.s, bx.v, o.axis) })])
      for (const [shade, pts] of [
        [
          'side',
          [
            [sx, 0, Z0],
            [sx, 0, Z1],
            [sx, y, Z1],
            [sx, y, Z0],
          ],
        ],
        [
          'front',
          [
            [X0, 0, Z0],
            [X1, 0, Z0],
            [X1, y, Z0],
            [X0, y, Z0],
          ],
        ],
        [
          'top',
          [
            [X0, y, Z0],
            [X1, y, Z0],
            [X1, y, Z1],
            [X0, y, Z1],
          ],
        ],
      ]) {
        const fill = SHADE[shade](bx.s.colour)
        col.append(
          svg('polygon', {
            points: poly(pts),
            style: `fill: ${fill}; stroke: ${lit ? 'var(--accent)' : fill}; stroke-width: ${lit ? 1.5 : 0.6}; stroke-linejoin: round`,
          }),
        )
      }
      g.append(col)
    }
    const every = n <= 12 ? 1 : Math.ceil(n / 3)
    o.rows.forEach((r, i) => {
      if (i % every !== 0 && i !== n - 1) return
      const t = at(i + 0.5, 0, -0.4 / kz)
      const x = r[o.x]
      g.append(
        svg('text', {
          x: t.x,
          y: t.y + 12,
          class: 'ak-tick ak-tick--x',
          text: kit.parts.isDate(x) ? kit.parts.day(x) : String(x ?? ''),
        }),
      )
    })
    o.series.forEach((s, p) => {
      const t = at(near - out, 0, (rowOf.get(p) ?? 0) + 0.5)
      g.append(
        svg('text', {
          x: t.x,
          y: t.y + 4,
          class: `ak-tick ak-3d-row${turn.yaw > 0 ? ' ak-tick--l' : ''}`,
          text: String(s.label ?? s.field),
        }),
      )
    })
    return g
  }

  // Flat or 3D beside the chart; 3D turns, keeps nothing
  kit.chart3d = (o) => {
    let turn = TURN
    let focus = null
    let look = 'flat'
    const holder = el('div', {})
    const reset = el('button', { class: 'ak-look', type: 'button', text: 'Reset view' })
    const buttons = ['flat', '3d'].map((l) =>
      el('button', {
        class: 'ak-look',
        type: 'button',
        'aria-pressed': String(l === look),
        text: l === 'flat' ? 'Flat' : '3D',
      }),
    )
    const live = el('p', { class: 'ak-sr', 'aria-live': 'polite' })
    const render = () => {
      for (const [i, b] of buttons.entries())
        b.setAttribute('aria-pressed', String((i ? '3d' : 'flat') === look))
      reset.hidden = look !== '3d' || (turn.yaw === TURN.yaw && turn.pitch === TURN.pitch)
      // drawn at the width it has now, so its words keep their size
      const W = Math.max(320, holder.clientWidth || o.width)
      const H = Math.round(clamp(W * 0.52, 240, 380))
      const focused = holder.querySelector('svg') === document.activeElement
      holder.replaceChildren(
        ...(look === 'flat'
          ? [o.flat]
          : [o.legend?.cloneNode(true), draw(o, turn, W, H, focus)].filter(Boolean)),
      )
      if (focused) holder.querySelector('svg')?.focus()
      const f = focus && o.rows[focus.i]
      live.textContent = f
        ? o.tipOf(f, o.series[focus.p], num(f[o.series[focus.p].field]), o.axis)
        : ''
    }
    for (const [i, b] of buttons.entries())
      b.addEventListener('click', () => {
        look = i ? '3d' : 'flat'
        render()
      })
    reset.addEventListener('click', () => {
      turn = TURN
      render()
    })
    let hold = null
    holder.addEventListener('pointerdown', (e) => {
      if (look !== '3d' || e.button !== 0) return
      e.target.closest('svg')?.setPointerCapture(e.pointerId)
      hold = { x: e.clientX, y: e.clientY, turn, moved: false }
    })
    holder.addEventListener('pointermove', (e) => {
      if (!hold) return
      const [dx, dy] = [e.clientX - hold.x, e.clientY - hold.y]
      if (!hold.moved && Math.abs(dx) + Math.abs(dy) < 4) return
      hold.moved = true
      turn = turned(hold.turn, dx * 0.45, dy * 0.3)
      render()
    })
    const let_go = () => {
      hold = null
    }
    holder.addEventListener('pointerup', let_go)
    holder.addEventListener('pointercancel', let_go)
    holder.addEventListener('keydown', (e) => {
      if (look !== '3d') return
      if (e.key.startsWith('Arrow') && e.shiftKey) {
        e.preventDefault()
        const dy = e.key === 'ArrowLeft' ? -8 : e.key === 'ArrowRight' ? 8 : 0
        const dp = e.key === 'ArrowUp' ? 6 : e.key === 'ArrowDown' ? -6 : 0
        turn = turned(turn, dy, dp)
        return render()
      }
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[
        e.key
      ]
      if (step) {
        e.preventDefault()
        // rows front to back by total: Up goes back
        const totals = o.series.map((s) => o.rows.reduce((a, r) => a + (num(r[s.field]) || 0), 0))
        const rows = totals.map((t, p) => ({ t, p })).sort((a, b) => a.t - b.t || b.p - a.p)
        const ps = rows.map((x) => x.p)
        if (!focus) focus = { i: 0, p: ps[0] ?? 0 }
        else {
          const k = clamp(ps.indexOf(focus.p) + step[1], 0, ps.length - 1)
          focus = { i: clamp(focus.i + step[0], 0, o.rows.length - 1), p: ps[k] ?? focus.p }
        }
        render()
      } else if (e.key === 'Escape') {
        focus = null
        render()
      }
    })
    render()
    return el('div', {}, [
      el('div', { class: 'ak-looks' }, [reset, el('span', { class: 'ak-looks__gap' }), ...buttons]),
      holder,
      live,
    ])
  }
})()
