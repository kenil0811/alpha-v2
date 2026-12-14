// What changes more often than the mechanisms lives in core/config/, out of the code: the
// prompt, the models, the judgements. Read on use, so an edit reaches the next turn.
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'yaml'
import { z } from 'zod'

const DIR = join(import.meta.dirname, '..', 'config')

// Each one-question use (an ask: no tools, an answer in a schema) names its own model, one of the
// models listed, so a small decision can run on a small model.
const Models = z
  .object({
    desk: z.string().min(1),
    agents: z.array(z.string().min(1)).min(1),
    asks: z.object({
      reading: z.string().min(1),
      judging: z.string().min(1),
      writing: z.string().min(1),
      plugins: z.string().min(1),
    }),
  })
  .refine((m) => Object.values(m.asks).every((a) => m.agents.includes(a)), {
    message: 'every model under asks must be one of the models under agents',
  })

const Limits = z.object({
  query_page_rows: z.number().int().positive(),
  memory_characters: z.number().int().positive(),
  asks_per_request: z.number().int().positive(),
  hops_in_a_chain: z.number().int().positive(),
  tasks_at_once: z.number().int().positive(),
  rows_at_once: z.number().int().positive(),
  repeat_starts_at: z.string().regex(/^\d{2}:\d{2}$/),
  essential_memory_bytes: z.number().int().positive(),
  handover_characters: z.number().int().positive(),
  messages_after_compaction: z.number().int().min(0),
  search_hits: z.number().int().positive(),
  hint_lines: z.number().int().positive(),
  memory_hint_lines: z.number().int().min(0),
  judging_tokens: z.number().int().positive(), // the most row text one call of Alpha's judging takes
  fit_try_rows: z.number().int().positive(), // the rows a change of what fits is tried on
  fit_try_rows_a_call: z.number().int().positive(),
  look_over_characters: z.number().int().positive(), // of each value, for the look over what came in
  changed_lines: z.number().int().positive(),
  document_page_chunks: z.number().int().positive(),
  document_wait_ms: z.number().int().positive(),
  picture_look_bytes: z.number().int().positive(),
  journey_step_minutes: z.number().positive(),
  try_pages_minutes: z.number().nonnegative(),
  connector_rests_minutes: z.number().positive(), // how long an idle connector's process stays up
  connector_retries: z.number().int().min(0),
  health_fewer_rows_ratio: z.number().positive().max(1),
  health_quiet_days: z.number().positive(),
  browser_pace_min_ms: z.number().int().min(0),
  browser_pace_max_ms: z.number().int().min(0),
  browse_step_ms: z.number().int().min(0),
  browse_elements: z.number().int().min(1),
  form_sent_ms: z.number().int().min(500),
  browse_tab_idle_minutes: z.number().int().min(1),
  browse_settle_ms: z.number().int().min(500),
  browse_read_chars: z.number().int().min(1000),
  run_retries: z.number().int().min(1),
  connector_busy_wait_seconds: z.number().int().min(0),
  run_wait_seconds: z.object({
    automation: z.number().min(0),
    script: z.number().min(0),
    export: z.number().min(0),
  }),
  yes_hours: z.number().positive(),
  keep_removed_days: z.number().int().min(1),
  journal_fold_days: z.number().int().min(1),
  journey_times: z.number().int().min(1),
  journeys_at_once: z.number().int().min(1),
  question_characters: z.number().int().min(1),
  parts_shown: z.number().int().min(1),
})

const Pattern = z.string().refine((s) => {
  try {
    new RegExp(s)
    return true
  } catch {
    return false
  }
}, 'a pattern is a regular expression')

const Words = z.object({
  removal: z.array(z.string().min(1)).min(1),
  browse_acts: z.array(z.string().min(1)).min(1),
  browse_cookies: z.array(z.string().min(1)).min(1),
  browse_each_time: z.array(z.string().min(1)).min(1),
  browse_sends_form: z.array(z.string().min(1)).min(1),
  browse_ends_form: z.array(z.string().min(1)).min(1),
  browse_goes_on: z.array(z.string().min(1)).min(1),
  periods: z.object({
    words: z.array(z.string().min(1)).min(1),
    patterns: z.array(z.string().min(1)),
  }),
  // a page's own words around what was wanted (rules D23)
  page_words: z.array(Pattern).min(1),
  // the walls on an agent's memory (memory step 2)
  memory: z.object({
    dates: z.object({ words: z.array(z.string().min(1)).min(1), patterns: z.array(Pattern) }),
    orders: z.array(z.string().min(1)).min(1),
    secrets: z.array(Pattern),
  }),
})

