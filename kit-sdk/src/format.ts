// The kit format, made from its own words (the Module builder redesign, step 1, 1 Dec): every part
// says what it is and when to use it on its schema (words.ts), and from those words come
// docs/kit-format.md for kit authors, the guide topics every agent reads before it writes a part,
// the short map of every part, and the wall that refuses a part with no words. `pnpm kit-api`
// writes the docs and the topics; a test in `pnpm check` holds them current.
import type { z } from 'zod'
import { AgentHead } from './agent.ts'
import {
  ARowsButton,
  AutomationFront,
  OnAClock,
  OnAPattern,
  WhenADocumentIsFiled,
  WhenARowBecomes,
  WhenARowChanges,
} from './automation.ts'
import { TESTS } from './check.ts'
import { CALLS, guide, HELPERS, INPUTS } from './index.ts'
import { FIELD_KIND_WORDS, type KindWords, NODE_MAJOR, VIEW_KIND_WORDS } from './kinds.ts'
import {
  Drawn,
  ExchangeRows,
  Field,
  Manifest,
  Move,
  PersonRows,
  SetupRow,
  Story,
  Summary,
  Tab,
  Table,
  TextSpec,
  Use,
} from './manifest.ts'
import {
  BLOCKS,
  COMPONENT_KIT,
  Component,
  PAGE_CALLS,
  PAGE_HEAD,
  Page,
  PageChange,
  PageMoney,
  PageOpen,
  PageSource,
  PageValue,
  PLACE_CHOICES,
  PLACE_SIZES,
} from './page.ts'
import { LOOK_WORDS } from './page-look.ts'
import { KitBoundarySpec, KitHowSpec, KitRules } from './rules.ts'
import { KitTestCase } from './tests.ts'
import { FILTER_OP_WORDS, ViewConfig } from './views.ts'
import { isPart, keysOf, objectIn, optionsOf, type Words, wordsOf, wordsProblems } from './words.ts'
import { Outcome, Step, WorkflowFront } from './workflow.ts'

// One piece of a topic: a part with its keys, a list of named things with their words, a part
// with no schema (words only), or a paragraph.
type Item = { name: string; words: string; when?: string | undefined }
type PartPiece = { part: z.ZodType; form?: string }
type Piece =
  | PartPiece
  | { about: Words }
  | { list: string; intro?: string; items: Item[] }
  | { text: string }

interface Topic {
  name: string
  title: string
  line: string // one line on what it covers: the guide tool's description and the map say it
  pieces: () => Piece[]
}

const kinds = (words: Record<string, KindWords>): Item[] =>
  Object.entries(words).map(([name, w]) => ({ name, words: w.description, when: w.when }))

const SCRIPT: Words = {
  title: 'A script',
  description:
    "scripts/<name>/run.js, with what it reads beside it: plain JavaScript, `export default async (alpha) => { … return { words } }`, run in a sandbox with no network, handed one object, `alpha`, whose every call goes to the core. It imports nothing of Alpha's, writes only in its module's folder, and reaches the model only through named calls (documents.extract, judge, words).",
  when: "the work is the same every time and code can do it: read a site or a connection into rows, work out a figure, check rows against the module's lines, make a tab. Words that need judging go to the model through a call, or to an agent a step wakes.",
}

const FOLDER: Item[] = [
  { name: 'module.yaml', words: 'What the module is, its tables, tabs and sources (A module).' },
  { name: 'setup.yaml', words: 'Rows the kit ships in its setup tables, by table (A setup row).' },
  { name: 'rules.yaml', words: "The kit's own boundaries and How to work lines (rules.yaml)." },
  {
    name: 'NOTES.md',
    words: 'What the module is for, what it does and what the next person changing it should know.',
  },
  { name: 'pages/<name>.html', words: 'Its pages, tabs and record pages (A page).' },
  { name: 'components/<name>.js', words: 'Blocks of its own, where no block fits (A component).' },
  { name: 'scripts/<name>/run.js', words: 'Its code, with what it reads beside it (A script).' },
  {
    name: 'skills/<name>/SKILL.md',
    words:
      'How-tos for whoever works in the module: name and description on top, steps below, never code.',
  },
  {
    name: 'workflows/<name>.md',
    words: 'Its standing work, each with its steps and its brief (A workflow).',
  },
  { name: 'agents/<key>/', words: 'An agent it carries (An agent).' },
  { name: 'tests/<name>.yaml', words: 'Its tests (A test).' },
  { name: 'files/', words: 'Files its scripts read: a list, a template.' },
]

