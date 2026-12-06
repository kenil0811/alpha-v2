# Journeys

One YAML file per journey: steps (say, answer a card, give a folder, connect an account on
recorded answers, serve a made-up site that later steps say as `{site}`) and checks on the world, run on a fresh tenant of its own with the real model. Reports go in
`docs/journeys/`, which keeps each round's summary and the latest report of each journey; older
reports are in git history. `docs/design.md` says what they are for. `pnpm journey <name>` runs one
(`--times N` runs it N times, each on a fresh world), `pnpm journeys` runs them all, and a
client's run from its own repository with `--from ../<client>/journeys`.

A `row_tab` step uses a tab on a row as the person does (open, refresh, edit, save, discard, change a figure at its source), and a `row_tab` check reads whether the row shows it, where it stands, what it says and what it holds; both wait on the tabs build (tabs on every row) until it lands.

The person's own steps in the window go through its routes: `edit` (a value typed over a row's),
`remove` and `reset`, each naming a row by its name or its own key. A `site` named again with a
`state` serves the pages in its `states/<state>/` folder at the same address. A check with
`waits: <what>` waits on what it names, as a rule in `docs/rules.md` does (Dell's contract): its
report says "waits", and the day it holds it fails with "holds now: take off waits". A journey whose every check
waits is not run.

A journey's `plugins:` names the plugins its Alpha has switched on, as that Alpha's `alpha.yaml`
does (`plugins: [interviews]`); with none named, none loads, and one named that is not in
`plugins/` fails the journey before its first step. A `plugin` step presses a button on a
plugin's screen, or reads the screen, through the plugin's own routes. An `interview` step
answers an agent's cards one at a time as they come, each by the first of its answers whose
pattern fits the card: a choice or the person's own words, and on a card of lines (About you)
the first so many dropped and the rest kept; `until` stops at a card and leaves it waiting.
The stand-in computer of a `bridge` step lends its Calendar, Contacts or browsing history on
recorded answers, and `due: { days: 31 }` is the scheduler's tick that many days on.

Set up Alpha, the onboarding story, is pressed through its own routes (`/api/story`, the
contract in `core/src/journeys/story-steps.ts`). A `story` step does a chapter's act with what the
person gives it (`body`), its Skip (`skip`, with `refused: true` where the story must refuse it),
every chapter before one skipped (`skip_to`), or What I learned answered question by question,
About you's first so many lines dropped and each playback taken by the first answer whose pattern
fits. `as: <name>` takes the step as a member the owner added with a `member` step. `claude:
unset` starts the Alpha with no way to Claude until its Claude chapter is given the runner's own
token as `{claude}`, which no report shows. The `story` check reads where a person's story
stands (its chapters, where it is, done, Home's row), `story_says` what a chapter's screen says
and never says, and `needs_you` how many cards wait on the person.

A `build` step makes a module on New module as the person does (the Module builder redesign,
step 0): the files of a folder brought in with Import (`files`), the words sent as Send gives
them to the Module builder, as a task whose work runs in its own thread, and the builder's cards
answered one at a time as they come, each by the first answer whose pattern fits a line of its
words, detail or answers, and otherwise with what the card recommends, as a person who takes the
builder's advice would; `until` stops at a card and leaves it waiting, and a `build` with no words
goes on with the newest build. The `build` check reads that build from the world: its questions
before the brief (and that none asks about tables or fields), its brief (the card answered with
Build it) and what it says, its steps and whether each is ticked, its Ready card (answered with
Turn it on) and whether it lists every check of the brief, whether the automations it made are
paused or on, what the builder said in it and what it searched the web for. `module_tabs` counts
a table's tabs, `module_tests` the checks a module keeps and how many failed when they last ran,
and `table_like` the tables whose names fit a pattern. A journey that needs the Module builder says
`alpha_agents: true`, keeping Alpha's own agents at its start as a started Alpha does; the
journeys before it count only the firm's agents. `pnpm journey <name> <name> …` runs a few as one
round, with its summary.

Workflows (the workflows design of 6 Dec) are read from the world by their own checks
(`core/src/journeys/workflow-checks.ts`), over the firm's own modules, built or from a kit (never
Alpha's own People and Calendar): `workflow` a workflow by its
name, its start in words and its steps in order; `sources_as_rows` the addresses a step reads held
as rows of a setup table; `copies` the steps that run the same code with other fixed inputs;
`workflow_ran` what a workflow's newest run did; `in_state` the rows whose choice holds a state;
`picked_up` whether every row in a state has a row of another table pointing at it; `named_rows`
the rows of a table carrying a name; `step_did` what one step of a workflow's newest run added and
changed, read from its run's own lines; and the build check's `workflows` those drawn on its brief.
An `edit` with no field types the value into the choice field that offers it. The person's steps
on a workflow go through the window's routes (`core/src/journeys/workflow-steps.ts`):
`run_workflow` presses Run now on it, `switch_row` switches a source off or on from its row's
menu, and `card` answers a waiting card on its own page; a step that starts a run ends when that
run does. A kit's files may say `{site}`, filled with the made-up site's address.