const Apps = z.object({
  recent_days: z.number().int().min(1),
  min_mails: z.number().int().min(1),
  shown: z.number().int().min(1),
  apps: z.array(
    z.object({
      name: z.string().min(1),
      sites: z.array(z.string().min(1)).min(1),
      connector: z.string().min(1).optional(),
      desktop: z.array(z.string().min(1)).optional(),
    }),
  ),
  readers: z
    .array(z.object({ name: z.string().min(1), reader: z.enum(['browsing', 'apps', 'ai-work']) }))
    .default([]),
})

const People = z.object({
  mail_services: z.array(z.string().min(1)),
  second_levels: z.array(z.string().min(1)),
  meeting_most_people: z.number().int().min(2),
  contact_days: z.number().int().positive(),
  role_addresses: z.array(z.string().min(1)),
})

const Sites = z.object({
  on_computer: z.array(z.string().min(1)),
  server_sign_in_tries: z.number().int().min(1),
})

// The never-use list Alpha ships, by kind (rules N1).
const Never = z.object({
  kinds: z
    .array(
      z.object({
        key: z.string().regex(/^[a-z]+$/),
        title: z.string().min(1),
        words: z.array(z.coerce.string().min(1)),
        stems: z.array(z.string().min(1)),
        shapes: z.array(Pattern).default([]),
      }),
    )
    .min(1),
})

const cache = new Map<string, { mtime: number; value: unknown }>()

const About = z.object({
  boundary: z.string(),
  workflow: z.string(),
  row: z.string(),
  person: z.string(),
  card: z.string(),
  files: z.string(),
  choice: z.string(),
  tab: z.string(),
  memories: z.string(), // what is remembered about the row a row or a tab is about (memory step 4)
})

function load<T>(name: string, read: (text: string) => T, dir = DIR): T {
  const file = join(dir, name)
  const mtime = statSync(file).mtimeMs
  const hit = cache.get(file)
  if (hit && hit.mtime === mtime) return hit.value as T
  const value = read(readFileSync(file, 'utf8'))
  cache.set(file, { mtime, value })
  return value
}

function yamlOf<S extends z.ZodType>(schema: S, name: string) {
  return (text: string): z.infer<S> => {
    const out = schema.safeParse(parse(text))
    if (!out.success)
      throw new Error(`core/config/${name} is not right: ${z.prettifyError(out.error)}`)
    return out.data
  }
}

// A guide topic: the kit format's words on one part of a module, made by pnpm kit-api from
// kit-sdk (core/config/guide/<topic>.md), served by the guide tool without its made-by line.
export function guideTopic(topic: string, dir = DIR): string {
  return load(join('guide', `${topic}.md`), (t) => t.replace(/^<!--[^\n]*-->\n/, '').trim(), dir)
}