const AGENT_FOLDER: Item[] = [
  {
    name: 'AGENT.md',
    words: 'Its head (the keys below) between --- lines, then its instructions.',
  },
  { name: 'skills/<name>/SKILL.md', words: 'Its how-tos, never code.' },
  { name: 'files/', words: 'Files it reads.' },
  {
    name: 'automations/<name>.md',
    words:
      "Its routines, on a clock only (An agent's routine): what a changed row, a filed document or a row reaching a state starts is its module's work, a step of a workflow in the module's workflows/ that wakes it (wakes: <key>).",
  },
  { name: 'rules.yaml', words: 'Its own boundaries and How to work lines.' },
]

const blockForm = (name: string): string =>
  name === 'heading'
    ? "{ heading: 'This week', … }"
    : name === 'text'
      ? "'…' or { text: … }"
      : name === 'stats'
        ? '{ stats: [ … ] }'
        : `{ ${name}: { … } }`

export const TOPICS: Topic[] = [
  {
    name: 'module',
    title: 'A module',
    line: "module.yaml and a module's folder, and where each part lives",
    pieces: () => [
      { list: "A module's folder", items: FOLDER },
      { part: Manifest },
      { part: Story },
    ],
  },
  {
    name: 'tables',
    title: 'Tables and fields',
    line: 'tables, fields and their kinds, summaries, setup tables and their rows, and rows that are people',
    pieces: () => [
      { part: Table },
      { part: Field },
      { list: 'The field kinds', items: kinds(FIELD_KIND_WORDS) },
      { part: Summary },
      { part: Move },
      { part: SetupRow },
      { part: PersonRows },
      { part: ExchangeRows },
    ],
  },
  {
    name: 'views',
    title: 'Lists',
    line: "a table's saved lists, with their filters, sorts, groups, columns, totals, colours and layouts",
    pieces: () => [
      { part: ViewConfig },
      { list: 'The layouts', items: kinds(VIEW_KIND_WORDS) },
      {
        list: 'The filters',
        intro: 'Each rule of a list compares one field, by its kind.',
        items: Object.entries(FILTER_OP_WORDS).map(([name, words]) => ({ name, words })),
      },
    ],
  },
  {
    name: 'pages',
    title: 'Pages',
    line: 'what a page is, its head, what its script is handed, the blocks it draws with and the look it keeps',
    pieces: () => [
      { part: Page },
      {
        list: 'Its head',
        items: PAGE_HEAD.map((h) => ({ name: h.tag, words: h.words, when: h.when })),
      },
      {
        list: 'What its script is handed',
        items: PAGE_CALLS.map((c) => ({ name: c.signature, words: c.words })),
      },
      { part: PageValue },
      { part: PageSource },
      { part: PageMoney },
      { part: PageOpen },
      { part: PageChange },
      ...Object.entries(BLOCKS).map(([name, s]) => ({
        part: s as z.ZodType,
        form: blockForm(name),
      })),
      {
        list: 'What a page never has',
        intro:
          'The look walls (rule C3): a page that has one is refused when kept, whoever keeps it.',
        items: LOOK_WORDS,
      },
    ],
  },
  {
    name: 'tabs',
    title: 'Tabs',
    line: 'a tab on each row of a table, where it shows, what makes it and what it relies on',
    pieces: () => [
      { part: Tab },
      { part: Drawn },
      {
        list: 'Its maker',
        intro:
          "A maker is a script (A script) run for one row and one pick: it reads what it needs and answers with what the tab shows. Alpha keeps what it read of the module's rows with what it made, so the tab says when its figures changed, and skips a row whose rows did not change; a maker that read anything else (a connection, a document) is never skipped or said to be unchanged.",
        items: [
          ...INPUTS.filter((i) => /row|choice/.test(i.name)).map((i) => ({
            name: i.name,
            words: i.words,
          })),
          ...HELPERS.map((h) => ({ name: h.signature, words: h.words })),
          ...CALLS.filter((c) => c.name === 'words' || c.name === 'rows.one').map((c) => ({
            name: c.signature,
            words: c.words,
          })),
        ],
      },
      {
        text: 'Its page reads await alpha.row() and, for a made tab, await alpha.tab(), and hands each value to a block as it is (A value with its source). The person can edit what a tab shows in place and save it as a version under a name: the edit lives in that version alone, never on the rows, and a later make leaves saved versions as they were; a saved version is drawn and printed with the page it was saved with. A step of a workflow makes a tab ahead of time with makes: { tab } (A step).',
      },
    ],
  },
  {
    name: 'components',
    title: 'Components',
    line: "a block of a module's own, for when no block of the page kit can show it",
    pieces: () => [
      { part: Component },
      {
        list: 'What its draw is handed',
        items: COMPONENT_KIT.map((c) => ({ name: c.signature, words: c.words })),
      },
      {
        list: 'What kit.place() sets',
        items: [
          {
            name: PLACE_SIZES.join(', '),
            words:
              'a size: a number of pixels, or px, %, fr, rem, em, auto, repeat(n, 1fr), n / n, span n',
          },
          ...Object.entries(PLACE_CHOICES).map(([name, choices]) => ({
            name,
            words: `one of ${choices.join(', ')}`,
          })),
        ],
      },
    ],
  },
  {
    name: 'workflows',
    title: 'Workflows',
    line: 'when a workflow starts, its steps in order, what each does and decides, and what it may touch and send',
    pieces: () => [
      { part: WorkflowFront },
      { part: Step },
      { part: Outcome, form: '{ name: Must have, does: …, sets: { Fit: Not a fit } }' },
      { part: OnAClock, form: "{ every: day, at: '07:30' }" },
      { part: OnAPattern, form: "{ cron: '*/15 * * * *' }" },
      { part: WhenARowChanges, form: '{ changes: Invoices }' },
      { part: WhenARowBecomes, form: '{ becomes: Shortlisted, in: Jobs }' },
      { part: WhenADocumentIsFiled, form: '{ filed: true }' },
      { part: ARowsButton, form: '{ row: Clients, button: Add next month }' },
      {
        text: 'Under the front matter, its brief: what it is for and why, in plain words, read by whoever runs or changes it. Sources of the same kind are rows of a setup table a step reads, never a step or a workflow each; one workflow picks up where another leaves off by a state (an outcome sets it, the next starts when a row becomes it), never by copying its steps.',
      },
    ],
  },
  {
    name: 'scripts',
    title: 'Scripts',
    line: 'what a script may call on alpha, what it is handed and how it answers',
    pieces: () => [
      { about: SCRIPT },
      {
        list: 'What it may call',
        intro:
          'A call with an effect (it leaves the world) goes through a gate first, and its workflow names it in effects.',
        items: CALLS.map((c) => ({
          name: c.signature,
          words: `${c.words}; gives ${c.answer}${c.effect ? ` (${c.effect.replace('_', ' ')})` : ''}`,
        })),
      },
      { list: 'What it is handed', items: INPUTS },
      {
        list: 'How it answers',
        intro:
          "A run returns { words }, the line said in Logs. A tab's maker answers with these, which never reach the core:",
        items: HELPERS.map((h) => ({ name: h.signature, words: h.words })),
      },
      {
        text: `Every table and field it makes or lands carries an about, read by the model before it queries the table. The sandbox runs Node ${NODE_MAJOR}.`,
      },
    ],
  },
  {
    name: 'rules',
    title: 'Rules',
    line: "tables written as text (checks and terms) and a kit's own lines (boundaries and How to work)",
    pieces: () => [
      { part: TextSpec },
      {
        list: 'The tests code knows',
        intro:
          'A line that checks rows names one of these as its test; any other line is judged by Alpha, where the table lets it (judge).',
        items: TESTS.map((t) => ({ name: t, words: TEST_WORDS[t] })),
      },
      { part: SetupRow },
      { part: KitRules },
      { part: KitBoundarySpec },
      { part: KitHowSpec },
    ],
  },
  {
    name: 'tests',
    title: 'Tests',
    line: "a module's tests, on made-up rows and recorded answers, and what each run should leave",
    pieces: () => [{ part: KitTestCase }],
  },
  {
    name: 'sources',
    title: 'Sources',
    line: "the other modules' tables, the connectors and the sites a module reads through",
    pieces: () => [
      { part: Use },
      {
        list: 'Reading through a connector',
        intro:
          "A script reads a connector it names in uses through its connections, read only, never a change; the workflow says connections.read in effects and the connector in needs: under connectors where none of it works without, under some_rows where only some rows of its list read through it. A person's own sources (mail, files, a computer) leave out what the never-use list matches before anything lands; a business system the firm keeps its records in is read whole.",
        items: CALLS.filter((c) => c.name.startsWith('connections.')).map((c) => ({
          name: c.signature,
          words: c.words,
        })),
      },
      {
        text: "Sites its scripts read with no card are listed in module.yaml's network. A document filed in Alpha is read with documents.read and documents.extract, and placed on a row as one of the kinds its table takes (documents).",
      },
    ],
  },
  {
    name: 'agents',
    title: 'Agents',
    line: 'an agent a kit carries, its head, its folder, its routines and its lines',
    pieces: () => [
      { part: AgentHead },
      { list: "An agent's folder", items: AGENT_FOLDER },
      { part: AutomationFront },
    ],
  },
]

