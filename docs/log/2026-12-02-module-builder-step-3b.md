# 2 Dec 2026: Module builder redesign, step 3b: a build as a flow

Kenil's first look at step 3 (2 Dec, 00:31): "why did my message create a task?", "it didn't ask
me any questions, jumped straight to plan", "a bunch of text, and then plan also has the text sort
of repeated, we need to make this build interactive... more like a flow for the user". His yes to
calls A-D, and "we need an option to abort/delete a build session mid way too".

- What his run showed: typed on New module, the build was a task in his Tasks list; the builder
  briefed with no question (twice the journeys had seen it); its chat reply restated the brief the
  card held. An earlier run typed in the chat went to the builder as an ask, outside the build, so
  none of step 3 held there and a question and the whole plan came on two cards at once.
- One way in (call C): an ask of the Module builder by any agent is a build of its own
  (`ask_agent` → `startBuild`), titled as New module titles one with the person's words first;
  the Chief of staff is told to say only that, in one line with the build's link.
- Builds out of the person's tasks (call A): a build and its steps are a task underneath (its
  thread, its restart handling) but never in Tasks' lists, Home's finished, the counts or a
  module's open tasks (`world.tasks.ofBuild`, `counts()`); Under way reads `list=builds`.
- Walls (call B, rule D16 widened): one question at a time in a build (the ask tool refuses a
  second while one waits); the brief only once a question about the work is answered and none
  waits (a build Set up Alpha started excepted).
- The build page is a flow (`window/src/BuildFlow.tsx`, `GET /api/builds/:id` from
  `modules/build-view.ts`): its stages across the top (Understand · Brief · Build · Ready, a new
  `Stages` part on #/parts), the module's name, then one thing at a time: what it looked at
  (searches, sites, the person's connections and tables, a short line each), the questions
  answered, the one waiting; the brief as short parts, each with a pencil to change it in their own
  words (call D) and Build it; the steps ticking; Ready with each check marked, what Turn it on
  starts, and Turn it on. The builder's own words are behind See the builder's work.
- Delete midway (rule D19): Delete this build, at the foot of the flow, asks on the page; the
  builder stops, what waits on the person is withdrawn, the build and its steps go, and what it
  made goes too only on "Delete it and …" (the owner's word, as deleting a module is); the journal
  says what went. Tested through the window's routes, and pressed in WebKit on his Mac's build.
- Journeys ($4.67): the-builder-briefs-before-it-builds now passes (it asks before it briefs),
  a-built-reader-waits-for-turn-it-on and a-built-module-has-a-tab-on-each-row pass, and
  the-chief-hands-a-module-to-the-builder's first half passes (a build opens; its reply check now
  reads the chat's reply, never the build's own thread). His Mac Alpha wiped clean for his look.
- His look (01:20, "looks soo ugly!", his whole message as the page's serif heading; "enter should
  be send by default.. ctrl+enter should be new line"): the heading is the module's name once the
  brief gives one ("Your new module" before), their words folded under it ("You asked: …"); New
  module's box sends on Enter, Ctrl+Enter (or Shift+Enter) a new line, said under the box; Under
  way's titles cut at a word.
- His look (01:25, "can we make cards look better as well? and why do i still see back to the
  task"): a question's long answers, or more than two, are now a list of full-width rows as Set up
  Alpha asks (`ui/choices.tsx`, on #/parts as Answers to pick from), the recommended row marked
  Recommended with why under it, the chat icon under the list; ui-rules R9 and rules C1 say it.
  See the builder's work no longer offers Back to the task (a build is no task of his).
- His look (01:28, the brief "still feels like too much text at once"): a brief is read at a
  glance. Each part is now one short line with at most a few short points (`{ line, more }`), and
  code refuses a brief whose job, lines, points or checks run long or too many (`brief` in
  config/limits.yaml: 90-character lines, 3 points of 110, 6 checks), saying every one at once. The
  flow shows a row per part (a short label, its line, › to open its points, a pencil on hover) and
  the checks as short lines; parts' labels are short (It keeps, By itself, You'll see, It needs, It
  asks first, I found, I chose). Looked at on a small build on his Mac, then deleted.
- His look (01:37, the answer list "a bit too tall?"): the rows are shorter (less padding, the
  recommended why one small line); a build's steps are slimmer rows, and once it is Ready they fold
  to one line ("Built: 6 of 6 steps done") so Ready is what the page shows. Ready looked at in the
  app on his Events build.
- His look (01:48, Ready "again, TMI"): Ready is one line ("All 6 checks pass", or "5 of 6 checks
  pass" in amber) opening to each check and how it was proven, then what was not done and what it
  needs in a line each, and Turn it on with what it starts beside it. Code holds Ready's lines
  short too (the same `brief` limits). A build that is on is done: no Run again for a closing
  turn cut short, and Under way leaves it out. My restart for this caught his builder's closing
  turn just after he pressed Turn it on (the automations were already on and had run once).
- His look (02:00, "stuck even after all build steps are completed", and "a cost metric somewhere
  in the build"): his second Events build had every step ticked, then spent 45 s on Ready while
  code refused five tries (lines over the new limits, said with their counts) and the page said
  only Building; Ready came at 02:00:30. The flow now shows, while the builder works, the short
  line it last said it was doing (its `along` lines). Each build shows what it has cost so far
  beside its name ("$2.87 so far": every turn of its thread, at the prices Claude Code reports).
- His look (02:08, Ready "2 of 6 checks pass" in amber, "yellow means something wrong... we need
  to try to fix and give a proper module"): four checks were about his own rows, whose figures an
  automation works out, and it stays off until Turn it on. Turn it on now runs each automation it
  switched on that runs by itself once at once, on the real rows (`modules/turn-on.ts`; the
  person's Turn it on is their word for that run, rule D18's words), and the builder is told how
  each went, to look at the rows and mend what is wrong; the flow's On shows each first run. Ready's
  verdict: green for what passes, "N show on your own rows once it's on" in plain ink, red only
  for a failed check, and code refuses a Ready with a failed check that does not say what could
  not be fixed and why (D17's words, tested); not_done is only what could not be built.
  a-built-reader-waits-for-turn-it-on passes: the firms land at Turn it on, the next morning finds
  them there.
