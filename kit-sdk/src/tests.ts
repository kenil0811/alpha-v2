// A kit's tests: tests/<name>.yaml, each a case `pnpm kit test` runs in a world of its own, on
// made-up rows and recorded answers, never the model and never the firm's rows
// (core/src/modules/kittest.ts runs them). Every key carries its words (words.ts).
import { z } from 'zod'
import { key, part } from './words.ts'

const Rows = z.record(z.string(), z.array(z.record(z.string(), z.unknown())))

export const TestExpect = key(
  z
    .object({
      state: key(
        z.enum(['ok', 'failed', 'stopped']).default('ok'),
        'How the run ends: ok, failed or stopped; ok when left out.',
      ),
      words: key(z.string().optional(), "A pattern (a regular expression) the run's words match."),
      result: key(z.unknown().optional(), 'What the script returns, as it returns it.'),
      rows: key(
        Rows.default({}),
        'Rows the run leaves, by table: each found by the values given, which it must hold.',
      ),
      tasks: key(
        z
          .array(
            z.object({
              title: key(z.string(), 'A pattern its title matches (Look at vite 9).'),
              due: key(z.string().optional(), 'The day it is due, like 2026-12-14.'),
              priority: key(z.enum(['high', 'normal', 'low']).optional(), 'Its priority.'),
              on: key(
                z.string().optional(),
                'The row it is on, by the name of a row the case seeds or the run lands.',
              ),
            }),
          )
          .optional(),
        "Tasks open on the list after the run, each found by its title (a pattern), and its due day, priority and the row it is on (by the row's name) where given; [] for none at all.",
      ),
    })
    .default({ state: 'ok', rows: {} }),
  'What the run should leave: its end, its words, its result and the rows it holds.',
)

// what a connection's reads give: an answer for a read by name, for the input it was given as far
// as `input` says (a report by its name, say)
export const TestReads = key(
  z.array(
    z.object({
      read: key(z.string(), "One of the connector's reads, by name."),
      input: key(
        z.record(z.string(), z.unknown()).optional(),
        'The input it answers, as far as it says; left out, any.',
      ),
      answer: key(z.unknown(), 'What that read gives.'),
    }),
  ),
  "Each read's recorded answer.",
)

export const KitTestCase = part(
  z.object({
    automation: key(
      z.string().optional(),
      'The workflow it runs, by name (run as its author asking, so a paused one runs).',
    ),
    script: key(z.string().optional(), 'Or a script it runs, by path: scripts/<name>/run.js.'),
    input: key(
      z.record(z.string(), z.unknown()).default({}),
      "What the run is handed in alpha.input. A row's button is handed its row as row: { table, name }, one of the rows the case seeds, by its name; the run gets it as the button gives it, { id, table }.",
    ),
    rows: key(
      Rows.default({}),
      "Made-up rows put in before it runs, by table: shaped like the real ones, never copies of the firm's rows. A relation is given by the name of a row the case seeds in the table it points at.",
    ),
    pages: key(
      z.record(z.string(), z.unknown()).default({}),
      'By address: what browser.open or browser.extract gets there; { fail, kind } fails as a site would (blocked, sign_in, gone).',
      'the run reads the web.',
    ),
    connections: key(
      z
        .array(
          z.object({
            connector: key(z.string(), 'The connector, by name.'),
            account: key(z.string(), 'The account it is, as the firm calls it.'),
            state: key(
              z.enum(['connected', 'needs_sign_in', 'broken', 'paused', 'waiting']).optional(),
              'Its state; connected when left out.',
            ),
            reads: key(TestReads.default([]), 'What its reads give.'),
          }),
        )
        .default([]),
      'Connections it makes, each with its reads answered from what is recorded; a read with no answer fails the case.',
      'the run reads through a connector the kit names in uses.',
    ),
    answers: key(
      z
        .array(
          z.object({
            key: key(z.string(), 'Which question, as `pnpm kit test --record` wrote it.'),
            about: key(z.string(), 'The start of the question, to read.'),
            answer: key(z.unknown(), "The model's answer, as recorded."),
          }),
        )
        .default([]),
      "The model's answers, recorded once with --record and replayed from then on.",
      'the run asks the model (documents.extract, judge, words).',
    ),
    expect: TestExpect,
    // biome-ignore lint/suspicious/noThenProperty: the word a kit's author writes for a later run
    then: key(
      z
        .array(
          z.object({
            input: key(z.record(z.string(), z.unknown()).optional(), 'Its input, when it differs.'),
            pages: key(
              z.record(z.string(), z.unknown()).default({}),
              'What the sites show by then.',
            ),
            reads: key(
              z.record(z.string(), TestReads).optional(),
              "What the connections' reads give by then, by account; left out, as before.",
            ),
            change: key(
              z
                .record(
                  z.string(),
                  z.array(
                    z.object({
                      row: key(z.record(z.string(), z.unknown()), 'The row, by values it holds.'),
                      set: key(z.record(z.string(), z.unknown()), 'The values the person typed.'),
                    }),
                  ),
                )
                .default({}),
              'Values the person typed over rows before this run, by table.',
            ),
            remove: key(Rows.default({}), 'Rows the person removed before this run, by table.'),
            expect: TestExpect,
          }),
        )
        .default([]),
      'Runs after the first, in the same world: each with what the sites and connections show by then, what the person did in between, and what it should leave.',
      'the second run matters: a reader meeting a new listing, a changed one, one gone, or a row the person changed.',
    ),
  }),
  {
    title: 'A test',
    description:
      "tests/<name>.yaml: one case `pnpm kit test` runs in a world of its own: a workflow or a script, the made-up rows it starts from, the pages and connection reads it meets, the model's recorded answers, and the rows it should leave. A refusal by a wall fails it.",
    when: "the module promises something that can be shown on made-up rows: each line of how we'll know it works that a test can hold.",
  },
)
export type KitTestCase = z.infer<typeof KitTestCase>
