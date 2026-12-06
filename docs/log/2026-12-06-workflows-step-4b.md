# 6 Dec 2026: Workflows, step 4b: the Workflows tab

Step 4b of the workflows design's steps 4 and 5, on the core of 4a.

- A module with a workflow has a Workflows tab, after its tables and before Setup (ui-rules M1;
  the rail's list of modules counts each one's workflows, so the tab never waits on a load).
- Each workflow is a head line (its name, its start, Run now, its switch, ⋮), the run shown with
  the next run, its steps as tiles of one height left to right, and its earlier runs (M6). A tile
  says what its step uses and what it did, every count a link that opens its rows beside the page
  (a new kind of thing beside, the rows of a step's run, read from `GET /api/runs/:id/rows`), in
  their table with its showing line saying whose they are ("the ones this run added"); the rows
  that failed are a list, each saying why. A step at work counts as it goes; one not come to yet says
  Waiting. Where its rows go next is on the tile of the step whose outcome another workflow
  starts on.
- Earlier runs say what each run's own steps did (rows added, rows each choice was written on,
  rows that failed), from the same records the tiles use (the view's `did`, held by the W10 rule
  test and the journey's `workflow_view` check). A workflow that starts on a row's state lists
  each row it took.
- A start on the clock changes in place with ✓ and ✕ (one start field, shared with an agent's
  routine form); ⋮ has Change this workflow (Change this module with the workflow as its tag,
  behind the person's words) and its runs in Logs (Logs on one workflow, its tag ✕ showing all).
- One tag part for what a box or a list is narrowed to (the assistant's About tag uses it too).
