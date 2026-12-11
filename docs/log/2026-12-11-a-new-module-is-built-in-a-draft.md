# A new module is built in a draft

10 to 11 Dec 2026. Week 2 of the core plan, step 1 (Part B, B1 to B4). The design and its eight
calls are in the week 2 document, all answered Yes on 10 Dec, 23:16.

- **The draft** (`core/src/modules/build-draft.ts`): from Build it a new module's build has a
  folder, `<tenant>/drafts/<task>`, a kit with nothing in it yet. The builder writes the whole
  module there with its file tools: module.yaml (business case, tables, fields, lists, tabs, uses),
  setup.yaml (the sources and lines it ships), workflows, scripts, pages, tests, NOTES.md.
- **The walls** (rules D16): the file wall lets a build write its own draft, module.yaml too, and
  no module's folder while it is in one; a session reads the drafts folder, and the shell's sandbox
  lets it in. shape, keep, module set and the row tools refuse the build, with where its draft is
  and how to work there. A draft ships no rules.yaml: a Never or Ask first line stays the person's
  to Save.
- **One check** (`draft-check.ts`, the build tool's `check`): the kit check a developer runs, a
  module or table name taken in this Alpha, then the draft's tests, and which workflows no try has
  run from start to end. Tests and tries make the draft the way a module's always were made
  (`buildTogether`, the rows the case gives and no others), since that is how its tests run again
  once it is a module made here. `pnpm kit test` on the same folder installs it with its setup
  rows, so a case may see more rows there: to settle with the developer door (B6).
- **Tries** (`trial.ts`): `tryDraft` runs from a copy of the draft, the modules it uses staged
  beside it; a try that passes is noted by its build and its code's hash. Where the owner asks
  before new sites, a draft's try reads the sites its builder was shown or allowed.
- **Ready** (D17): refused while the check faults the draft or a workflow has no try from start
  to end; it lists the draft's workflows and says Turn it on puts the module in. The check and
  Ready also put the draft in a world of its own first (`draftFaults`), so what only an install
  shows is found before the person's press: the first test build's Turn it on failed on a list
  named All, which the kit check does not see, and the builder had to put Ready again.
- **Turn it on** (D18, `turn-on.ts`): the draft is installed the way a kit is, then what marks a
  kit is dropped (its kits row, the hashes of its files and rows, the kit's hold on its lines), so
  it is made here and open. Each workflow tried from start to end goes on and runs once. One that
  cannot go in stays a draft, the build is not on, and the builder is told why. The engine counts
  as at work until that is done.
- **What moved to after the press**, because the module is not there before it: the person's own
  rows from a file they brought, each Never or Ask first line on its Save card, the look at a
  page on a real row. The builder's instructions and six skills say so. A picture of a draft's
  page before Turn it on comes with step 3.
- **A try's pages are kept for its build** (`readOnce`, config `try_pages_minutes`): the first test
  build spent about 6.5 of its 13 minutes reading the same made-up pages at a person's pace,
  three times for the reader and once more for the whole workflow. A page a try read live is now
  used again by that build's later tries; a failed read is never kept, and the first real run
  reads all anew. Writing the whole module took about 3.5 minutes.
- **Turn it on runs the chain**: after what starts by the clock or a change, what starts on a
  row's state runs too, so the rows the first run left there are taken up at once. The first test
  build's builder told the person their applications "should start automatically" and to say
  "run it now" if not.
- **A change to a module that is there** is as it was, through the doors: step 2.
- The build page says, in the ⓘ beside Building and Ready, that nothing in the person's Alpha
  changes until Turn it on (ui-rules M4). Deleting a build midway drops its draft.
- The journeys' checks read a draft that is not in yet (its workflows, the rows it ships), and the
  builder journeys that looked at the firm's world before Turn it on look after it now.
- Journey `a-job-search-runs-as-workflows` in a draft, twice. 10 Dec 23:39 (21.6 minutes, $6.72):
  built, put in and ran, with the three faults above (the failed first Turn it on, the pages read
  over and over, the chain not run). 11 Dec 00:05 (20.8 minutes, $4.31), after those fixes: one
  Turn it on, nothing in the world before it, one module after, the chain run at once, no error.
  One check failed: the reader wrote the board that is down into a Problem field of its own and
  the run said "6 of 6 rows done", where the run should name the row that failed. The skill now
  says a row that cannot be done fails with why. Before drafts the same build took 20 minutes and
  $5.09. The build itself (Build it to Ready) was 11 minutes 45 seconds, as before: the time is
  the builder's own rounds (16 tries and 14 checks in that run), not the writing of the module.
- The third run, 11 Dec 00:27 (26 minutes, $3.94): the board that is down was named by the run,
  as the skill now asks. Its first real run failed at Rank all the same: the one line Alpha judges
  ran code no try had reached, because a try held only the rows it was given and the lines the
  module ships were not among them. The builder mended it and the next run was right. A draft's
  try now starts with the rows the draft ships (`landShipped`), but in a table the try gives rows
  for, so a try with no rows of its own is the run Turn it on will start (rules D14). A test's
  case still gives every row it needs, as a module's tests do once it is made here.
- The fourth run, 11 Dec 00:55 (16.5 minutes, $2.89, the quickest and cheapest of the eight runs
  of this build over two days): one Turn it on, nothing in the world before it, the first real
  run right, the chain run at once, no error. Two checks failed on the builder's own choices, not
  on the draft: Rank and Shortlist came out as one step, and the board that was down was shipped
  switched off, so no run named it. The skill now says a source that fails while it is built
  ships switched on. The step split is the brief's to catch: the person sees the steps drawn
  before anything is built. This report is the one kept.
- Pushed on his "looks good" (11 Dec 01:15).
