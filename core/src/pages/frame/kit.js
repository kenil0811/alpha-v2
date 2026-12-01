// Alpha's page kit: the blocks a page is drawn with, in Alpha's look. Line weights,
// gaps, type and colours are decided here, from the window's own variables, never by a page.
//
//   alpha.page(async () => [ ...blocks ])
//
//   {heading: 'This week', note?, level?: 1, aside?, asideNote?, open?, asideOpen?}
//            a section's title; level 1 is the page's own title, aside its words at the right; its
//            note sits in the ⓘ beside it (R10), printed under it
//   {section: {title, note?, aside?, blocks: [...]}}   one card (L31): its name in the head, its
//            note in the ⓘ there, the blocks inside it
//   a table's or a list's rows past five fold under "All N ›" (L53); fold: false shows them all
//   {text: '…'} or '…'                             a paragraph
//   {stats: [{label, value, unit?, of?, change?: {value, unit?, label?, better?: 'up'|'down'},
//             tone?, note?, open?}]}   change may be a list: on last month, on last year
//   {chart: {title?, kind: 'line'|'bar', rows, x, series: [{field, label?, unit?}],
//            target?: {value, label?}, note?, current?}}   current: the x whose bars stand out
//   {table: {title?, note?, columns: [{field, label?, unit?}], rows}}
//            a cell may be {value, of?, tone?, open?, note?}
//   {list: {title?, items: [{text, tone?, open?}]}}
//   {card: {title?, text}}
//   {grid: {columns?, blocks}}
//   {button: {label, says, agent?}}              asks Alpha, as the person, from this page; agent
//                                                names one of the module's agents, asked instead
//   {button: {label, runs}}                      on a row's tab: runs the module's row button runs
//   {form: {fields: [Field…], label?}}           on a row's tab: sets those fields of the row
//   {form: {adds: Table, fields: [Field…]}}      …or adds a row of a table that links to it
//   {pairs: {title?, note?, items: [{label, value, unit?, note?, tone?, change?, open?}]}}
//   {bars: {title?, note?, items: [{label, value, unit?, note?, change?, open?}]}}
//   {callout: {title?, text, note?}}              text may be a list of paragraphs
//   {flow: {title?, note?, steps: [{label, note?, tone?, open?}]}}   steps in order
//   (pairs, bars, callout and flow are in doc.js)
//
// <meta name="alpha-look" content="document"> draws the page as a document, in the window's width
// and theme: small section labels, soft tiles and bare tables; printed on white.
//   a chart series may be {kind: 'bar'|'line', axis: 'right'} to mix bars and a line on two axes;
//   a chart's stacked: true stacks its bars; its from and how (a series may have its own how) say
//   where its values come from and how they were worked out, in every value's tip with its date;
//   bars of two or more series (no line, no right axis) offer Flat or 3D beside them (chart3d.js)
//
// A value is a number, words, a date ('2026-10-20') or money ({amount, currency}); `tone` is
// good, warn or bad; `open` is what the window opens on a click: {table, rows: [ids]} or
// {table, row, field?}. A value from one row's field ({table, row, field}) opens its source beside
// the page on a click, which waits a moment for a second one, and a double-click asks the window
// to edit it there: the window draws its own editor over it and writes what the person types to
// the field's whole value. The page itself writes nothing.
;(() => {
  const MONTHS = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ]
  // the window's series (ui/chart.tsx): never a status's colour (G3)
  const SERIES = [
    '--opt-1',
    '--opt-2',
    '--opt-3',
    '--opt-4',
    '--opt-5',
    '--opt-6',
    '--opt-7',
    '--opt-8',
  ]
  const TONES = new Set(['good', 'warn', 'bad'])

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag)
    for (const [k, v] of Object.entries(attrs)) {
      // never a look of its own: a component says where and how big with place() (step 5)
      if (v == null || v === false || k === 'style') continue
      if (k === 'text') node.textContent = v
      else if (k === 'onclick') node.addEventListener('click', v)
      else if (k === 'ondblclick') node.addEventListener('dblclick', v)
      else if (k === 'oncontextmenu') node.addEventListener('contextmenu', v)
      else node.setAttribute(k, v === true ? '' : v)
    }
    for (const c of children) if (c) node.append(c)
    return node
  }
  // the kit's own look on one of its nodes (a key's colour, a grid's columns), which el() never
  // takes from a page or a component
  const styled = (node, css) => {
    node.style.cssText = css
    return node
  }
  function svg(tag, attrs = {}, children = []) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'text') node.textContent = v
      else node.setAttribute(k, v)
    }
    for (const c of children) if (c) node.append(c)
    return node
  }

  const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)
  const isMoney = (v) => v != null && typeof v === 'object' && 'amount' in v

  function money(v) {
    const n = Number(v.amount)
    if (Number.isNaN(n)) return '—'
    const sign = n < 0 ? '−' : ''
    const a = Math.abs(n)
    const short =
      a >= 1e6
        ? `${trim(a / 1e6, a >= 1e7 ? 1 : 2)}M`
        : a >= 1e4
          ? `${trim(a / 1e3, a >= 1e5 ? 0 : 1)}K`
          : Math.round(a).toLocaleString('en-US')
    return `${sign}$${short}`
  }
  const trim = (n, places) => String(Number(n.toFixed(places)))

  function day(v) {
    const d = Number(v.slice(8, 10))
    return `${d} ${MONTHS[Number(v.slice(5, 7)) - 1] ?? ''}`
  }

  // a made tab's value with where it came from ({ value, source }): drawn as its value, and a
  // row's field opens its source on a click, as any value from a row's field does
  // a value with where it came from, or a made tab's value by its key: drawn as the value itself
  const plain = (v) =>
    v && typeof v === 'object' && 'value' in v && ('source' in v || typeof v.key === 'string')
      ? v.value
      : v
  const sourceOf = (v) => {
    if (!v || typeof v !== 'object' || !('value' in v)) return undefined
    // a made tab's value: a click opens where it came from beside the page, a double-click edits it
    // in place, kept in a version of the tab alone (Kenil, 30 Nov)
    if (typeof v.key === 'string') return { tab: v.key, words: true }
    // one row's field, outside a made tab, opens (and edits) that row's value
    if (v.source && v.source.row) return v.source
    return undefined
  }

  function fmt(v, unit) {
    v = plain(v)
    if (v == null || v === '') return '—'
    if (isMoney(v)) return money(v)
    if (isDate(v)) return day(v)
    if (typeof v !== 'number') return String(v)
    const a = Math.abs(v)
    const text =
      a >= 100 || Number.isInteger(v)
        ? Math.round(v).toLocaleString('en-US')
        : String(Number(v.toFixed(a >= 10 ? 1 : 2)))
    if (!unit) return text
    return unit === '%' ? `${text}%` : `${text} ${unit}`
  }
  // a value as a number; one not given is missing, never zero
  const num = (w) => {
    const v = plain(w)
    return v == null || v === ''
      ? Number.NaN
      : isMoney(v)
        ? Number(v.amount)
        : typeof v === 'number'
          ? v
          : Number(v)
  }

  // A click opens the target. A value from one row's field also edits on a double-click, so its
  // click waits a quarter second for a second one (T4); the window is asked to edit what the value
  // shows ([data-value]), not its label.
  function opener(target) {
    if (!target) return {}
    const open = () => window.alpha.open(target)
    const edits = (target.row && target.field) || (target.tab && target.words)
    // a row's value: a right-click opens that row's menu in the window (Open, Delete), as in a table
    const menu =
      target.row && target.table && !window.alpha.printing
        ? {
            oncontextmenu: (e) => {
              e.preventDefault()
              window.alpha.menu(target, e.clientX, e.clientY)
            },
          }
        : {}
    if (!edits || window.alpha.printing)
      return { class: 'ak-open', role: 'link', tabindex: '0', onclick: open, ...menu }
    let wait = 0
    return {
      ...menu,
      class: 'ak-open',
      role: 'link',
      tabindex: '0',
      onclick: () => {
        clearTimeout(wait)
        wait = setTimeout(open, 250)
      },
      ondblclick: (e) => {
        clearTimeout(wait)
        const node = e.currentTarget
        window.alpha.edit(target, node.querySelector('[data-value]') ?? node)
      },
    }
  }

  const tone = (t) => (TONES.has(t) ? ` ak-tone-${t}` : '')

  // ---- blocks ----
  function heading(h) {
    const main = el('div', {}, [
      el(h.level === 1 ? 'h1' : 'h2', { ...opener(h.open) }, [String(h.heading), info(h.note)]),
      noted(h.note),
    ])
    const aside =
      h.aside != null
        ? el('div', { class: 'ak-heading__aside' }, [
            el('strong', { ...opener(h.asideOpen), text: String(h.aside) }),
            h.asideNote ? el('p', { class: 'ak-note', text: String(h.asideNote) }) : null,
          ])
        : null
    return el('div', { class: `ak-heading${h.level === 1 ? ' ak-heading--title' : ''}` }, [
      main,
      aside,
    ])
  }

  // a change, or a list of them (on last month, on last year), each with its own words
  function changes(list) {
    const all = (Array.isArray(list) ? list : list ? [list] : []).filter(
      (c) => c && c.value != null,
    )
    return all.map((c) => {
      // a change in money says it as money (+$318)
      const n = isMoney(c.value) ? Number(c.value.amount) : Number(c.value)
      const size = isMoney(c.value)
        ? money({ ...c.value, amount: Math.abs(n) })
        : fmt(Math.abs(n), c.unit)
      const better = c.better === 'down' ? n < 0 : n > 0
      return el('div', { class: `ak-change ${n === 0 ? '' : better ? 'ak-up' : 'ak-down'}` }, [
        el('span', { text: `${n > 0 ? '+' : n < 0 ? '−' : ''}${size}` }),
        c.label ? el('span', { class: 'ak-change__label', text: ` ${c.label}` }) : null,
      ])
    })
  }

  function stat(s) {
    const value = el('div', { class: `ak-stat__value${tone(s.tone)}` }, [
      el('span', { 'data-value': true, text: fmt(s.value, s.unit) }),
      s.of != null ? el('span', { class: 'ak-stat__of', text: ` / ${fmt(s.of, s.unit)}` }) : null,
    ])
    const open = s.open ?? sourceOf(s.value)
    return el('div', { ...opener(open), class: open ? 'ak-stat ak-open' : 'ak-stat' }, [
      el('div', { class: 'ak-stat__label', text: String(s.label ?? '') }),
      value,
      ...changes(s.change),
      s.note ? el('div', { class: 'ak-note', text: String(s.note) }) : null,
    ])
  }
  const stats = (list) => el('div', { class: 'ak-stats' }, list.map(stat))

  // what helps with a title sits in the ⓘ beside it (R10); on paper, under it
  function info(note) {
    if (note == null || note === '') return null
    return el('span', { class: 'ak-info', 'data-tip': String(note), tabindex: '0' }, ['ⓘ'])
  }
  const noted = (note) =>
    note == null || note === ''
      ? null
      : el('p', { class: 'ak-note ak-printed', text: String(note) })

  function titled(title, note, body, extra = '') {
    return el('section', { class: `ak-card${extra}` }, [
      title ? el('h3', { class: 'ak-title' }, [String(title), info(note)]) : null,
      title ? noted(note) : null,
      body,
      !title && note ? el('p', { class: 'ak-note', text: String(note) }) : null,
    ])
  }

  // Rows past five fold under "All N ›" (L53), opened in place; printed, every row shows.
  const FOLD_PAST = 5
  function folding(items, fold) {
    if (fold === false || items.length <= FOLD_PAST) return null
    for (const n of items.slice(FOLD_PAST)) n.classList.add('ak-more')
    const mark = el('span', { class: 'ak-fold__mark', text: '›' })
    const button = el('button', { type: 'button', class: 'ak-fold' }, [
      `All ${items.length} `,
      mark,
    ])
    button.addEventListener('click', () => {
      const open = !button.classList.contains('ak-fold--open')
      button.classList.toggle('ak-fold--open', open)
      for (const n of items.slice(FOLD_PAST)) n.classList.toggle('ak-more', !open)
      window.alpha?.fit?.()
    })
    return button
  }

  // One card holding a section's blocks (L31): its name in the head, with its ⓘ and its aside.
  function section(s, width) {
    const head = el('h3', { class: 'ak-title ak-section__title' }, [
      el('span', {}, [String(s.title ?? ''), info(s.note)]),
      s.aside != null ? el('span', { class: 'ak-section__aside', text: String(s.aside) }) : null,
    ])
    return el('section', { class: 'ak-card ak-section' }, [
      head,
      noted(s.note),
      ...(s.blocks ?? []).filter((b) => b != null).map((b) => block(b, width - 34)),
    ])
  }

  function cell(v, unit) {
    // a made tab's value, or one row's: a click opens where it came from, a double-click edits it
    const from = sourceOf(v)
    if (from) {
      const x = plain(v)
      return {
        text: fmt(x, unit),
        numeric: typeof x === 'number' || isMoney(x),
        attrs: { ...opener(from), class: 'ak-open' },
        tone: v.tone,
      }
    }
    if (v != null && typeof v === 'object' && !isMoney(v)) {
      const text = `${fmt(v.value, unit)}${v.of != null ? ` / ${fmt(v.of, unit)}` : ''}`
      return {
        text,
        numeric: v.value == null || typeof v.value === 'number' || isMoney(v.value),
        attrs: { title: v.note ?? null, ...opener(v.open) },
        tone: v.tone,
      }
    }
    return { text: fmt(v, unit), numeric: typeof v === 'number' || isMoney(v), attrs: {} }
  }

  function table(t) {
    const rows = t.rows ?? []
    const columns = t.columns ?? (rows[0] ? Object.keys(rows[0]).map((field) => ({ field })) : [])
    if (!rows.length)
      return titled(t.title, t.note, el('p', { class: 'ak-empty', text: 'Nothing to show yet.' }))
    const numeric = columns.map((c) =>
      rows.some((r) => {
        const v = r[c.field]
        return cell(v, c.unit).numeric && v != null && typeof v !== 'string'
      }),
    )
    const head = el(
      'tr',
      {},
      columns.map((c, i) =>
        el('th', {
          class: numeric[i] ? 'ak-num' : null,
          text: `${c.label ?? c.field}${c.unit && c.unit !== '%' ? ` (${c.unit})` : ''}`,
        }),
      ),
    )
    const body = rows.map((r) =>
      el(
        'tr',
        {},
        columns.map((c, i) => {
          const x = cell(r[c.field], c.unit)
          return el('td', { class: `${numeric[i] ? 'ak-num' : ''}${tone(x.tone)}` }, [
            el('span', { ...x.attrs, text: x.text }),
          ])
        }),
      ),
    )
    const scroll = el('div', { class: 'ak-scroll' }, [
      el('table', { class: 'ak-table' }, [el('thead', {}, [head]), el('tbody', {}, body)]),
      folding(body, t.fold),
    ])
    return titled(t.title, t.note, scroll)
  }

  function list(l) {
    const items = l.items ?? []
    const lines = items.map((i) =>
      el('li', { class: tone(i.tone).trim() || null }, [
        el('span', { ...opener(i.open), text: String(i.text ?? '') }),
      ]),
    )
    const body = items.length
      ? el('div', {}, [el('ul', { class: 'ak-list' }, lines), folding(lines, l.fold)])
      : el('p', { class: 'ak-empty', text: 'Nothing to show yet.' })
    return titled(l.title, l.note, body)
  }

  function card(c) {
    return titled(
      c.title,
      null,
      el('p', { class: 'ak-text', text: String(c.text ?? '') }),
      ' ak-card--box',
    )
  }

  const nice = (max) => {
    if (!(max > 0)) return { top: 1, step: 0.25 }
    const raw = max / 4
    const pow = 10 ** Math.floor(Math.log10(raw))
    const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw)
    return { top: Math.ceil(max / step) * step, step }
  }

  // A chart: bars and lines over the same rows, a series on the right-hand axis when it says so
  // (revenue as bars, its margin as a line); a dashed goal line on the left axis.
  function chart(c, width) {
    const rows = c.rows ?? []
    const series = (c.series ?? []).map((s, i) => ({
      ...s,
      kind: s.kind ?? (c.kind === 'bar' ? 'bar' : 'line'),
      right: s.axis === 'right',
      colour: `var(${SERIES[i % SERIES.length]})`,
    }))
    if (!rows.length || !series.length)
      return titled(c.title, c.note, el('p', { class: 'ak-empty', text: 'Nothing to draw yet.' }))
    // bars stacked into one column a row, when the chart says so (G7)
    const stacked = !!c.stacked && series.filter((s) => s.kind === 'bar').length > 1
    // a value's one tip (G6): the value, its series, where it comes from, how, and as of when
    const asOf = new Date().toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
    const tipOf = (r, s, v, ax) =>
      [
        `${isDate(r[c.x]) ? day(r[c.x]) : r[c.x]}: ${ax.label(v)}`,
        series.length > 1 ? String(s.label ?? s.field) : null,
        c.from ? `From ${c.from}` : null,
        s.how ?? c.how ?? null,
        `As of ${asOf}`,
      ]
        .filter(Boolean)
        .join('\n')
    const legend =
      series.length > 1
        ? el(
            'div',
            { class: 'ak-legend' },
            series.map((s) =>
              el('span', {}, [
                styled(el('i'), `background: ${s.colour}`),
                el('span', { text: `${s.label ?? s.field}${s.right ? ' (right)' : ''}` }),
              ]),
            ),
          )
        : null
    // one scale per axis, from the values its series carry
    const axisOf = (list, withTarget) => {
      if (!list.length) return null
      let max = 0
      let min = 0
      for (const s of list)
        for (const r of rows) {
          const v = num(r[s.field])
          if (!Number.isNaN(v)) {
            max = Math.max(max, v)
            min = Math.min(min, v)
          }
        }
      // stacked bars reach as high as their sum
      if (stacked)
        for (const r of rows) {
          const sum = list
            .filter((s) => s.kind === 'bar')
            .reduce((a, s) => a + Math.max(0, num(r[s.field]) || 0), 0)
          max = Math.max(max, sum)
        }
      if (withTarget && c.target?.value != null) max = Math.max(max, Number(c.target.value))
      const scale = nice(Math.max(max, -min, 0))
      const first = list[0]
      const money = rows.some((r) => isMoney(plain(r[first.field])))
      return {
        top: scale.top,
        bottom: min < 0 ? -nice(-min).top : 0,
        step: scale.step,
        label: (v) => (money ? money_(v) : fmt(v, first.unit)),
      }
    }
    const money_ = (v) => money({ amount: v })
    const L =
      axisOf(
        series.filter((s) => !s.right),
        true,
      ) ?? axisOf(series, true)
    const R = axisOf(
      series.filter((s) => s.right),
      false,
    )
    const H = 220
    const width_ = (ax) =>
      ax ? 10 + Math.max(ax.label(ax.top).length, ax.label(ax.bottom).length) * 6.5 : 12
    const padL = width_(L)
    const padR = R ? width_(R) : 12
    const padT = 10
    const padB = 26
    const W = Math.max(280, width)
    const iw = W - padL - padR
    const ih = H - padT - padB
    const n = rows.length
    const bars = series.filter((s) => s.kind === 'bar')
    const anyBar = bars.length > 0
    const px = (i) =>
      anyBar ? padL + (i + 0.5) * (iw / n) : padL + (n === 1 ? iw / 2 : (i * iw) / (n - 1))
    const py = (v, ax) => padT + ih - ((v - ax.bottom) / (ax.top - ax.bottom)) * ih
    const g = svg('svg', { class: 'ak-svg', viewBox: `0 0 ${W} ${H}`, width: W, height: H })
    const steps = Math.round((L.top - L.bottom) / L.step)
    for (let k = 0; k <= steps; k++) {
      const t = L.bottom + k * L.step
      const y = py(t, L)
      g.append(
        svg('line', {
          x1: padL,
          x2: W - padR,
          y1: y,
          y2: y,
          class: Math.abs(t) < 1e-9 ? 'ak-axis' : 'ak-grid',
        }),
      )
      g.append(
        svg('text', { x: padL - 6, y: y + 4, class: 'ak-tick ak-tick--l', text: L.label(t) }),
      )
      if (R) {
        // the right axis names the same heights in its own units
        const v = R.bottom + ((t - L.bottom) / (L.top - L.bottom)) * (R.top - R.bottom)
        g.append(svg('text', { x: W - padR + 6, y: y + 4, class: 'ak-tick', text: R.label(v) }))
      }
    }
    const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 58))))
    rows.forEach((r, i) => {
      if (i % every !== 0 && i !== n - 1) return
      const x = r[c.x]
      g.append(
        svg('text', {
          x: px(i),
          y: H - 7,
          class: 'ak-tick ak-tick--x',
          text: isDate(x) ? day(x) : String(x ?? ''),
        }),
      )
    })
    if (c.target?.value != null) {
      const ty = py(Number(c.target.value), L)
      g.append(svg('line', { x1: padL, x2: W - padR, y1: ty, y2: ty, class: 'ak-target' }))
      g.append(
        svg('text', {
          x: W - padR - 2,
          y: ty - 5,
          class: 'ak-tick ak-tick--target',
          text: String(c.target.label ?? `goal ${L.label(c.target.value)}`),
        }),
      )
    }
    const bw = anyBar ? Math.max(2, ((iw / n) * 0.62) / (stacked ? 1 : bars.length)) : 0
    const under = rows.map(() => 0) // stacked: how high a row's column already reaches
    bars.forEach((s, bi) => {
      const ax = s.right && R ? R : L
      rows.forEach((r, i) => {
        const v = num(r[s.field])
        if (Number.isNaN(v)) return
        const x = stacked ? px(i) - bw / 2 : px(i) - (bw * bars.length) / 2 + bi * bw
        const base = stacked ? under[i] : 0
        if (stacked) under[i] += Math.max(0, v)
        const y0 = py(base, ax)
        const y = py(base + v, ax)
        const past = c.current != null && String(r[c.x]) !== String(c.current)
        g.append(
          opens(
            svg(
              'rect',
              {
                x,
                y: Math.min(y, y0),
                width: Math.max(1, bw - 1),
                height: Math.abs(y0 - y),
                rx: 1.5,
                style: `fill: ${s.colour}${past ? '; fill-opacity: 0.32' : ''}`,
              },
              [svg('title', { text: tipOf(r, s, v, ax) })],
            ),
            r[s.field],
          ),
        )
      })
    })
    for (const s of series.filter((x) => x.kind !== 'bar')) {
      const ax = s.right && R ? R : L
      let run = []
      const flush = () => {
        if (run.length)
          g.append(
            svg('polyline', {
              points: run.join(' '),
              class: 'ak-line',
              style: `stroke: ${s.colour}`,
            }),
          )
        run = []
      }
      rows.forEach((r, i) => {
        const v = num(r[s.field])
        if (Number.isNaN(v)) flush()
        else run.push(`${px(i)},${py(v, ax)}`)
      })
      flush()
      if (n <= 40)
        rows.forEach((r, i) => {
          const v = num(r[s.field])
          if (Number.isNaN(v)) return
          const from = sourceOf(r[s.field])
          g.append(
            opens(
              svg(
                'circle',
                { cx: px(i), cy: py(v, ax), r: from ? 3.5 : 2, style: `fill: ${s.colour}` },
                [svg('title', { text: tipOf(r, s, v, ax) })],
              ),
              r[s.field],
            ),
          )
        })
    }
    const flat = el('div', {}, [legend, g])
    // bars of several series over time may also stand in 3D (chart3d.js, L55), flat first
    const three =
      window.alphaKit?.chart3d &&
      bars.length > 1 &&
      !series.some((s) => s.right || s.kind !== 'bar')
    const body = three
      ? window.alphaKit.chart3d({
          rows,
          x: c.x,
          series: bars,
          flat,
          legend,
          width: W,
          tipOf,
          axis: L,
        })
      : flat
    return titled(c.title, c.note, looks(c, rows, series, body), ' ak-chart')
  }

  // A bar or a point whose value came from somewhere opens it beside the page, as a figure does.
  function opens(node, value) {
    const from = sourceOf(value)
    if (!from || window.alpha?.printing) return node
    node.classList.add('ak-open')
    node.addEventListener('click', () => window.alpha.open(from))
    return node
  }

  // A chart's two looks (Kenil, 1 Dec): the chart, or its numbers as a table, a line a row and a
  // column a series, each value opening where it came from. The look picked stays through redraws;
  // on paper, the chart.
  const LOOKS = new Map()
  function looks(c, rows, series, chartNode) {
    if (window.alpha?.printing) return chartNode
    const id = `${c.title ?? ''}|${c.x}|${series.map((s) => s.field).join(',')}`
    const numbers = table({
      columns: [
        { field: c.x, label: '' },
        ...series.map((s) => ({ field: s.field, label: s.label ?? s.field, unit: s.unit })),
      ],
      rows: rows.map((r) => ({ ...r, [c.x]: isDate(r[c.x]) ? day(r[c.x]) : r[c.x] })),
      fold: false,
    })
    const holder = el('div', {}, [LOOKS.get(id) === 'table' ? numbers : chartNode])
    const pick = (look) => {
      LOOKS.set(id, look)
      holder.replaceChildren(look === 'table' ? numbers : chartNode)
      for (const b of switcher.querySelectorAll('button'))
        b.setAttribute('aria-pressed', String(b.dataset.look === look))
      window.alpha?.fit?.()
    }
    // the same switch as Flat or 3D (chart3d.js): the look shown is pressed
    const switcher = el('div', { class: 'ak-looks', role: 'group', 'aria-label': 'Show as' }, [
      el('span', { class: 'ak-looks__gap' }),
      ...['Chart', 'Table'].map((words) => {
        const look = words.toLowerCase()
        const b = el('button', {
          type: 'button',
          class: 'ak-look',
          'aria-pressed': String((LOOKS.get(id) ?? 'chart') === look),
          'data-look': look,
          text: words,
        })
        b.addEventListener('click', () => pick(look))
        return b
      }),
    ])
    return el('div', { class: 'ak-chart-looks' }, [switcher, holder])
  }

  // A button that asks Alpha, in the person's words, from this page; the page itself writes
  // nothing. {button: {label: 'Draft this month’s insights', says: 'Draft the key insights…'}}
  // On a row's tab it may run one of the module's automations on that row instead, as a row's own
  // button does: {button: {label: 'Add the next month', runs: 'Add the next month'}}, the window
  // running it through its own door, as the person (tabs on every row, step 4).
  function button(b) {
    if (window.alpha?.printing && !window.alphaLooking) return null
    const node = el('button', {
      class: 'ak-button',
      type: 'button',
      text: String(b.label ?? b.says ?? b.runs),
    })
    node.addEventListener('click', () => {
      if (b.runs) window.alpha.run(String(b.runs))
      else window.alpha.say(String(b.says ?? b.label), b.agent ? String(b.agent) : undefined)
      node.disabled = true
      node.textContent = b.runs ? 'Started' : 'Asked Alpha'
    })
    return el('div', { class: 'ak-actions' }, [node])
  }

  // A form on a row's tab: the row's fields it names, with their values now, set as the person on
  // Save through the window's own door; a choice is picked from its choices. The page writes nothing.
  // {form: {fields: ['Books', 'Notes'], label: 'Save'}}; with adds, a new row of a table that links
  // to this row each time: {form: {adds: 'Client notes', fields: ['Note'], label: 'Add'}}
  function form(f) {
    if (window.alpha?.printing && !window.alphaLooking) return null
    // a block, never a <form>: the page's frame allows no form to submit, so Save is a button
    const box = el('div', { class: 'ak-card ak-form' }, [el('p', { class: 'ak-note', text: '…' })])
    const shown = (v) =>
      v == null ? '' : typeof v === 'object' && 'amount' in v ? String(v.amount) : String(v)
    window.alpha
      .form((f.fields ?? []).map(String), f.adds ? String(f.adds) : undefined)
      .then((fields) => {
        const inputs = fields.map((x) => {
          const input =
            x.kind === 'choice'
              ? el(
                  'select',
                  { name: x.name },
                  ['', ...x.choices].map((c) => {
                    const o = el('option', { value: c, text: c || '—' })
                    if (c === shown(x.value)) o.selected = true
                    return o
                  }),
                )
              : el('input', { name: x.name, value: shown(x.value) })
          return { x, input }
        })
        const save = el('button', {
          class: 'ak-button',
          type: 'button',
          text: String(f.label ?? 'Save'),
        })
        box.replaceChildren(
          ...inputs.map(({ x, input }) =>
            el('label', { class: 'ak-form__field' }, [el('span', { text: x.name }), input]),
          ),
          el('div', { class: 'ak-actions' }, [save]),
        )
        window.alpha.fit?.()
        const submit = () => {
          const values = {}
          for (const { x, input } of inputs)
            if (input.value !== shown(x.value)) values[x.name] = input.value
          if (!Object.keys(values).length) return
          // a form that adds: a new row each time, linked to this row; the boxes empty again
          if (f.adds) {
            window.alpha.add(String(f.adds), values)
            for (const { input } of inputs) input.value = ''
            return
          }
          window.alpha.set(values)
          save.disabled = true
          save.textContent = 'Saved'
        }
        save.addEventListener('click', submit)
        for (const { input } of inputs)
          input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') submit()
          })
      })
      .catch((err) =>
        box.replaceChildren(el('p', { class: 'ak-note', text: String(err.message ?? err) })),
      )
    return box
  }

  function grid(gr, width) {
    const columns = Math.max(1, Math.min(4, gr.columns ?? 2))
    const narrow = width < 640
    const inner = narrow ? width : (width - 16 * (columns - 1)) / columns
    return styled(
      el(
        'div',
        { class: 'ak-grid' },
        (gr.blocks ?? []).map((b) => block(b, inner - 34)),
      ),
      `grid-template-columns: repeat(${narrow ? 1 : columns}, minmax(0, 1fr))`,
    )
  }

  function block(b, width) {
    if (b == null) return null
    if (typeof b === 'string') return el('p', { class: 'ak-text', text: b })
    if (b.problem != null)
      return el('div', { class: 'ak-card ak-problem' }, [
        el('p', { text: `This page could not draw itself: ${b.problem}` }),
      ])
    if (b.heading != null) return heading(b)
    if (b.stat) return stats([b.stat])
    if (b.stats) return stats(b.stats)
    if (b.chart) return chart(b.chart, width)
    if (b.table) return table(b.table)
    if (b.list) return list(b.list)
    if (b.card) return card(b.card)
    if (b.section) return section(b.section, width)
    if (b.grid) return grid(b.grid, width)
    if (b.button) return button(b.button)
    if (b.form) return form(b.form)
    if (b.text != null)
      return el('p', {
        ...opener(sourceOf(b.text)),
        class: sourceOf(b.text) ? 'ak-text ak-open' : 'ak-text',
        text: String(plain(b.text) ?? ''),
      })
    for (const [name, draw] of Object.entries(EXTRA)) if (b[name]) return draw(b[name], width)
    // a module's own component (components/<name>.js), drawn only when no standard block fits
    for (const [name, draw] of Object.entries(COMPONENTS))
      if (b[name] != null) {
        try {
          return draw(b[name], { ...componentKit, width }) ?? null
        } catch (err) {
          return el('div', { class: 'ak-card ak-problem' }, [
            el('p', {
              text: `The ${name} component could not draw itself: ${err?.message ?? err}`,
            }),
          ])
        }
      }
    return el('p', {
      class: 'ak-empty',
      text: `A block the kit does not know: ${Object.keys(b).join(', ')}`,
    })
  }

  function choosers(inputs, choose, printing) {
    if (!inputs.size) return null
    return el(
      'div',
      { class: 'ak-choosers' },
      [...inputs].map(([name, i]) => {
        if (printing)
          return el('span', { class: 'ak-chooser' }, [
            el('span', { class: 'ak-chooser__label', text: `${i.label} ` }),
            el('strong', { text: i.value }),
          ])
        const select = el(
          'select',
          { 'aria-label': i.label },
          i.options.map((o) => el('option', { value: o, selected: o === i.value, text: o })),
        )
        select.addEventListener('change', () => choose(name, select.value))
        return el('label', { class: 'ak-chooser' }, [
          el('span', { class: 'ak-chooser__label', text: i.label }),
          select,
        ])
      }),
    )
  }

  // A heading and the block after it stay together, on screen and on a printed page.
  function kept(nodes, given) {
    const out = []
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]
      if (!node) continue
      if (given[i]?.heading != null && nodes[i + 1] && given[i + 1]?.heading == null) {
        out.push(el('div', { class: 'ak-keep' }, [node, nodes[i + 1]]))
        i++
      } else out.push(node)
    }
    return out
  }

  const EXTRA = {} // blocks of their own files (doc.js): name → draw(spec, width)
  const isDocument = () =>
    document.querySelector('meta[name="alpha-look"]')?.getAttribute('content') === 'document'

  let root = null
  let desk = null
  function draw(blocks, { inputs, choose, printing }) {
    const doc = isDocument()
    if (!root) {
      document.body.classList.toggle('ak-doc', doc)
      desk = doc ? el('div', { class: 'ak-desk' }) : null
      root = el('main', { class: doc ? 'ak-page ak-sheet' : 'ak-page' })
      document.body.append(...[desk, root].filter(Boolean))
    }
    const css = getComputedStyle(root)
    const inner =
      (root.clientWidth || document.documentElement.clientWidth - 56) -
      (doc ? Number.parseFloat(css.paddingLeft) + Number.parseFloat(css.paddingRight) : 0)
    const width = doc ? inner : inner - 34
    const given = blocks.filter((b) => b != null)
    const nodes = kept(
      given.map((b) => block(b, width)),
      given,
    )
    const chooser = choosers(inputs, choose, printing)
    if (doc) {
      // a document's choosers sit on the desk above it, never on the printed page
      desk.replaceChildren(...(chooser && !printing ? [chooser] : []))
      root.replaceChildren(...nodes)
    } else root.replaceChildren(...[chooser, ...nodes].filter(Boolean))
  }

  // A module's custom components (tabs on every row, step 5): each a file components/<name>.js that
  // registers one kind of block, used as a standard block is ({ timeline: { ... } }). It draws with
  // the kit's own parts, so its values open, edit and right-click as any other; its look is the
  // kit's: the page walls hold it (no colours, fonts or styles of its own), and place() alone sets
  // where and how big a thing is.
  const COMPONENTS = {}
  const LAYOUT = new Set([
    'width',
    'height',
    'minWidth',
    'maxWidth',
    'minHeight',
    'maxHeight',
    'left',
    'top',
    'right',
    'bottom',
    'flex',
    'flexBasis',
    'gap',
    'gridColumn',
    'gridRow',
    'gridTemplateColumns',
    'gridTemplateRows',
  ])
  const CHOICES = {
    position: ['relative', 'absolute'],
    display: ['block', 'flex', 'grid', 'inline-block', 'none'],
    flexDirection: ['row', 'column'],
    alignItems: ['start', 'center', 'end', 'stretch', 'baseline'],
    justifyContent: ['start', 'center', 'end', 'space-between'],
  }
  const SIZE =
    /^(-?\d+(\.\d+)?(px|%|fr|rem|em)?|auto|repeat\(\d+, *[\d.]+fr\)|\d+ *\/ *\d+|span \d+)$/
  function place(node, props) {
    for (const [k, v] of Object.entries(props ?? {})) {
      const value = typeof v === 'number' ? `${v}px` : String(v)
      if (CHOICES[k] ? CHOICES[k].includes(value) : LAYOUT.has(k) && SIZE.test(value))
        node.style[k] = value
      else throw new Error(`place() sets where and how big, never ${k}: ${value}`)
    }
    return node
  }
  const componentKit = { el, svg, fmt, money, num, plain, opener, sourceOf, tone, place }
  function component(name, draw) {
    if (!/^[a-z][a-z0-9-]*$/.test(String(name)) || typeof draw !== 'function') return
    COMPONENTS[name] = draw
  }

  window.alphaKit = {
    draw,
    component,
    fmt,
    money,
    // for doc.js's blocks
    blocks: EXTRA,
    parts: { el, svg, styled, opener, sourceOf, tone, changes, titled, isMoney, num, isDate, day },
  }
  // a page formats its own words the same way: alpha.fmt(value, unit), alpha.money(value)
  if (window.alpha) Object.assign(window.alpha, { fmt, money })
})()
