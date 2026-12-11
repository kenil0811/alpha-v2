# A change to a module is made in a draft

11 Dec 2026. Week 2 of the core plan, step 2 (Part B, B1 and B4, calls 5 and 6 of the week 2
design). Step 1 was pushed the same night (7e6f1e2c) on his "looks good".

- **The copy** (`core/src/modules/draft-change.ts`, `stageChange`): at Build it, a change's build
  copies the module into its draft: module.yaml as the core writes it now, in the newest format and
  with each module it reads named as a kit; its workflows, scripts, skills, pages, tests, files and
  notes; an older module's automations folder too, so a rebuild can take it out; never its rows.
  The hashes of what was copied, and of each workflow's steps and code, are kept beside the draft.
- **The doors stay shut** to the build, as for a new module: shape, keep, module set and the row
  tools refuse it with where its draft is; the module tool's check and test point at the build
  tool's. The module runs as it is.
- **Ready** (D17): `changeSummary` works out what changes, in the person's words: workflows new,
  changed or gone, tables new, fields and lists gained, pages, rows shipped, sites. A copy that
  changes nothing gets no Ready. A workflow the change left alone counts as tried. What changed in
  the module since the copy was made is named under Stays as it is.
- **Turn it on** (D18, `applyChange`): files go in three ways by the copy's hashes (added,
  replaced where the module's own is as copied, removed where unchanged; anything changed
  meanwhile stays and the builder is told which); tables and lists only where the copy changed
  them, through `shapeTables` and `shapeViews` with only those tables, so a table left alone is
  never shaped again; the rows the copy ships land only where none has that key. Nothing is
  deleted: a dropped field or table stays. A workflow the change added is switched on once tried;
  one that was there keeps its state; only the added and changed ones run once.
- **Kits** (M2, M4, call 6): a managed module's change is refused at its brief. A kit someone else
  keeps takes the change on the person's Turn it on, their one yes for all of it, and its keeper
  is told once. The module stays that kit's: its version and what it shipped are as they were, so
  what the change touched shows as the firm's.
- **What did not change**: a small change outside a build goes through the doors as before. The
  walls for a build with no draft (a workflow held paused, the undrawn workflow) are still in the
  code for a build begun before drafts; they go with step 3, where D15 to D18 are reworded.
- Tests: the build rules' change cases are rewritten on the made-up Bakery, Case desk and Supply
  kits (19 cases); `draft-change.test.ts` holds that a copy brought back with one file changed
  leaves every table and list as it was.
- Pushed on his "looks good" (11 Dec 01:37).
