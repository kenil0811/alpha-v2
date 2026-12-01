# 1 Dec 2026: Module builder redesign, step 1: one source of words

The Module builder redesign (plan doc B99FNRtijwJxPtpethxxEC, Kenil's yes to all 22 calls; calls 3
and 4): every part of the kit format says in kit-sdk what it is and when to use it, and what every
agent reads about the format is made from those words.

- Words live on each part's schema (`kit-sdk/src/words.ts`): a part has a title, what it is and
  when to use it; every key says what it is, and when to use it where that is a choice. The "when"
  sits in a registry of its own, so a tool's schema carries only JSON Schema's own words to the
  model. Done for module.yaml, a table, a field and the thirteen field kinds, a summary, rows that
  are people or exchanges, a setup row, a table written as text, a tab, a source (uses), an
  automation and its five triggers, rules.yaml with a boundary and a How to work line, an agent's
  head, a list (moved from the world to `kit-sdk/src/views.ts`) with its layouts and filters, and a
  test (the case `pnpm kit test` reads, moved from the core to `kit-sdk/src/tests.ts`). The calls
  of a script keep their words and gain the helpers a tab's maker answers with and what a run is
  handed (`HELPERS`, `INPUTS`).
- The page blocks are a schema (`kit-sdk/src/page.ts`): sixteen blocks, a value, a value with its
  source, money, what a click opens, a change, a page's head, what its script is handed, and what a
  component is handed and what place() sets. The list at the top of the page kit is gone; a test
  holds kit.js and doc.js to exactly the schema's blocks, the runtime to its calls and the host to
  its helpers. The page walls read the blocks: a component named as a block (which would never be
  drawn) is refused.
- `pnpm kit-api` makes, from those words, `docs/kit-format.md` (every part with its keys, for kit
  authors), `docs/kit-api.md` (a script's calls, now with the helpers and inputs; the rest points
  to kit-format.md) and twelve guide topics in `core/config/guide/` (module, tables, views, pages,
  tabs, components, automations, scripts, rules, tests, sources, agents), and refuses to write while
  any part lacks words. The guide tool serves those topics; the hand-written page, views and script
  words in `engine/tools/common.ts` are gone, keep's automation words point to the topic (they
  missed a row's button), and the session's start names the topics. `formatMap()` is the short map
  the builder will hold from step 3.
- The wall (`core/src/modules/format.test.ts`, in `pnpm check`): every part has its words, every
  key has some, every part a kit's files hold is in a topic, and kit-format.md and the topics are
  current.
- Found on the way: a look or a PDF of a page drew without the Alpha's components, so a page using
  one said "a block the kit does not know" there; `printPage` now hands them in as the window does.
- `hidden` (a module kept off the rail) was read from module.yaml but missing from its schema; it
  is now a key with its words.
- On the real model (rounds 2026-12-01-2042, $1.61, and 2026-12-01-2117 after the fix below, $1.00): the six tab
  journeys and a-reader-for-a-list pass. A try of Kenil's chat test on a fresh tenant (a page with
  a chart of costs by month and a button on each client that adds the next month) read the pages,
  scripts, module, automations and tabs topics, kept a page drawing values with their sources and a
  row's button automation, and tried the button.
- Kenil's look failed: asked for the page and the button in his Alpha, beside a Ledger module that
  has both, the Chief of staff read Ledger's files and wrote Books' page, automation and script
  with its shell, never through keep, so the button was never made while its reply said each
  client had it. The topics said what each file is but not how Alpha takes it in; keep's own words
  had said so for automations. Journey first: `a-page-and-a-button-beside-a-module` (a new
  `module_buttons` check) failed 0 of 3 (round 2026-12-01-2113). Each topic the guide serves now
  leads with how Alpha takes that part in (`engine/tools/doors.ts`: keep, shape or rule; a file
  never kept is not taken in), and keep says the same; a test holds every topic to its door. The
  journey then passed 3 of 3 (round 2026-12-01-2115), each run keeping its files and two trying
  the button.

