# 2 Dec 2026: Module builder redesign, step 4: proof that stays

The plan's step 4 (calls 11 and 16), with two calls of Kenil's of the same morning.

- His calls (11:26): the brief's and Ready's length limits out of code ("i dont want it
  hardcoded, should be instructions to keep it short and to the point"): the `brief` limits are
  gone from config and code; the builder's instructions and the build tool's words say short and
  to the point, a line never a paragraph. And yes to the unkept-files wall: rule D20, a turn never
  ends with a file in a module's places that it wrote by the shell or the file tools and never
  kept (Claude Code's Stop hook asks the gate, `modules/unkept.ts`; the core's own NOTES.md stub
  is no agent's file; a few times at most, never a loop). It caught one in the checks journey: the
  Chief had edited a script with the file tools and said so when the turn was held.
- A module's checks are its tests (`modules/checks.ts`, rule D21): after any change to its files
  or tables (kept, shaped, made, removed, installed), the core runs them again, never the model,
  each in a world of its own on its recorded answers. A turn that changed a module hears at its
  end, through the same Stop hook, a check its change broke ("tell the person that first, then
  mend it"); a change made outside a chat (a kit's update, the person's edit in the window) is
  checked on the core's minute tick and puts a card on Home only when a check that passed now
  fails (Ask Alpha to fix it, or Leave it), closing itself once they pass again. A module that
  cannot even be made for its checks fails each, with why. A failing check never refuses a change.
- Module details shows Checks under What it is for: each check, how it last came out and when,
  and Run now (`POST /api/modules/:id/checks`, no door: it writes nothing of the firm's).
- The builder's instructions: a check a test can hold is a test the module keeps.
- Journey `a-change-runs-the-checks` rewritten to what holds: its first premise (renaming a field
  breaks the check) was wrong, since a field keeps its key and the script reads by it, as the
  Chief found; now the person renames the table in the window, the tick's checks find it broken and
  put the card on Home, and asked to mend it in a chat the Chief leaves the checks passing. It
  passes ($0.84 over three runs), with the-builder-briefs-before-it-builds,
  a-built-module-has-a-tab-on-each-row and a-page-and-a-button-beside-a-module ($3.89). The
  journeys' tick (`due`) checks changed modules as the core's does.
