# 6 Dec 2026: Workflows, step 2: the shape and the running

Step 2 of the workflows design (its doc's seven calls answered 6 Dec; calls 2 and 3, a list of
10k or 50k rows, revised to one process for the whole list, the run's minutes carrying on to the
next run, and counts in the run's words).

- The shape: a module's standing work is `workflows/<name>.md` (kit API 7), its steps in order, one
  or many. A step `runs` a script, `wakes` an agent or `makes` a tab; it may `reads` a setup table
  row by row, work `on` a table, decide by `lines` (a table written as text and its headings) and
  name `outcomes` that set a choice. A workflow may start when a row `becomes` a state. Bad shapes
  and names that are not there are refused at keep and by `pnpm kit check` (rules W1, W2;
  `kit-sdk/src/workflow.ts`). The `automations/` folder and its guide topic are gone; `workflows`
  replaces them in the guide, the kit format and the schemas.
- The running (`core/src/modules/runs/workflow.ts`): a workflow's run holds one run per step under
  it. Steps run in order and a step that fails stops the run (W3). A step that reads a list runs
  its script once, over every row that is on, in one process; a row that fails is kept with why and
  the rest go on, the step failing only when none was read (W4); at the run's minutes it stops, says
  how many rows it did, and the rows not reached go first next run. What a step added and changed
  is read from the journal's lines of its own run and handed to the steps after it (W5). The card
  a stopped workflow opens offers Run again from that step, which runs it and those after it on
  what the stopped run had done (W6). A start on a state takes every row that became it, whoever set
  it, each once, and a row that became it while the workflow was paused is picked up when it is on
  (W7; `becomes.ts`).
- Rows switched off: a row of a table a step reads has Switch off and Switch on in its menu
  (`row_switches`, `POST /api/rows/:row/switch`; ui rule T31); the step passes it by.
- Call 7: kits before API 7 are no longer installed, and a module built before workflows stops,
  saying so, until it is rebuilt. G2's words changed with it (a kit before API 4 is no longer
  installed). The kits and fixtures in this repository were rewritten in the new shape.
- D17: step 1's journey found a Ready card let through with both automations untried, so Turn it
  on switched nothing on. Ready is now refused while an automation the build kept has no passing
  try.
- The rules' tests run on a small kit of their own (`core/src/rules/kits/jobs`). Writing W6's found
  three carry-over bugs before anyone met them: a second run read its own new row as the last run,
  so it was handed nothing; rows not reached were read the same way; and a run that waited on an
  agent lost its place in the journal. Each run now reads the last run before it starts, and a
  waiting run keeps its place.
- Journeys: steps `run_workflow`, `switch_row` and `card` (Run now, a row's switch and a card's
  page, through the window's own routes), the check `step_did` (what a step added and changed, from
  its run's lines), and `{site}` filled in a kit's files. `a-workflow-runs-its-steps` runs a kit in
  the new shape (`journeys/fixtures/kits/job-watch`) over step 1's made-up job site for three
  mornings: the board that is down named while the rest are read, each step's rows, a job
  shortlisted by hand picked up, a switched-off board passed by, a posting that does not open
  stopping the run at Rank jobs twice, and Run again from Rank jobs on the card finishing it. It
  passed first time, without the model.
- The window still shows each workflow as one automation in Settings › Automations; its steps
  there are step 4.
