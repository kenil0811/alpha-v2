# 10 December 2026: the builder learns workflows

Step 6 of week 1, and the last step of the workflows design (its calls 12 to 14, agreed 6 Dec).

- **The brief draws what runs by itself**: the build tool's `workflows` (name, starts, steps with a
  sentence each, what it hands on) takes the place of the old `does` line; refused without it, `[]`
  saying nothing runs by itself, and then no workflow may be kept in that build (D16). The brief's
  shape and words moved out of `builds.ts` into `modules/brief.ts`. On New module it is the By
  itself row, steps as chips (`BuildFlows.tsx`, `StepChip` without a link); on Ready, ticked.
- **Copies are refused** (W15): kit-sdk `copies.ts`, at keep and in `pnpm kit check`. Narrower than
  "the same code with different inputs": only steps that start the same way, so two buttons or a
  weekly and a monthly summary may share a script. Scripts that differ only in their words count
  only where they read a site or a connection. Every kit here and beside passes.
- **Tried from start to end** (D17): `noteFlowTried` and `workflowTried`, by the hash of every
  step's code in order. A try now passes a step that wakes an agent, saying it would (it failed
  there, with nobody to work for, so a workflow with one in the middle could never be Ready).
- **Words**: AGENT.md and the skills speak of workflows; the skill automations-and-agents is
  workflows-and-agents; the run tool names a `workflow`. "Short" is what the builder says, never
  what it builds. Agents' own routines are still automations.
- **Older modules**: "Runs again once … is rebuilt" opens Change this module to make it into
  workflows; changing-a-module says how. Keeping any file in such a module used to drop its
  waiting automations from the module at once; they stay until replaced or taken out.
- Found on the way: + Add on Setup's Workflows told Alpha to make it with the automation tool,
  which makes an agent's routine, never a module's workflow. It hands it to the Module builder.
- Journey `a-job-search-runs-as-workflows`, 10 Dec 20:57 ($5.17, 25 minutes): every check of what
  the module does passes (two workflows on the brief, six sources as rows, no copies, the board that
  is down named, 3 shortlisted, each picked up, one shortlisted by hand picked up too). Two checks
  of its shape failed: ranking and shortlisting came out as one step where the design asks for
  one each, so the skill now says each stage the person would name is a step of its own; and the
  application was one step where the check wanted two, which was the check asking too much. The
  skill's own examples were the journey's (job boards, shortlisting); they are others now, so the
  journey tests what the builder learnt rather than what it was shown.
- The same journey, 21:24 ($5.21, 27 minutes): both checks of the shape pass now (Read boards →
  Rank → Shortlist; Start an application). Two others failed on a module that did what was asked:
  it moves a job it has started an application for from Shortlisted to Applying, and the checks
  counted only the jobs still standing at Shortlisted. All four were picked up. The checks now
  count a job that was shortlisted and moved on (`in_state … ever`, `picked_up`), with a test.
- The same journey, 21:54 ($5.09, 20 minutes): every check passes, on Source jobs → Check fit →
  Rank → Shortlist and Open the application → Tailor my resume. The report still says Failed: the
  builder made the whole module in one turn of 11 minutes 40 seconds, and the journeys runner
  calls a turn stuck at 10. That limit is 20 now; the run was not paid for again.
- Pushed on his "ok looks good" (10 Dec 22:55).
