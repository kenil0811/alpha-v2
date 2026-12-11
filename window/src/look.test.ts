// The look is the tokens' (app.css): no screen names a colour of its own or invents a text size.
// Tailwind's palette is switched off, so a raw colour would draw nothing; an arbitrary size or
// colour would still draw, which is why this fails both.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ACTS } from './acts.tsx'
import { IconButton } from './ui/button.tsx'
import { NEVER_SAY } from './vocabulary.ts'

const SRC = import.meta.dirname

const PALETTE =
  'neutral|gray|slate|zinc|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black'
const UTILITY =
  'bg|text|border|ring|ring-offset|divide|decoration|fill|stroke|outline|placeholder|from|via|to|shadow|accent|caret'
const RULES: [string, RegExp][] = [
  [
    'a colour of Tailwind’s own palette',
    new RegExp(`(?<![\\w-])(?:${UTILITY})-(?:${PALETTE})(?:-\\d{2,3})?(?:/\\d+)?(?![\\w-])`, 'g'),
  ],
  ['an invented text size or spacing of type', /(?<![\w-])(?:text|leading|tracking)-\[[^\]]*\]/g],
  // the seven sizes are xs, sm, md, base, lg, xl and 2xl; any other draws no size at all
  ['a text size that is not one of the seven', /(?<![\w-])text-(?:[3-9]xl|xxs)(?![\w-])/g],
  ['an invented colour', /(?<![\w-])(?:bg|border|ring|fill|stroke|decoration|outline)-\[[^\]]*\]/g],
  ['a colour written out', /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/g],
  // one layering scale: past a box's own order (z-0 to z-3), a layer is named
  [
    'a numbered layer: name it (z-(--z-raised), --z-panel, --z-overlay, --z-pop, --z-tip)',
    /(?<![\w-])-?z-(?:[4-9]|\d{2,}|\[[^\]]*\])(?![\w-])/g,
  ],
]

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name)
    if (e.isDirectory()) return files(p)
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [p] : []
  })
}

// The window's own screens and every plugin's: one look for all.
const PLUGINS = join(SRC, '..', '..', 'plugins')
function sources(dir: string): string[] {
  const screens = existsSync(PLUGINS)
    ? readdirSync(PLUGINS)
        .map((p) => join(PLUGINS, p, 'window'))
        .filter((w) => existsSync(w))
        .flatMap(files)
    : []
  return [...files(dir), ...screens]
}

