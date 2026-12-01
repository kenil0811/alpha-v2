// A page's runtime inside its frame: `alpha`, the page's one way out of the frame.
// A page asks for its module's rows and their history, offers choosers (a month, a client), asks
// the window to open rows, and draws Alpha's blocks with `alpha.page`. In the window, questions go
// to the window by message; printed, to the core that prints it. Nothing here can write: a
// double-click on a value only tells the window where it is, and the window's own editor writes
// what the person types.
;(() => {
  const asked = new Map()
  let seq = 0
  const printing = typeof window.alphaAsk === 'function'
  // printed: the choices the window had when the person asked for the PDF
  const given = window.alphaInputs ?? {}
  const inputs = new Map()
  let maker = null
  let blocks = []
  let drawnWidth = 0

  const post = (message) => {
    if (!printing) parent.postMessage(message, '*')
  }

  const ask = (op, args) => {
    if (printing)
      return window.alphaAsk(JSON.stringify({ op, args })).then((text) => {
        const answer = JSON.parse(text)
        if (answer.problem) throw new Error(answer.problem)
        return answer.value
      })
    return new Promise((resolve, reject) => {
      seq += 1
      asked.set(seq, { resolve, reject })
      post({ alpha: 'ask', id: seq, op, args })
    })
  }

  window.addEventListener('message', (e) => {
    if (e.source !== parent) return
    const m = e.data ?? {}
    if (m.alpha === 'answer' && asked.has(m.id)) {
      const waiting = asked.get(m.id)
      asked.delete(m.id)
      if (m.problem) waiting.reject(new Error(m.problem))
      else waiting.resolve(m.value)
    } else if (m.alpha === 'theme') {
      const root = document.documentElement
      for (const [name, value] of Object.entries(m.vars ?? {})) root.style.setProperty(name, value)
      root.dataset.theme = m.dark ? 'dark' : 'light'
      draw()
    } else if (m.alpha === 'refresh') {
      // the module's rows changed: the page asks again
      run()
    }
  })

  const values = () => Object.fromEntries([...inputs].map(([name, i]) => [name, i.value]))

  // A chooser: its value now, the first option unless the person picked another.
  const input = (name, spec = {}) => {
    const options = (spec.options ?? []).map(String)
    const was = inputs.get(name)
    const want = was?.value ?? given[name] ?? (spec.value == null ? options[0] : String(spec.value))
    inputs.set(name, {
      label: spec.label ?? name,
      options,
      value: options.includes(want) ? want : options[0],
    })
    return inputs.get(name).value
  }

  const choose = (name, value) => {
    const i = inputs.get(name)
    if (!i) return
    i.value = value
    post({ alpha: 'inputs', values: values() })
    run()
  }

  // the page's own height, not the frame's: the window sizes the frame to it
  const height = () =>
    post({ alpha: 'height', height: Math.ceil(document.body.getBoundingClientRect().height) })

  function draw() {
    if (!window.alphaKit) return
    drawnWidth = document.documentElement.clientWidth
    window.alphaKit.draw(blocks, { inputs, choose, printing })
    height()
  }

  let runs = 0
  function run() {
    if (!maker) return
    runs += 1
    const mine = runs
    Promise.resolve()
      .then(() => maker())
      .then(
        (made) => {
          if (mine === runs) blocks = Array.isArray(made) ? made : []
        },
        (err) => {
          if (mine === runs) blocks = [{ problem: String(err?.message ?? err) }]
        },
      )
      .then(() => {
        if (mine !== runs) return
        draw()
        post({ alpha: 'inputs', values: values() })
        // printed or looked at: drawn, in its fonts
        document.fonts.ready.then(() => {
          window.alphaReady = true
        })
      })
  }

  // a chart redraws for a new width; anything else only says its height, the page's own as it
  // grows or shrinks too (a fold opened, a chart drawn late), so the frame never scrolls of its own
  const watch = () => {
    const seen = new ResizeObserver(() => {
      if (document.documentElement.clientWidth !== drawnWidth) draw()
      else height()
    })
    seen.observe(document.documentElement)
    seen.observe(document.body)
  }

  window.alpha = {
    rows: (table) => ask('rows', { table }),
    // the row a tab is drawn for: its values, its relations by name, and what links to it
    row: () => ask('row', { record: window.alphaRecord ?? '' }),
    // what a made tab's maker made for this row and the choice shown, with asOf; none yet: null
    // a block filled in after the page drew (a tab's form) says the page's new height
    fit: () => height(),
    // the fields of this row a page's form sets: their kinds, choices and values now
    form: (fields, adds) =>
      ask('form', { record: window.alphaRecord ?? '', fields, ...(adds ? { adds } : {}) }),
    // a form's Save, or a button that runs one of the module's automations on this row: the window
    // does it through its own doors, as the person
    set: (values) => post({ alpha: 'set', values }),
    add: (table, values) => post({ alpha: 'add', table, values }),
    run: (button) => post({ alpha: 'run', button }),
    // a row's value right-clicked: the window shows that row's menu where the pointer is
    menu: (target, x, y) => post({ alpha: 'menu', target, x, y }),
    tab: () =>
      ask('tab', {
        record: window.alphaRecord ?? '',
        choice: window.alphaChoice ?? {},
        version: window.alphaVersion ?? '',
      }),
    history: (table, field) => ask('history', { table, field }),
    input,
    open: (target) => post({ alpha: 'open', target }),
    // a value to edit in place: where it is drawn, for the window to put its editor over it
    edit: (target, node) => {
      const r = node.getBoundingClientRect()
      post({ alpha: 'edit', target, box: { x: r.left, y: r.top, w: r.width, h: r.height } })
    },
    say: (words, agent) => post({ alpha: 'say', words, ...(agent ? { agent } : {}) }),
    page: (fn) => {
      if (!maker) watch()
      maker = fn
      run()
    },
    printing,
    // the record it is drawn for, on that record's page: its row's id; none on its module's tab
    record: window.alphaRecord ?? null,
  }
})()
