# Ready is written by code, and the questions can be skipped

11 Dec 2026. Week 2 of the core plan, step 3 (Part B, B4 and B5; calls 3 and 4 of the week 2
design). Step 2 was pushed the same night (9ca126e8) on his "looks good".

- **Ready's checks come from the tests** (`core/src/modules/build-ready.ts`, rules D17): for each
  check of the brief the builder names the test in its draft that proves it (`test`), or says why
  no test can (`cannot`). Putting Ready runs the draft's check, and code writes passed or failed
  from the tests as they ran, with what the failing one saw. The builder no longer says passed. A
  test the draft does not keep is refused, and so is a check with neither.
- **A failing test is said first and does not block** (the core plan's call 13): Ready opens with
  how many fail and what each saw, a test that proves no check included. It still needs what
  could not be fixed and why.
- **What is in it, what arrives with it, what it reads**: read from the draft (its tables, lists
  and pages; the rows and lines its setup.yaml ships; its sites and connectors), a line each on
  Ready. A change keeps its own What changes.
- **A picture of each page** (`draft-look.ts`): in a build, `look` with the module and a page draws
  the draft's page in a world of its own, on the rows the draft ships and the made-up rows given
  (`rows`), keeps the picture by its hash and notes it by its build. Ready shows the newest of
  each, one fold away. The pictures route says a PNG is a PNG. A clickable preview stays for
  later, as call 3 has it.
- **Skip the questions** (rules D16, call 4): a quiet button under a build's question card, or the
  person's own "just build it". The builder is told to ask nothing more; its brief is kept
  without a card, the draft begins at once, and Ready says what it assumed (each `know` it marked
  assumed).
- **Walls that became instructions** (B5, agreed 9 Dec): look something up, ask about the work,
  say what is known and where from, one question at a time. The brief still names its job, checks,
  steps and workflows, and never sits beside a question that waits.
- **Walls that went with the last build that had no draft**: a workflow held paused in a build
  (`holdForBuild`, `heldForBuild`), the workflow a brief did not draw (`refuseUndrawn`), the older
  Turn it on, and the step words read from a module's history at Ready. `builds.ts` is the build
  and its brief's agreement; `build-brief.ts` the brief's card; `build-ready.ts` Ready.
- Tests: 22 cases in the build rules, among them the test's own result on Ready, the failing test
  said first, the picture of a draft's page, and Skip the questions.
- **A test's rows link by name**: two test builds said the same thing, that their tests could
  not link a made-up job to its made-up customer. A kit test seeded its rows plainly, so a relation
  had to be a row's id, which no case can know. It now seeds them as a try does (`seed` in
  `trial.ts`): a table after those its relations point at, a relation by the name of a row the
  case seeds. Before Ready was written by code the builder covered for this with runs by hand and
  said passed; now the card showed five tests failing, which is how it was found.
- **Skipping in the first words**: "just build it" or "skip the questions" in what the person
  first asked counts as skipping, since a clear ask may bring no question to skip.
- Journeys, 11 Dec 01:48. `a-built-module-has-a-tab-on-each-row` passed (262 s, $2.10): built in
  its draft, and after Turn it on the year of jobs came in from the file and the Report tab showed
  on a real customer. `a-build-skips-the-questions` failed its first run for two reasons that are
  now fixed: the builder asked nothing, so there was no question to skip, and its five tests
  failed on the linking above.
- **What his own build showed** (11 Dec 21:00, an npm releases module: five packages read each
  morning, a page, a tab on each package). Three faults on the card, all fixed:
  - The pictures of its pages showed as broken images: Ready drew them from the core by their
    address, which carries no token (ui-rules R11). They go through `CorePicture` now, and a
    window test refuses any picture or frame drawn from `/api/` by its address alone.
  - A page was named by its file ("last releases") in What is in it and on its picture. It is
    named by its title now (`pagesOf` reads a draft's folder as it reads a module's; the picture's
    line keeps the title).
  - After "It's on", a workflow's first run was listed once whole and once for each of its steps,
    the same words three times. Only the whole run is listed (`firstRuns`: no step's run).
- **A figure of none opens on none** (his question on the same module's page, 21:09): its
  "Majors this week" tile counted no rows, and a click went to the whole Releases table, while
  the tile beside it opened its two rows in the panel. The page was right; the window read a count
  of no rows as no rows named. It opens the panel on none now, and its page is the table showing
  none (`opened.ts`, `place.ts`; ui-rules L14).
- His three calls from the same build, all yes (21:09), built in the order C, B, A:
  - **C, a rule he names goes on Rules.** "Which packages are critical", asked for as a rule he
    would change, was built as a choice on each package of a list the module ships (Packages, a
    setup table), which the builder's rules skill allowed: "a line of the module's rules or a row of
    a setup table". A journey, `a-build-keeps-each-rule-on-rules`, asks for a bakery's two rules
    the same way; it passed three times before any change ($1.25, $1.26, $1.12; the last with a
    starting list of cafes, as his packages had), each with a Key accounts heading on Rules. So the
    miss is not repeated here; the one sentence that allowed it is changed: a rule the person names
    is a line on Rules under a heading in their words, even where a field on each row serves it too.
    The journey stays as the guard (report 21:30 kept).
  - **B, a fix after Turn it on goes on a copy.** His build changed the module that was on 40
    seconds after his Turn it on (a column dropped, one added, a script kept), with no card. Now a
    build that is on changes its module only as a change does: the build tool's mend copies it into
    the build's draft again, the fix is checked, tried and put on Ready ("A fix to … is ready",
    What changes), and his Turn it on brings it in (`build-mend.ts`; `mendOf` in `build-draft.ts`;
    `refuseBeforeBrief` and the file wall shut shape, keep, module set and the module's folder to a
    build that is on; rows still come in). The build's page shows "A fix" while it is made. Rule D18
    and the design say so; a rule test runs the whole of it.
  - **A, a script adds a task.** His module handed each new major to the Chief of staff to add as
    a task: a model call each time, and no test could prove it, so Ready ticked a check its test
    did not show. A script now calls `alpha.tasks.add({ title, due, priority, notes, about })`
    (kit API 7, `runs/api.ts`): the task goes on the person's list, on the row it is about, and the
    same task still open on the same row is never added again. A kit test expects it (`expect.tasks`,
    `[]` for none), saying what the list holds when it falls short (`kittest.ts`; kit-sdk and the
    generated docs). The builder is told to use it, and that a check is proven only by a test whose
    own expect shows it. Journey `a-build-gives-a-task-by-code` (vans and their MOT dates, made
    up) passed on its third run ($0.75): after Turn it on it presses Run now twice, and Van 1 has
    one task, made by the workflow's run, after both. Its first two runs showed two things: the
    journey counted the build's own steps as tasks (a build and its steps are left out of
    `task_like` now; `by_run` says who gave a task), and twice the builder added the vans the person
    named to start with after Turn it on, with the row tools, rather than shipping them, so the run
    at Turn it on found none. The builder is told those rows ship in setup.yaml.
- Pushed to main on Kenil's "ok looks good" (11 Dec, 22:39): step 3, the tile fix, and C, B and A,
  together.
