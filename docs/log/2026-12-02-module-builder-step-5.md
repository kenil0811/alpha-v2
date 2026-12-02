# 2 Dec 2026: Module builder redesign, step 5: Change this module

The plan's last step (calls 17 and 18), on Kenil's yes (12:10).

- Change this module sits in every module's menu, after Rename (ui-rules S4), and opens New module
  at `#/new/change/<module>`: "What should change in <module>?", Send gives the Module builder a
  build that sits on that module (the task's place), titled "Change <module>: …", whose flow goes
  by the module's name from the start.
- A change build needs no question before its brief (rule D16's words): its brief is the change,
  short. The builder's instructions: start from the module (module read, the changing-a-module
  skill), ask only what the change needs, keep what is the person's, its checks pass again.
  Automations kept in it wait for Turn it on (D18) and its checks run at each turn's end (D21).
- The Chief of staff (Alpha's own words, `config/system.md`): a small thing in a module (a table, a
  field, a list, a choice, a line of a rule) it does at once; a whole module, or a change to what one
  does by itself, goes to the Module builder, which opens a build on New module. An ask of the
  builder that names a module as a module ("in HN Watch", "the HN Watch module") becomes a change
  build on it.
- Journeys: `a-change-built-on-a-module` (new: Change this module on the invoices kit, "also warn
  me when a supplier's invoice is 20% above their last one": a short brief, a Terms line kept on
  its card, a second check kept, both passing, no new module, Ready, Turn it on) and
  `the-chief-hands-a-module-to-the-builder` with its step-5 waits taken off (a whole module opens a
  build; "track what I eat" is a Meals table at once) both pass ($1.17). The journeys' build step
  takes `module` for a change, and the build check `made` counts the modules a build made.
