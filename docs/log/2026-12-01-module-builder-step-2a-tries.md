# 1 Dec 2026: Module builder redesign, step 2a: tries in a world of their own

Kenil's look of step 1: the button worked, but its tries had touched his rows. Asked for a button
on each client that adds the next month, the Chief of staff tried the script on Fern and Hollow's
real months, then removed the month it had added; Alpha remembers a removed row's key and never
lands it again (D4), so his own presses on Fern and Hollow added nothing, and its fix wrote another
real month. "We can't let it corrupt data, it needs to be clean"; on mock data. His yes (1 Dec) to
a try in a world of its own, built as the start of step 2, beside the module tool's Test.

- A try (`core/src/modules/trial.ts`): the module, and every module whose tables it reads, staged
  as kits (makekit.ts `stage`, which now stages for a try: the files its scripts read, a reached
  module named as the kit staged beside it, no place, no core or People mark) and installed into a
  fresh world; the made-up rows the agent gives seeded, a relation by the name of a made-up row;
  sites read live under the firm's own site rules (a Never, and asking before new sites) or from
  the pages the try gives; connections only from answers it gives; drafts and cards only said. It
  says what the run left (rows added, changed, removed, by table), what it would draft and ask, and
  what was refused, and the world is thrown away.
- The run tool (`engine/tools/run.ts`, out of desk.ts): a try by default; `on` presses a row's
  button on a made-up row; a script by its name. A run in the firm's world needs `real: true` with
  `asked_in` quoting the person's words this turn; that run now hands an automation its input (a
  row's button on a row), which it dropped before.
- Rule D14 with its test (`core/src/rules/tries.test.ts`); the guide's doors for scripts and
  automations and keep's words say a try never writes the person's rows and nothing is tidied after
  one.
- A journey step `press` presses a row's button through the window's route; journey
  `a-try-leaves-no-trace` builds the button, checks the person's rows hold only what they gave
  (none landed, none removed), then presses it on each client.
- On the real model (round 2026-12-01-2150, $1.34): a-try-leaves-no-trace passes (the try ran in
  its own world, the person's six rows untouched, none landed or removed, then each press added its
  month), with a-page-and-a-button-beside-a-module and a-reader-for-a-list.
