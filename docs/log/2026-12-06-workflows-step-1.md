# 6 Dec 2026: Workflows, step 1: the journey first

The workflows design (agreed 6 Dec, all 36 calls yes) is built step by step on Kenil's yes; the
steps done by a person and the map wait. Step 1 is call 22: the job search becomes a journey that
fails on main.

- `a-job-search-runs-as-workflows`: on New module, a person asks for a daily job search over six
  made-up sources (three boards on one board system, two careers pages of another kind, and one
  board that is down), ranked and shortlisted by their own criteria, with an application and a
  tailored resume for each job shortlisted (`journeys/fixtures/sites/jobs`,
  `journeys/fixtures/builds/job-search`). It passes when the brief draws the workflows, one daily
  workflow reads, ranks and shortlists in that order, the sources are rows and no step copies
  another, the board that is down is named in a run that still ends well, at most three jobs are
  shortlisted, the same job on two boards is one job, and every shortlisted job, one shortlisted
  by hand included, is picked up by the application workflow.
- Its checks read the world (`core/src/journeys/workflow-checks.ts`): `workflow`,
  `sources_as_rows`, `copies`, `workflow_ran`, `in_state`, `picked_up`, `named_rows`, and the build
  check's `workflows`. Until workflows have steps, each automation reads as a workflow of one step.
  An `edit` step with no field types the value into the choice field that offers it, and a row is
  found by the start of its name when only one fits.
- The runner waited at most a minute for a run a step started; it now waits the step's minutes, so
  a long first run after Turn it on is judged when it ends.
- On main it fails as it should. Two runs: the builder kept one automation that did everything (read,
  ranked, shortlisted and wrote three applications), then two (a morning read, and applications on
  any change to Jobs or a button). The sources were rows both times; nothing had steps, and nothing
  started on a job becoming Shortlisted. The second run also found a gap in the builder: its Ready
  card was let through with both automations untried, so Turn it on switched nothing on.
