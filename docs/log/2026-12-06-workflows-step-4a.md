# 6 Dec 2026: Workflows, step 4a: the core under the Workflows tab

Step 4a of the workflows design's steps 4 and 5 (their doc's fifteen calls answered 6 Dec; call
10, Ask Alpha opening Change this module, "ok for now"). The window comes in 4b to 4d; this is
what it draws from.

- Headings are outcomes (W8): each heading a step decides by is one of its outcomes, with the
  sentence that says what it does, refused at keep and by `pnpm kit check`. The repository's test
  kit gained the outcomes its headings lacked.
- What a step does, kept honest (W9): a workflow kept with a step's does unchanged, though that
  step's script was kept after it, is refused ("say what Rank jobs does now"), judged by the
  module's own history; a build's Ready waits while any step's does are older than its script.
- Rows each line caught (W10): a step that decides by lines answers `caught`, the rows each line
  acted on; the core keeps them on the step's run, only for lines of the table it decides by and
  only rows its run was handed, worked through or wrote. Job watch's Rank now answers it (a Must
  have line catches the jobs that missed it, the others the jobs that met them). It replaces the
  `found` words in 4c.
- What a step wrote: as a step ends, the rows its run added and changed and the fields it wrote
  on them, read from the journal's lines of that run and the versions they tagged, and the rows
  each outcome's choices were written on, kept on its run (`runs/wrote.ts`); an agent's step, when
  its task ends.
- The workflow view (`api/workflow-view.ts`): `GET /api/modules/:id/workflows` and
  `GET /api/workflows/:id` (a run asked for, and earlier runs past ten) give each workflow's head,
  each step's uses (the rows of the table it reads, on and switched off; the lines it decides by
  under its headings; its outcomes) and how it went in the run shown, and its earlier runs, one
  line per row taken for a workflow that starts on a state; and where its rows go next, an outcome
  another workflow starts on. A run again from a step shows the steps before it from the run it
  went on from. `GET /api/runs/:id/rows` gives the rows a count opens. Every count comes from the
  step's run's records (W10, its rule test and the journey's new `workflow_view` check).
- A live count: a step working a list counts each row's answer as the script sends it, and tells
  the window at most once a second.
- A start changed in place: the route that changes an agent's routine changes a module
  workflow's start too, its trigger alone written anew where it stands and kept as the person's,
  so the file is the firm's own after; its name and what it does are changed by asking Alpha.