const TEST_WORDS: Record<(typeof TESTS)[number], string> = {
  'At most': 'the field is no more than the value',
  'At least': 'the field is no less than the value',
  'Is one of': 'the field is one of the values',
  'Is not one of': 'the field is none of the values',
  Mentions: "the field's words hold the value",
  'Does not mention': "the field's words do not hold the value",
}

export const TOPIC_NAMES = TOPICS.map((t) => t.name)

// ---- rendering: the docs page in Markdown, a guide topic in plain lines ----

type Style = 'doc' | 'guide'
const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ')
const ended = (s: string) => (/[.:!?)]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`)
// When to use it, as a sentence: "Use it when …", or "Always: …" for what every module has.
const useIt = (when: string) =>
  /^always\b/i.test(when) ? `${ended(when).replace(/^a/, 'A')}` : `Use it when ${ended(when)}`
const whenWords = (when: string | undefined) => (when ? ` ${useIt(when)}` : '')

function partWords(p: PartPiece): Words {
  const w = wordsOf(p.part)
  return { title: w.title ?? '', description: w.description ?? '', when: w.when ?? '' }
}

function renderPart(p: PartPiece, style: Style): string[] {
  const w = partWords(p)
  const o = objectIn(p.part)
  const keys = o ? keysOf(o) : []
  const options = optionsOf(p.part).filter(isPart)
  if (style === 'doc')
    return [
      `### ${w.title}`,
      '',
      ...(p.form ? [`\`${p.form}\``, ''] : []),
      ended(w.description),
      '',
      /^always\b/i.test(w.when) ? `**${useIt(w.when)}**` : `**Use it when** ${ended(w.when)}`,
      ...(options.length
        ? ['', `It is one of: ${options.map((x) => wordsOf(x).title).join(', ')}.`]
        : []),
      ...(keys.length
        ? [
            '',
            '| Key | Holds | What it is |',
            '| --- | --- | --- |',
            ...keys.map(
              (k) =>
                `| \`${k.path}\` | ${cell(k.type)}${k.optional ? ', optional' : ''} | ${cell(ended(k.words.description ?? ''))}${k.words.when ? ` *${cell(useIt(k.words.when))}*` : ''} |`,
            ),
          ]
        : []),
      '',
    ]
  return [
    `${w.title}${p.form ? `, written ${p.form}` : ''}: ${ended(w.description)}${whenWords(w.when)}`,
    ...keys.map(
      (k) =>
        `- ${k.path} (${k.type}${k.optional ? ', optional' : ''}): ${ended(k.words.description ?? '')}${whenWords(k.words.when)}`,
    ),
    '',
  ]
}

