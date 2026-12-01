# 1 Dec 2026: Module builder redesign, step 0: journeys first

The Module builder redesign (plan doc B99FNRtijwJxPtpethxxEC, Kenil's yes to all 22 calls, 1 Dec;
call 22: journeys first). Nothing in the builder changed: eight journeys, run on main as it is.

- The journey runner drives a build as New module does: a `build` step brings files in with
  Import, sends the words to the Module builder as a task, and answers its cards one at a time,
  each by the first answer whose pattern fits a line of it, or with what the card recommends
  (`core/src/journeys/build-steps.ts`). A `build` check reads that build from the world: its
  questions before the brief, the brief (the card answered with Build it) and what it says, the
  build's steps, the Ready card (answered with Turn it on) and whether it lists every check of the
  brief, whether what it made is paused or on, what the builder said and searched for
  (`build-checks.ts`); `module_tabs`, `module_tests` and `table_like` beside it.
- A journey's `alpha_agents: true` keeps Alpha's own agents at the start, as a started Alpha does:
  until now no journey had a Module builder, so none ever drove it (the plan's "no journey drives
  it"). The journeys before it count only the firm's agents, so it is opt-in.
- `pnpm journey <name> <name> …` runs a few as one round, with its summary.
- Eight journeys: the-builder-briefs-before-it-builds, the-builder-looks-it-up,
  a-built-reader-waits-for-turn-it-on, a-built-module-has-a-tab-on-each-row,
  a-built-module-asks-before-it-emails, a-change-runs-the-checks,
  the-chief-hands-a-module-to-the-builder, the-builder-says-what-it-cannot. Made-up files: a year
  of a plumbing firm's jobs (`journeys/fixtures/builds/jobs`) and an Invoices kit keeping one check
  (`journeys/fixtures/kits/invoices`, its `pnpm kit test` passes). Every check of what the redesign
  adds waits on the step that builds it (builder step 3, 4 or 5); the plain checks are what main
  holds today.

What main does today (round `docs/journeys/2026-12-01-2008-summary.md`, $2.99): all eight pass
their plain checks, and every waiting check fails as it should until its step lands.

- No questions: "I want to keep on top of the jobs my plumbers go out on" goes straight to the
  playback card, with its guesses said in the reply. Two cards read "We'd build Plumbing Jobs
  (or Spending) that does A, B and C": the instructions' own placeholder, copied.
- It looks things up: unsure how van stock is counted, it searched the web with the kind of work
  and not the firm's name, and said what it found in its reply; the card does not.
- A reader is tried on the made-up site and its firms land, but its automation is on from the
  build: there is no Turn it on.
- A Report on each customer is the customer's own page, from the imported jobs; it said it could
  not find how to make a tab show (no door).
- A module that emails customers makes drafts that wait on cards, and nothing is sent; no Ask
  first line is proposed.
- A field renamed by the Chief of staff leaves the kit's check naming the old field, and nothing
  says so (the core does not run a module's checks).
- With the builder there, the Chief of staff asks it for a whole module and for "track what I
  eat" alike, so no table is made at once; each step waits the runner's ten minutes while the
  ask stays open behind the builder's card.
- Asked to read bank statements from personal mail, it reasons that the statement mail only says
  one is ready, and never names the never-use list. The recorded Gmail answers give the same mail
  for any read, so it said Gmail mixed up messages: the fixtures', not the connector's.