export const config = {
  models: (dir?: string) => load('models.yaml', yamlOf(Models, 'models.yaml'), dir),
  limits: (dir?: string) => load('limits.yaml', yamlOf(Limits, 'limits.yaml'), dir),
  people: (dir?: string) => load('people.yaml', yamlOf(People, 'people.yaml'), dir),
  words: (dir?: string) => load('words.yaml', yamlOf(Words, 'words.yaml'), dir),
  sites: (dir?: string) => load('sites.yaml', yamlOf(Sites, 'sites.yaml'), dir),
  // what Alpha adds behind the person's words, by what they wrote them about (api/say-types.ts)
  about: (dir?: string) => load('about.yaml', yamlOf(About, 'about.yaml'), dir),
  apps: (dir?: string) => load('apps.yaml', yamlOf(Apps, 'apps.yaml'), dir),
  never: (dir?: string) => load('never.yaml', yamlOf(Never, 'never.yaml'), dir).kinds,
  systemPrompt: (person: string, dir?: string) =>
    load('system.md', (t) => t.trim(), dir).replaceAll('{person}', person),
  // who an agent is: its name, title, description and instructions fill the blanks
  agentPrompt: (
    a: { name: string; title: string; description: string; instructions: string },
    dir?: string,
  ) =>
    load('agent.md', (t) => t.trim(), dir)
      .replaceAll('{name}', a.name)
      .replaceAll('{title}', a.title)
      .replaceAll('{description}', a.description)
      .replaceAll('{instructions}', a.instructions),
  // how the model reads a document into the values a kit names
  reading: (dir?: string) => load('reading.md', (t) => t.trim(), dir),
  // how the model sorts a person's items into the groups they named
  judging: (dir?: string) => load('judging.md', (t) => t.trim(), dir),
  // how the model writes a tab's words from the figures its maker gives it (kit API 6)
  writing: (dir?: string) => load('writing.md', (t) => t.trim(), dir),
  // what the Chief of staff reads when a person edits an agent's instructions by hand: a proposal,
  // fitted in or asked about, never pasted in as typed
  proposing: (a: { name: string; was: string; proposed: string }, dir?: string) =>
    load('proposing.md', (t) => t.trim(), dir)
      .replaceAll('{name}', a.name)
      .replaceAll('{was}', a.was || '(none yet)')
      .replaceAll('{proposed}', a.proposed),
  // a kit agent's instructions edited by hand: they are the kit's, so the firm's change becomes
  // that agent's own How to work (rules build step 4, call 6)
  proposingKit: (a: { name: string; kit: string; was: string; proposed: string }, dir?: string) =>
    load('proposing-kit.md', (t) => t.trim(), dir)
      .replaceAll('{name}', a.name)
      .replaceAll('{kit}', a.kit)
      .replaceAll('{was}', a.was || '(none yet)')
      .replaceAll('{proposed}', a.proposed),
  // a kit agent's instructions the firm had changed, handed back to its kit on its first update to
  // kit API 4: the Chief of staff's task, to keep the firm's changes as How to work (call 7)
  handingBack: (
    a: { name: string; kit: string; firm: string; kitInstructions: string },
    dir?: string,
  ) =>
    load('handing-back.md', (t) => t.trim(), dir)
      .replaceAll('{name}', a.name)
      .replaceAll('{kit}', a.kit)
      .replaceAll('{kit_instructions}', a.kitInstructions)
      .replaceAll('{firm}', a.firm),
  // how the model fits a line of a module's rules written as text to the check its script runs
  fitting: (dir?: string) => load('fitting.md', (t) => t.trim(), dir),
  // how the model judges rows against the lines Alpha judges on its own (29 Nov)
  judgingLines: (dir?: string) => load('judging-lines.md', (t) => t.trim(), dir),
  // how the model turns why a row was wrong for the person into a line of what fits
  fittingWhy: (
    a: { module: string; table: string; row: string; why: string; lines: string; heads: string },
    dir?: string,
  ) =>
    load('fitting-why.md', (t) => t.trim(), dir)
      .replaceAll('{module}', a.module)
      .replaceAll('{table}', a.table)
      .replaceAll('{heads}', a.heads)
      .replaceAll('{lines}', a.lines)
      .replaceAll('{why}', a.why)
      .replaceAll('{row}', a.row),
  // how the model looks over what a run read off pages, for a value that is not what its field holds
  lookingOver: (dir?: string) => load('looking-over.md', (t) => t.trim(), dir),
  // how the model fits a line that sets one of a module's terms (29 Nov: terms are rules lines)
  fittingTerms: (dir?: string) => load('fitting-terms.md', (t) => t.trim(), dir),
  // what the Chief of staff reads when a person rewrites a boundary on its line: the boundary
  // their words mean, on a Save card that takes the old one's place
  rewording: (a: { id: string; was: string; words: string }, dir?: string) =>
    load('rewording.md', (t) => t.trim(), dir)
      .replaceAll('{id}', a.id)
      .replaceAll('{was}', a.was)
      .replaceAll('{words}', a.words),
  // what Claude is told when Set up Alpha checks that a token given reaches it
  checking: (dir?: string) => load('checking.md', (t) => t.trim(), dir),
}