function renderPiece(p: Piece, style: Style): string[] {
  if ('part' in p) return renderPart(p, style)
  if ('about' in p)
    return style === 'doc'
      ? [
          `### ${p.about.title}`,
          '',
          ended(p.about.description),
          '',
          `**${useIt(p.about.when)}**`,
          '',
        ]
      : [`${p.about.title}: ${ended(p.about.description)}${whenWords(p.about.when)}`, '']
  if ('text' in p) return [p.text, '']
  const when = p.items.some((i) => i.when)
  if (style === 'doc')
    return [
      `### ${p.list}`,
      '',
      ...(p.intro ? [p.intro, ''] : []),
      when ? '| | What it is | Use it when |' : '| | What it is |',
      when ? '| --- | --- | --- |' : '| --- | --- |',
      ...p.items.map(
        (i) =>
          `| \`${cell(i.name)}\` | ${cell(ended(i.words))}${when ? ` | ${cell(i.when ? ended(i.when) : '')}` : ''} |`,
      ),
      '',
    ]
  return [
    `${p.list}:${p.intro ? ` ${p.intro}` : ''}`,
    ...p.items.map((i) => `- ${i.name}: ${ended(i.words)}${whenWords(i.when)}`),
    '',
  ]
}

const firstSentence = (s: string) => /^(.+?\.)(\s|$)/.exec(s)?.[1] ?? s

// Every part with its topic, in the order the topics give them.
export function parts(): { topic: string; words: Words }[] {
  return TOPICS.flatMap((t) =>
    t
      .pieces()
      .flatMap((p) =>
        'part' in p
          ? [{ topic: t.name, words: partWords(p) }]
          : 'about' in p
            ? [{ topic: t.name, words: p.about }]
            : [],
      ),
  )
}

