# 6 Dec 2026: Settings › Workflows, and paused never blocks a person's press

Step 3 of the order in Kenil's notes on the 5 Dec proposal (calls 7 and 8).

- Settings › Automations, one long table, becomes Settings › Workflows: one card of every workflow
  (`GET /api/workflows`, `AllWorkflows.tsx`). First built as Setup's summaries with the module as a
  tag; on his look "very cluttered still" (four lines each, a lone chip repeating the name, three
  controls on every row, the tag on every row, Paused beside an off switch). Now grouped under each
  module in the rail's order, then each agent's own routines under that agent, the group's name
  said once with Setup ›; a workflow is one line, its name opening its page, its steps' count
  where more than one, its start and its last run under it, its switch, and Run now and ⋮ under the
  pointer (ui-rules M6, I1). The old address lands on Workflows; the kept table and its route are
  gone. No filter by step kind until someone has enough workflows to need one.
- Setup's Workflows card loses the same clutter on his yes: no chip for a workflow of one step
  bearing its own name, and Run now and ⋮ under the pointer (`ON_HOVER` in `ui/more.tsx`). A
  stopped run is said in amber there too.
- A workflow's own page (`#/automation/<id>`, a step panel's Open page) is its summary under its
  name, "Workflow in" its module opening its Setup, then a Steps card with its steps as they open
  on Setup. The old automation page, with its own list of recent runs, is gone (runs are in Logs).
- What a workflow needs that is not there (a connection, a table) comes with its view and shows in
  amber beside Paused ("Needs Gmail connected"), as the old table's Needs column and page said.
- Rule W11: paused stops a workflow running by itself, never a person's own press. A paused
  workflow's row buttons stay on its table's rows (`rowButtons` kept only those on, so a page's
  button could fail), and Run now, a row's button and a page's button run it once and leave it
  paused; only its start, on the clock or on a state, waits. Its test keeps a row's button on Job
  watch, pauses it and presses it.
- The window's foot, under the pointer on a link to a workflow or one of its steps, said
  "Automation: …" from the address; it says "Workflow: …" now (`ui/link-status.tsx`).
- His next look (22:00): a lone step chip repeating the workflow's name is useless (gone in this
  build), and "Every Friday at 5pm…" then "Starts every Friday at 17:00" says the time twice. On
  his yes, under a workflow's sentence (Setup's card, its page) the line says only what the
  sentence cannot: "After Find jobs, or by you" where its rows come from another workflow, its
  last run and its next run; a start on the clock is changed by a double-click on Next run there.
  A workflow with no sentence still says "Starts …". Settings › Workflows' lines have no sentence
  and keep their start. `OneLine` leaves out a piece that says nothing, so no stray dot.
