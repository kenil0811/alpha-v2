// The kit format is one source of words (the Module builder redesign, step 1): every part of a kit
// says in kit-sdk what it is and when to use it, and docs/kit-format.md, the guide topics and the
// page kit are held to it. A part with no words, or anything made from them and not made again,
// fails here, so a feature cannot land without teaching every agent.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  BLOCK_NAMES,
  COMPONENT_KIT,
  componentProblems,
  formatProblems,
  HELPERS,
  key,
  kitFormat,
  PAGE_CALLS,
  PLACE_CHOICES,
  PLACE_SIZES,
  part,
  TOPIC_NAMES,
  topicFiles,
  wordsProblems,
} from '@alpha/kit-sdk'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { guideTopic } from '../config.ts'
import { DOORS } from '../engine/tools/doors.ts'

const REPO = join(import.meta.dirname, '..', '..', '..')
const read = (...p: string[]) => readFileSync(join(REPO, ...p), 'utf8')

describe('the kit format', () => {
  it('has words for every part and every key, and every part a kit holds is in a topic', () => {
    expect(formatProblems()).toEqual([])
  })

  it('refuses a part with no words, and a key with none', () => {
    const bare = z.object({ a: z.string() })
    expect(wordsProblems('A new part', bare)).toEqual([
      'A new part needs its words: a title, what it is (description) and when to use it.',
      'A new part: a has no words.',
    ])
    const told = part(z.object({ a: key(z.string(), 'An a.'), b: z.number().optional() }), {
      title: 'A thing',
      description: 'A thing.',
      when: 'there is one.',
    })
    expect(wordsProblems('A thing', told)).toEqual(['A thing: b has no words.'])
  })

  it('keeps docs/kit-format.md and the guide topics made from those words', () => {
    expect(read('docs', 'kit-format.md')).toBe(kitFormat())
    const files = topicFiles()
    expect(readdirSync(join(REPO, 'core', 'config', 'guide')).sort()).toEqual(
      Object.keys(files).sort(),
    )
    for (const [f, text] of Object.entries(files))
      expect(read('core', 'config', 'guide', f), `core/config/guide/${f}: run pnpm kit-api`).toBe(
        text,
      )
    // the guide serves the topic as made, without the line that says it is made
    for (const t of TOPIC_NAMES) expect(guideTopic(t)).not.toMatch(/pnpm kit-api/)
    expect(guideTopic('pages')).toMatch(/<meta name="alpha-record" content="<table>">/)
    expect(guideTopic('pages')).toMatch(/alpha\.record/)
  })

  it('says, for every topic, how Alpha takes that part in', () => {
    expect(Object.keys(DOORS).sort()).toEqual([...TOPIC_NAMES].sort())
    for (const [topic, door] of Object.entries(DOORS)) expect(door, topic).toMatch(/^Here, /)
    // a file that goes in through keep says what a file never kept is
    for (const t of ['module', 'pages', 'automations', 'scripts', 'components'])
      expect(DOORS[t]).toMatch(/through keep[\s\S]*not taken in/)
  })

  it('draws exactly the blocks the schema names, in the page kit', () => {
    const kit = read('core', 'src', 'pages', 'frame', 'kit.js')
    const doc = read('core', 'src', 'pages', 'frame', 'doc.js')
    const drawn = [
      ...[...kit.matchAll(/if \(b\.(\w+)(?: != null)?\)\s+return/g)].map((m) => m[1]),
      ...[...doc.matchAll(/kit\.blocks\.(\w+) =/g)].map((m) => m[1]),
    ]
    // a problem is the runtime's own, drawn when a page throws: never a page's block
    expect(drawn.filter((b) => b !== 'problem').sort()).toEqual([...BLOCK_NAMES].sort())
    // its top says where the blocks are, rather than listing them again
    expect(kit.slice(0, 600)).toMatch(/kit-sdk\/src\/page\.ts/)
    expect(kit.slice(0, 2000)).not.toMatch(/\{chart: \{title\?/)
  })

  it('hands a page, a component and a script exactly what their words say', () => {
    // alpha is the runtime's, with fmt and money the page kit's own (kit.js)
    const runtime = read('core', 'src', 'pages', 'frame', 'runtime.js')
    const own = /Object\.assign\(window\.alpha, \{ ([^}]+) \}\)/.exec(
      read('core', 'src', 'pages', 'frame', 'kit.js'),
    )?.[1]
    for (const c of PAGE_CALLS)
      expect(
        new RegExp(`\\n    ${c.name}[:,]`).test(runtime) || !!own?.split(', ').includes(c.name),
        `alpha.${c.name} in the page's runtime`,
      ).toBe(true)
    const kit = read('core', 'src', 'pages', 'frame', 'kit.js')
    const handed = /const componentKit = \{([^}]+)\}/.exec(kit)?.[1] ?? ''
    expect(
      handed
        .split(',')
        .map((x) => x.trim())
        .sort(),
    ).toEqual(COMPONENT_KIT.map((c) => c.name).sort())
    for (const s of PLACE_SIZES) expect(kit).toMatch(new RegExp(`'${s}',`))
    for (const [k, v] of Object.entries(PLACE_CHOICES))
      expect(kit).toMatch(new RegExp(`${k}: \\[${v.map((x) => `'${x}'`).join(', ')}\\]`))
    const host = read('core', 'src', 'scripts', 'host.ts')
    for (const h of HELPERS) {
      const [place, name] = h.name.split('.')
      expect(host, `alpha.${h.name} in the script host`).toMatch(
        new RegExp(`alpha\\.${place} = \\{`),
      )
      expect(host, `alpha.${h.name} in the script host`).toMatch(new RegExp(`\\n  ${name}: \\(`))
    }
  })

  it('refuses a component named as one of the page kit’s own blocks', () => {
    expect(
      componentProblems('components/chart.js', "alphaKit.component('chart', () => null)"),
    ).toEqual([
      "components/chart.js: chart is one of the page kit's own blocks, which a page uses as it is; a component needs a name of its own.",
    ])
    expect(
      componentProblems('components/timeline.js', "alphaKit.component('timeline', () => null)"),
    ).toEqual([])
  })
})