describe('the window’s look', () => {
  it('uses only the tokens’ colours and sizes', () => {
    const found: string[] = []
    for (const file of sources(SRC)) {
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (/^\s*\/\//.test(line)) return
          for (const [what, re] of RULES)
            for (const m of line.matchAll(re))
              found.push(`${relative(SRC, file)}:${i + 1}: ${m[0]} (${what})`)
        })
    }
    expect(found).toEqual([])
  })

  // Serif only for the hero heading, a page's or a record's title, a section's title and big
  // numbers: on an h1, an h2 at xl, at 2xl, on tabular figures, or a reply's own top heading.
  it('keeps serif to titles and big numbers', () => {
    const MARK = { 'Conversation.tsx': 'Alpha’s mark, one serif letter' }
    const found: string[] = []
    for (const file of sources(SRC)) {
      const at = relative(SRC, file)
      if (at in MARK) continue
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (!/font-serif/.test(line) || /^\s*\/\//.test(line)) return
          const ok =
            /<h1\b/.test(line) ||
            (/<h2\b/.test(line) && /\btext-xl\b/.test(line)) ||
            /\btext-2xl\b/.test(line) ||
            /\btabular-nums\b/.test(line) ||
            line.match(/\S*font-serif/g)?.every((t) => t.includes('[&_h1]:'))
          if (!ok) found.push(`${at}:${i + 1}`)
        })
    }
    expect(found).toEqual([])
  })

  it('says only the agreed words', () => {
    const found: string[] = []
    for (const file of sources(SRC)) {
      if (!file.endsWith('.tsx')) continue // words a person reads are in the screens
      const text = readFileSync(file, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
        .replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
      // what a person can read: quoted words and the text between tags, never an import or an address
      const said = [
        ...text.matchAll(/(['"`])((?:(?!\1)[^\\\n]|\\.)*)\1/g),
        ...text.matchAll(/>([^<>{}=]*[A-Za-z][^<>{}=]*)</g),
      ]
      for (const m of said) {
        // what a template works out (${…}) is code; only its words around it are said
        const words = (m[2] ?? m[1] ?? '').replace(/\$\{[^}]*\}/g, ' ').trim()
        if (!words || /^(?:\.{0,2}\/|#\/|@|[\w-]+\.(?:tsx?|css)$)/.test(words)) continue
        if (/^[a-z][\w-]*$/.test(words)) continue // a key or an id, one word in code's case
        for (const [word, instead] of NEVER_SAY)
          if (word.test(words)) {
            const line = text.slice(0, m.index).split('\n').length
            found.push(`${relative(SRC, file)}:${line}: “${words.slice(0, 60)}” (say ${instead})`)
          }
      }
    }
    expect(found).toEqual([])
  })

  it('W5: one date helper: only time.ts writes out a date or a time', () => {
    const found = sources(SRC)
      .filter((f) => !f.endsWith(`${'/'}time.ts`))
      .flatMap((f) =>
        [
          ...readFileSync(f, 'utf8').matchAll(
            /toLocale(?:Date|Time)String\(|\.toLocaleString\(\w*,?\s*\{\s*(?:day|month|weekday|hour|year|dateStyle)/g,
          ),
        ].map((m) => `${relative(SRC, f)}: ${m[0]}`),
      )
    expect(found).toEqual([])
  })

  // an icon says nothing on its own: its label is what a screen reader and the tooltip say
  it('names every icon button', () => {
    const found: string[] = []
    for (const file of sources(SRC)) {
      const text = readFileSync(file, 'utf8')
      for (const m of text.matchAll(/<IconButton\b((?:[^>{]|\{[^}]*\})*)>/g))
        if (!/\slabel=(?:\{(?!\s*['"`]{2}\s*\})|"[^"\s])/.test(m[1] ?? ''))
          found.push(`${relative(SRC, file)}:${text.slice(0, m.index).split('\n').length}`)
    }
    expect(found).toEqual([])
  })
})

// The rules in docs/ui-rules.md that code can check, by their numbers there. A skipped one waits
// on its fix: turn it on in the same change.
const read = (file: string) => readFileSync(join(SRC, file), 'utf8')
const lines = (re: RegExp, keep: (file: string) => boolean = () => true) =>
  sources(SRC)
    .filter(keep)
    .flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, i) =>
          !/^\s*\/\//.test(line) && re.test(line) ? [`${relative(SRC, file)}:${i + 1}`] : [],
        ),
    )

// The lines where an element the browser draws gets a title, its own tip: a lowercase tag (an
// iframe's title is its name, read aloud, and stays) or one of our parts that hands its props to
// one. A component's own title prop (Section, Row, Confirm…) is not one.
const TO_DOM = /<([a-z][a-z0-9]*|Button|IconButton|Field|Topic)(?=[\s/>])/g
function browserTips(source: string): number[] {
  const text = source
    .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
  const found: number[] = []
  for (const m of text.matchAll(TO_DOM)) {
    if (m[1] === 'iframe') continue
    // the tag's own attributes: what sits outside any {…}, up to the > that closes it
    let own = ''
    let depth = 0
    let quote = ''
    for (let i = m.index + m[0].length; i < text.length; i++) {
      const c = text[i] ?? ''
      if (quote) {
        if (c === quote) quote = ''
      } else if (depth === 0 && (c === '"' || c === "'")) quote = c
      else if (c === '{') {
        if (depth === 0 && /^\{\s*\.\.\.\s*\{\s*title\b/.test(text.slice(i, i + 40)))
          own += ' title='
        depth++
      } else if (c === '}') depth--
      else if (depth === 0 && c === '>') break
      if (depth === 0) own += c
    }
    if (/\stitle=/.test(` ${own}`)) found.push(text.slice(0, m.index).split('\n').length)
  }
  return found
}

describe('the window’s rules (docs/ui-rules.md)', () => {
  it('R4: never the browser’s confirm, alert or prompt', () => {
    expect(lines(/(?<![\w.])(?:window\.)?(?:confirm|alert|prompt)\(/)).toEqual([])
  })

  it('A4: an icon button is labelled, read aloud and shown on hover in our one tooltip', () => {
    const html = renderToString(createElement(IconButton, { label: 'Close' }))
    expect(html).toContain('aria-label="Close"')
    expect(html).toContain('data-tip="Close"')
    expect(html).not.toContain('title=')
  })

  it('A4: no browser tip anywhere: a title on an element is our tooltip’s data-tip', () => {
    expect(browserTips('<span title="x">a</span>')).toEqual([1])
    expect(browserTips('<Button size="sm"\n  title={why}>Go</Button>')).toEqual([1])
    expect(browserTips('<div {...{ title: why }} />')).toEqual([1])
    expect(browserTips('<Section title="x" /><iframe title="x" /><b data-tip="x" />')).toEqual([])
    const found: string[] = []
    for (const file of sources(SRC))
      if (file.endsWith('.tsx'))
        for (const at of browserTips(readFileSync(file, 'utf8')))
          found.push(`${relative(SRC, file)}:${at}`)
    expect(found).toEqual([])
  })

  it('T7: the overflow glyph is the vertical ⋮', () => {
    expect(lines(/\b(?:MoreHorizontal|Ellipsis)\b/)).toEqual([])
  })

  it('L2: nothing is set in capitals; a small label is 12px sentence case', () => {
    expect(lines(/(?<![\w-])uppercase(?![\w-])/)).toEqual([])
  })

  it('T11: no bare <select> anywhere, the cell editor included', () => {
    expect(lines(/<select\b/)).toEqual([])
  })

  it('W4: labels are in sentence case', () => {
    // a capital after the first word is a name (Alpha, How to work…) or starts an example after a comma
    const NAMES = /^(?:Alpha|Mac|Second|Brain|Monday|Georgia|CSV|Excel|PDF|Terminal|PowerShell)\b/
    const found: string[] = []
    for (const file of sources(SRC)) {
      if (!file.endsWith('.tsx')) continue
      for (const m of readFileSync(file, 'utf8').matchAll(
        /\b(?:label|aria-label|title|placeholder)=(['"])([^'"]+)\1/g,
      )) {
        const words = (m[2] ?? '').split(' ')
        words.slice(1).forEach((w, i) => {
          if (!/^[A-Z][a-z]/.test(w) || NAMES.test(w) || w.includes('/')) return
          if (/[,:]$/.test(words[i] ?? '')) return
          found.push(`${relative(SRC, file)}: “${m[2]}”`)
        })
      }
    }
    expect(found).toEqual([])
  })

  it('S8: heights in dvh, never vh', () => {
    expect(lines(/\d+vh\b|(?<![\w-])(?:min-|max-)?h-screen\b/)).toEqual([])
  })

  it('L43: a press calls the core through useAct, so it shows it is working and goes once', () => {
    const found: string[] = []
    for (const file of sources(SRC)) {
      const text = readFileSync(file, 'utf8')
      for (const m of text.matchAll(/onClick=\{/g)) {
        // the handler, to the brace that closes it
        let depth = 1
        let i = (m.index ?? 0) + m[0].length
        while (depth > 0 && i < text.length) {
          if (text[i] === '{') depth++
          else if (text[i] === '}') depth--
          i++
        }
        const body = text.slice(m.index, i)
        if (/\bapi\.(?:post|get|upload)\(/.test(body) && !/\bact\(/.test(body))
          found.push(`${relative(SRC, file)}:${text.slice(0, m.index).split('\n').length}`)
      }
    }
    expect(found).toEqual([])
  })

  it('L14: what opens beside goes by the one opener, never an address set by hand', () => {
    expect(
      lines(
        /location\.(?:hash\s*=|assign\()\s*(?:fileHref\(|`#\/(?:tasks|people|run|card|automation|rule)\/|`#\/table\/\$\{[^}]+\}(?:\/\$\{target|\?only=))/,
        (f) => !f.endsWith('opened.ts'),
      ),
    ).toEqual([])
  })

  it('L51: an act wears its one icon beside its word', () => {
    const icon = new Map(ACTS.map((a) => [a.word, a.icon]))
    const found: string[] = []
    for (const file of sources(SRC)) {
      const text = readFileSync(file, 'utf8')
      for (const m of text.matchAll(
        /<([A-Z][A-Za-z0-9]+) className="[^"]*"\s*\/>\s*([A-Z][A-Za-z ]+?)\s*<\//g,
      )) {
        const want = icon.get(m[2] ?? '')
        if (want !== undefined && want !== m[1])
          found.push(
            `${relative(SRC, file)}:${text.slice(0, m.index).split('\n').length}: ${m[2]} wears ${m[1]}, not ${want}`,
          )
      }
    }
    expect(found).toEqual([])
  })

  it('L51: an act that leaves the firm or can’t be undone shows its word, never an icon alone', () => {
    const worded = ACTS.filter((a) => a.worded).map((a) => a.word)
    const alone = new RegExp(`(?:aria-label|\\blabel)="(?:${worded.join('|')})"`)
    // the composer's Send keeps a message in Alpha: it leaves nothing
    expect(lines(alone, (f) => !/(?:Composer|Home)\.tsx$/.test(f))).toEqual([])
  })

  it('L15: an icon leads its words; only ▾, ›, ✓ and ↗ trail them', () => {
    const trail = /^(?:Chevron(?:Down|Right|Up|Left|sUpDown)|Check|ArrowUpRight|ExternalLink)$/
    const found: string[] = []
    for (const file of sources(SRC)) {
      const text = readFileSync(file, 'utf8')
      for (const m of text.matchAll(
        />\s*([A-Za-z][A-Za-z’'.,: ]{0,59}|\{[^{}=()]{1,60}\})\s*<([A-Z][A-Za-z0-9]+) className="[^"]*\bsize-[^"]*"\s*\/>\s*<\//g,
      ))
        if (!trail.test(m[2] ?? ''))
          found.push(`${relative(SRC, file)}:${text.slice(0, m.index).split('\n').length}`)
    }
    expect(found).toEqual([])
  })

  it('R5: a refusal is a line beside the control, never only in a tip', () => {
    const found: string[] = []
    for (const file of sources(SRC)) {
      const text = readFileSync(file, 'utf8')
      // the core's no: what useAct keeps as problem, or an error's words
      const acts = /\buseAct\(/.test(text)
      for (const m of text.matchAll(/data-tip=\{([^}]*)\}/g))
        if (/\bwordsOf\(/.test(m[1] ?? '') || (acts && /\bproblem\b/.test(m[1] ?? '')))
          found.push(`${relative(SRC, file)}:${text.slice(0, m.index).split('\n').length}`)
    }
    expect(found).toEqual([])
  })

  it('L7: worded buttons end with the main act at the right edge, as on a Mac', () => {
    const found: string[] = []
    for (const file of sources(SRC)) {
      const text = readFileSync(file, 'utf8')
      const at = (i: number | undefined) =>
        `${relative(SRC, file)}:${text.slice(0, i).split('\n').length}`
      // a row of its own that starts with the main act, at the left: it is Foot (ui/foot.tsx)
      for (const m of text.matchAll(
        /<div className="(?![^"]*(?:justify-end|flex-row-reverse))flex\b[^"]*">\s*<Button\b[^>]*type="submit"/g,
      ))
        found.push(at(m.index))
      // the main act before the way out: the way out comes first
      for (const m of text.matchAll(/type="submit"[^>]*>[^<]*<\/Button>\s*<Button\b/g))
        found.push(at(m.index))
    }
    expect(found).toEqual([])
  })

  it('L53: one fold: no <details>, turned › or swapped chevrons outside ui/fold.tsx', () => {
    const own = (f: string) => relative(SRC, f) !== join('ui', 'fold.tsx')
    expect(lines(/<details\b|(?<![\w-])rotate-90(?![\w-])|group-open/, own)).toEqual([])
    const found: string[] = []
    for (const file of sources(SRC).filter(own)) {
      const text = readFileSync(file, 'utf8')
      for (const m of text.matchAll(
        /\?\s*\(?\s*<Chevron(?:Down|Right)\b[^<]{0,80}\/>\s*\)?\s*:\s*\(?\s*<Chevron(?:Down|Right)\b/g,
      ))
        found.push(`${relative(SRC, file)}:${text.slice(0, m.index).split('\n').length}`)
    }
    expect(found).toEqual([])
  })

  it('L54: one pager: only it steps left and right through a set (time steps by its own)', () => {
    const time = new Set(['ui/pages.tsx', 'ui/date-field.tsx', 'table/views/CalendarView.tsx'])
    const found = sources(SRC)
      .filter((f) => !time.has(relative(SRC, f).split('\\').join('/')))
      .filter((f) => {
        const text = readFileSync(f, 'utf8')
        return /\bChevronLeft\b/.test(text) && /\bChevronRight\b/.test(text)
      })
      .map((f) => relative(SRC, f))
    expect(found).toEqual([])
  })

  it('L31: every kind of waiting card draws through the one card, rests-on and all', () => {
    const kinds = [
      'CardBox.tsx',
      'FilingCard.tsx',
      'DraftCard.tsx',
      'MatchCard.tsx',
      'ReviewCard.tsx',
    ]
    const found = kinds.filter((k) => {
      const text = readFileSync(join(SRC, k), 'utf8')
      return !/<Card\b/.test(text) || !/restsOn=\{card\.restsOn\}/.test(text)
    })
    expect(found).toEqual([])
    // what a card says is the card's own place, never drawn by hand beside it
    expect(lines(/text-lg">\{card\.words\}/)).toEqual([])
  })

  it('L19: a chart series never wears a status colour, and its tip is the one tooltip', () => {
    const series = readFileSync(join(SRC, 'ui', 'chart.tsx'), 'utf8')
    expect(series).not.toMatch(/--(?:good|warn|bad)\b|\bbg-(?:good|warn|bad)\b|<title>/)
    const kit = readFileSync(
      join(SRC, '..', '..', 'core', 'src', 'pages', 'frame', 'kit.js'),
      'utf8',
    )
    expect(/const SERIES = \[([^\]]*)\]/.exec(kit)?.[1] ?? '').not.toMatch(/good|warn|bad/)
  })

  it('O1: Needs you is a list sized to its rows, the rest folded inside it; no pager, no faces', () => {
    const text = readFileSync(join(SRC, 'NeedsYou.tsx'), 'utf8')
    expect(text).toMatch(/<Fold\b/)
    expect(text).not.toMatch(/\bPages\b|<Avatar\b/)
  })

  it('L20: a card talks it over with the chat icon, never a worded Change something', () => {
    expect(lines(/^\s*Change something\s*$|>Change something</)).toEqual([])
  })

  it('S9: a status mark is the shared one, its words in its tip; none drawn by hand', () => {
    expect(
      lines(
        /rounded-full[^'"`]*\bbg-(?:good|warn|bad)(?![\w-])|\bbg-(?:good|warn|bad)(?![\w-])[^'"`]*rounded-full/,
        (f) => !relative(SRC, f).startsWith('ui/'),
      ),
    ).toEqual([])
  })

  it('R10: a screen explains itself in its ⓘ; a sentence on it is a step to take now', () => {
    // chat, cards, Set up Alpha's steps and the shared parts say things in sentences by design
    const allowed =
      /^(?:Conversation|Composer|CardBox|CardPage|\w*Card|NeedsYou|TaskThread|Assistant|Parts|SignIn|Join)\.tsx$|^story\/|^ui\//
    const found: string[] = []
    for (const file of sources(SRC)) {
      const at = relative(SRC, file)
      if (allowed.test(at)) continue
      const text = readFileSync(file, 'utf8')
      for (const m of text.matchAll(/<p\b([^>]*)>((?:[^<{]|\{[^{}]*\})*?)<\/p>/g)) {
        if (/\bdata-step\b/.test(m[1] ?? '')) continue
        const words = (m[2] ?? '').replace(/\{[^{}]*\}/g, ' ').match(/[A-Za-z’']+/g) ?? []
        // eight words or more, the number Kenil set (29 Nov)
        if (words.length >= 8) found.push(`${at}:${text.slice(0, m.index).split('\n').length}`)
      }
    }
    expect(found).toEqual([])
  })

  it('S4: a name renames from its right-click menu, never a double-click', () => {
    const names = ['Shell.tsx', 'RailEntries.tsx', 'Workspace.tsx', 'TableTab.tsx']
    expect(
      [...names, 'table/ViewTabs.tsx', 'ModuleMenu.tsx'].filter((f) =>
        read(f).includes('onDoubleClick'),
      ),
    ).toEqual([])
  })

  it('H3: no Find box in the header; ⌘K still finds', () => {
    expect(read('Shell.tsx')).not.toContain('aria-label="Find anything"')
  })

  it('A1: the assistant’s header has no Expand and no Open whole conversation', () => {
    expect(read('Assistant.tsx')).not.toMatch(/Expand to half|Open the whole conversation/)
  })

  it('L20: yes and no to one thing is the tick and the cross, never two worded buttons', () => {
    // no file with a worded Approve button and a worded Decline one; a card's plain Yes and No
    // reach their buttons only past isYesNo, which draws the tick and the cross
    const worded = (word: string) => new RegExp(`>\\s*${word}\\s*<|^\\s*${word}\\s*$`, 'm')
    const found: string[] = []
    for (const file of sources(SRC)) {
      const text = readFileSync(file, 'utf8').replace(/^\s*\/\/.*$/gm, '')
      if (worded('Approve').test(text) && worded('Decline').test(text))
        found.push(relative(SRC, file))
      if (/\{(?:answerWords|optionWords)\(o\)\}/.test(text) && !text.includes('isYesNo('))
        found.push(relative(SRC, file))
    }
    expect(found).toEqual([])
  })

  it('R11: no picture or frame is drawn from the core by its address alone, which carries no token', () => {
    // a picture or a file goes through CorePicture or useCoreFile (ui/core-file.tsx)
    const found: string[] = []
    for (const file of sources(SRC)) {
      const text = readFileSync(file, 'utf8').replace(/^\s*\/\/.*$/gm, '')
      if (/\bsrc=(?:"|\{`|\{')\/api\//.test(text)) found.push(relative(SRC, file))
    }
    expect(found).toEqual([])
  })

  it('T2: no cards of counts on a table', () => {
    expect(existsSync(join(SRC, 'table', 'Metrics.tsx'))).toBe(false)
  })
})