// The short map of what a module can have: one line per part, its first sentence, by topic.
export function formatMap(): string {
  return TOPICS.map(
    (t) =>
      `${t.name} (${t.line}): ${parts()
        .filter((p) => p.topic === t.name)
        .map((p) => p.words.title)
        .join(', ')}.`,
  ).join('\n')
}

// One guide topic, as an agent reads it before it writes that part.
export function topic(name: string): string {
  const t = TOPICS.find((x) => x.name === name)
  if (!t) throw new Error(`There is no guide topic called ${name}.`)
  return [`${t.title}: ${t.line}.`, '', ...t.pieces().flatMap((p) => renderPiece(p, 'guide'))]
    .join('\n')
    .trimEnd()
}

// The guide topics, by name, each as its file holds it.
export const GENERATED = '<!-- Made from kit-sdk by pnpm kit-api: never edited by hand. -->'
export function topicFiles(): Record<string, string> {
  return Object.fromEntries(TOPICS.map((t) => [`${t.name}.md`, `${GENERATED}\n${topic(t.name)}\n`]))
}

// docs/kit-format.md: the kit format for whoever writes a kit, every part with its keys.
export function kitFormat(): string {
  return [
    '# The kit format',
    '',
    "Made from kit-sdk's own words by `pnpm kit-api`; never edited by hand. Each part of a kit says here what it is and when to use it, and each key what it holds. The same words are the guide topics every agent in Alpha reads before it writes that part (`core/config/guide/`), and `pnpm check` refuses a part without them. The calls a script may make are in `docs/kit-api.md`.",
    '',
    '## At a glance',
    '',
    '| Part | What it is | Guide topic |',
    '| --- | --- | --- |',
    ...parts()
      .filter((p, i, all) => all.findIndex((x) => x.words.title === p.words.title) === i)
      .map(
        (p) =>
          `| ${cell(p.words.title)} | ${cell(firstSentence(p.words.description))} | ${p.topic} |`,
      ),
    '',
    ...TOPICS.flatMap((t) => [
      `## ${t.title}`,
      '',
      `Guide topic \`${t.name}\`: ${ended(t.line)}`,
      '',
      ...t.pieces().flatMap((p) => renderPiece(p, 'doc')),
    ]),
  ]
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
}

// ---- the wall ----

// The parts a kit's files are read by: every part they hold must be in a topic.
const ROOTS: z.ZodType[] = [
  Manifest,
  SetupRow,
  WorkflowFront,
  AutomationFront,
  KitRules,
  AgentHead,
  KitTestCase,
  ViewConfig,
  Page,
  Component,
  ...(Object.values(BLOCKS) as z.ZodType[]),
]

// Every part a schema holds, itself included, down through its keys.
function partsIn(s: z.ZodType, seen = new Set<z.ZodType>()): z.ZodType[] {
  if (seen.has(s)) return []
  seen.add(s)
  const out: z.ZodType[] = isPart(s) ? [s] : []
  for (const option of optionsOf(s)) out.push(...partsIn(option, seen))
  const o = objectIn(s)
  if (o && o !== s) out.push(...partsIn(o, seen))
  if (o) for (const k of keysOf(o)) out.push(...partsIn(k.schema, seen))
  return out
}

// What is wrong with the format's words: a part without its own, a key without any, a part the
// kit's files hold that no topic shows, and an item of a list with nothing to say.
export function formatProblems(): string[] {
  const problems: string[] = []
  const shown = new Set<string>()
  for (const t of TOPICS)
    for (const p of t.pieces()) {
      if ('part' in p) {
        problems.push(...wordsProblems(`A part of ${t.name}`, p.part))
        shown.add(wordsOf(p.part).title ?? '')
      } else if ('list' in p)
        for (const i of p.items)
          if (!i.words.trim()) problems.push(`${t.name}: ${p.list}'s ${i.name} has no words.`)
    }
  for (const root of ROOTS)
    for (const s of partsIn(root)) {
      const title = wordsOf(s).title ?? ''
      if (!shown.has(title))
        problems.push(`${title} is a part of the kit format no guide topic shows.`)
      problems.push(...wordsProblems(title, s))
    }
  for (const c of [...CALLS, ...HELPERS, ...PAGE_CALLS, ...COMPONENT_KIT])
    if (!c.words.trim()) problems.push(`${c.name} has no words.`)
  if (!guide().trim()) problems.push('The scripts guide is empty.')
  return [...new Set(problems)]
}
