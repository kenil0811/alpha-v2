# Alpha: the design

What Alpha is today, checked against the code. It says what is, never how it came to be: that is
in `docs/log/`, and the long design this one replaced is on the branch
`reference/full-2026-11-06`. It changes only on Kenil's yes.

Two lists sit beside it and win on their own ground: `docs/rules.md` for who may change what, and
`docs/ui-rules.md` for the window.

## What Alpha is

Alpha gives small businesses AI over their manual flows and legacy systems. A firm gets its own
Alpha: a world that holds its data, agents that work in it, and a window to see and change it.
The runtime is the same for every firm.

- **Kenil owns what must be reliable:** connectors and shipped kits, with code, tests and versions.
  Nothing for one client lives in this repository; a client's kits and notes live in its own.
- **The model owns what must be flexible:** the firm's tables, pages, skills, automations and ad hoc
  requests. It never builds or patches a connector.
- **The firm owns its data,** in formats other tools open (`docs/data.md`).

Alpha should be useful first. Guardrails are added as they are needed, and no limit is placed on
how much an agent looks up or does: agents judge that themselves.

## The shape

```
 Mac app (Tauri) or a browser
        │ HTTP + websocket
 ┌──────▼──────────────── the core: one Node process ──────────────────┐
 │ api       scheduler    engine (desks, tools, gates)    world        │
 └──────┬──────────────────────────────────────────────────────────────┘
        │ children, each under the sandbox
   Claude Code sessions · scripts · one process per connector · browsers · Docling
```

One process serves everything. Anything that runs code the core did not ship is a child under the
sandbox, whose proxy runs in the core: a child reaches only the hosts listed for its own process.

The data home is `ALPHA_HOME`. It holds `alpha.yaml` (what the install knows), the per-install
`token`, and `tenants/<id>/` with `world.sqlite`, `files/` (by hash), `modules/`, `agents/`,
`desk/`, `instructions/` and `backups/`. What differs by computer sits behind one `Platform`
interface in `core/src/platform/`, and `pnpm check` refuses a Mac call anywhere else in the core.

## The repository

| Folder | What it is |
| --- | --- |
| `core/` | The service, its `config/` of prompts, models, limits and words, and the journeys runner |
| `window/` | The web app the core serves |
| `kit-sdk/` | The kit contract, every part with what it is and when to use it, from which `docs/kit-api.md`, `docs/kit-format.md` and the guide topics are made |
| `connector-sdk/`, `connectors/`, `connectors-extra/` | What connectors are built on, the set that ships, and those added by hand |
| `bridge/` | The Bridge, run on a person's own computer to lend Alpha what they turn on there |
| `plugin-sdk/`, `plugins/` | The seam for first-party plugins, each on only where an Alpha's `alpha.yaml` names it: `interviews` today |
| `desktop/`, `release/`, `scripts/` | The desktop app (the Mac's and Windows'), the installers and `alpha` command, the releases and the walls |
| `journeys/` | Journeys as YAML, their reports in `docs/journeys/` |

Imports go one way: `core/src/world/` knows nothing of the engine, the engine nothing of the api.
A connector imports only the connector SDK, and the window only the api's types. Node 26 runs the
TypeScript directly, so only erasable syntax is used. No file passes 600 lines, bar the few named
in `scripts/long-files.ts`.

## The world

One SQLite file per firm, opened through `node:sqlite`. `core/src/world/schema.sql` is version 1
and is edited directly until the first client is installed; migrations start then. Every write is
a function of the world that writes its journal line in the same transaction, and nothing else
writes the file.

**Tables and rows.** Each table is a real SQLite table with a typed column per field. A field is
text, number, money, date, choice, relation, person, file, link, email, phone, notes or summary.
Every value carries provenance: stated, looked up, estimated, assumed or computed, with its source
and time. What the person said stands: no machine writes over it.

A table's shape can say more. A relation may be *part of* its row, so the part lives and goes with
it. A table may be *setup*, read by its module rather than shown as a tab. A choice may hold
several, as tags. A person field may say `per: person`, one row for each person. A summary is
worked out from the rows pointing at this one and never stored. Every table, field and view has
an `about`, one sentence on what it means and whose sentence it is.

**Alpha's own tables and mirrors.** Every table is one or the other. A mirror's rows belong to the
system its connector names, and they come and go only with that system. Alpha's own fields may
sit beside them. `docs/rules.md` has the detail.

**The journal.** Append-only lines saying who, what, when and for which turn, run or card. Each
line's hash covers its content and the hash before it, and the chain is checked at every start
and by `pnpm journal verify`. A line that writes rows carries a short hash of each value, so a value
changed in the file is found. Each daily backup leaves the newest hash beside it, outside the world. Old lines that only said something was read fold into one line a day.

**Undo.** A removed row waits whole in `removed_rows` for 30 days and Bring back returns it. Each
version keeps the line that replaced it, so Revert of a run, a turn or a line puts back what it
did to rows in one transaction. Revert is itself a line.

**A row's discussion** (A8, 10 Dec). Every row of every table has one: a line for each thing said
on it, oldest first, with who said it and when (`row_says`, `world/discussion.ts`). A person says
it in the row's panel or on its page, an agent with its `say` tool, and @ mentions a person or a row
as the notes field does. Anyone signed in may change or remove any line; each change is one journal
line holding the line as it was and is, so Revert puts it back, and a removed row takes its
discussion to the trash and back (rules A7). The model reads it in the view `row_discussion`, as
data, and a list marks each row with how many lines it has and who spoke last.

**What reaches a person** (A8, 10 Dec). Each member of this Alpha is one of People, tied in
`member_people` (made in People's own Contacts when People has no one of their name). A tag of a
member in a discussion or a notes field, a person field newly naming them, or a task given them is
a line under For you on their Home (`for_you`, `world/for-you.ts`), read from what each write
changed, by any door; never their own doing, and a row opened is seen. A row tagged lists the tag
under Mentioned in. An agent tagged on a person's line gets a task on that row, given to it, to
answer in the discussion. The @ list offers members, agents, rows, then contacts (rules A8).

**Also in the world:** people and organizations, derived from the rows that name them, with hard
keys merging at once and soft matches proposed on a card; documents as chunks with their positions;
saved views; cards; tasks; rules; agents and their asks; what each use of the model spent.

The model reads the world in SQL over read-only views on a read-only connection.

Backups use SQLite's backup API, once a day, keeping the last 7 days and 4 weeks, with the modules
and files mirrored beside them. Removing anything removes all that goes with it and journals the
removal; the journal itself is never touched.

A file made from a conversation (`export`, files step 3, 8 Dec) is kept with the person it was made
for (`files.made_for`, and `made_files`: what it read, so Retry makes it again in code, how far it got,
what failed). It is theirs alone (rules F1): every door to a file (its bytes, its view and pages,
pictures, Settings › Files, an import, an agent's file tool, a row) checks it, the owner included; it
is never read into documents, so search never reaches it; only its person deletes it. It runs
beside the conversation: the tool waits as a run does, then the file comes by itself, its line under
the reply once the reply is in, counting while it still reads (a live `made` event to its person
alone); its name saves it. Logs says who exported
what and how many rows, never what is in it, and a boundary covers an export by the connection it
reads (`<connector>.export`).

## The engine

**Desks.** Each person has a long-lived session with each agent they talk to, called a desk, and
each task given to an agent has a session of its own, called a lane. A desk speaks to the model
through a provider (`engine/provider.ts`). The one provider is Claude Code through the Agent SDK,
reached by the person's own subscription or the firm's API key, kept in the Keychain and chosen
in Settings. Alpha never sees the subscription's token. Model names are in `core/config/models.yaml`,
and each agent's model can be changed beside its composer. Each one-question use (reading a
document, judging, a plugin's own question) runs on the model `models.yaml` names for it under
`asks`, one of the agents' models; a pasted token is checked on the desk's own model. Claude is the
only provider.

**A turn** is what the model wrote and the steps between, in order, kept that way in the journal
and shown that way in the window. Streaming text goes to a live store that redraws only the turn
under way.

**Tools.** The SDK's shell, files, web and subagents, and Alpha's own, served in process:

| Tool | Does |
| --- | --- |
| `query`, `search` | Read the world in SQL, and search across it |
| `write`, `change`, `shape`, `file` | Add, change or remove rows; make or change tables and views; read and place files |
| `task`, `automation`, `nothing_to_report` | Keep tasks and standing work; a scheduled run saying it found nothing |
| `ask`, `memory`, `rule` | A question card; an agent's short facts; a sentence filed by its kind: a boundary for the person's Save, or a How to work line kept at once |
| `list_agents`, `ask_agent`, `answer`, `stop_agent` | Agents working with each other |
| `connect`, `look`, `keep`, `module`, `run`, `guide`, `build` | Open a sign-in, see a page, keep a file in a module, read, set a part of, check or test a module, try a script or an automation in a world of its own (or run it in the firm's on the person's words), read what a part of a module is, put a build's brief or its Ready on a card |
| `export` | A file made for the person who asked, on their own words (their message, or their answer on a question card of their conversation): code reads every row of a connection's reads, a query or the agent's own file into Excel (an About sheet first, a list inside a row on its own sheet), CSV, Word or a PDF (the same About and lists as tables), a zip, and the model gets the counts and each sheet's first rows |
| `browse` | Work through a website as the person, in a browser that keeps their sign-ins: open, read, find, click, type, keys, choose, scroll, back, wait, picture. A page comes back as numbered elements; each step keeps a picture. A page drawn on a canvas is read from the site's own text export or its picture, and clicked at a place in the picture. Reading and clicking ask nothing; putting something into a site asks once for the agent, the site and the work, and what cannot be taken back asks each time (rules L2, L3) |

Each connector adds a server of its own tools. Each tool declares its effect, and `engine/gate.ts`
is the one place a call is journaled and put to the gates, whatever route it came by.

**Context, in four layers.** The system prompt is Alpha's own words alone (`core/config/system.md`).
At session start and after compaction come the standing instructions, the modules with their notes
and skills, tables with what a row is, files, people, connections, and the rules in force. On each
message come the clock, what changed elsewhere, open cards and a short hint of what matches. The
model fetches everything else, and a table's fields arrive with its first use in a session.

## Agents

An agent is a row and a folder (`agents/<id>/`) holding its instructions, skills, files and
routines. Every agent can do what the Chief of staff can; they differ by instructions, memory,
skills and model. `reach` is empty on every agent today, and one function reads it, so limits can
come later as a small change. The Chief of staff is always there, has no row, knows every agent,
and makes and changes agents without a card. A change to an agent's files is a commit, so it can be
undone from its line in the chat.

**Where an agent comes from.** Made here, in a conversation; or shipped, in one format (`AGENT.md`
with its name, title, description and model on top and its instructions below, beside `skills/`,
`files/` and `automations/`). Alpha's own ship in `core/agents/` and are kept at every start; the
Module builder is one, and New module opens its conversation. A client's ship in their kit's
`agents/` (kit API 3). A shipped agent has a lasting key and changes only with its source, its
instructions too; an update keeps its memories, conversations, its own files, its own How to work
and the model picked (`docs/rules.md` G1, G2). What the firm wants of a kit's agent is that agent's
own How to work, under its instructions on its page: a double-click on the instructions sends the
change to the Chief of staff, which keeps it there (`config/proposing-kit.md`; step 4, 28 Nov).
Instructions the firm had changed before go back to the kit on its first update to kit API 4, the
firm's kept beside them until the person deletes them, and the Chief of staff is given the task of
keeping their changes as How to work, asking first (`config/handing-back.md`). One deleted stays
deleted. Removing a kit keeps its agents, made here from then on, or deletes them.

**Working together.** An agent asks another with a brief, and gets one answer in a fixed shape.
One request stops at 8 asks or tasks given, or 4 hops in a chain, then waits for Continue. Alpha
counts these, not the model. What an agent does for a teammate stays out of that agent's chat. A
message naming one agent goes straight to it, and its answer is the reply.

**Memory** is short facts written during a conversation: the firm's or one person's, read by every
agent, each saying which agent learned it or which person wrote it (memory step 1, 1 Dec). One may
be read by a single agent alone, a fact about its own work. A person's own are read only in their
own work and never seen by another member, the owner included; a module's automation reads the
firm's alone. The essential ones are read at session start, the rest by search; Settings › Memory
shows all a person may read, and an agent's page what it learned. An agent's save says whose it is
(no default), writes days as dates and may give its last day (until), and is answered with the
closest memories it already has; a fact that changes is saved again with replaces, and the old one
is kept, replaced, read by nothing; one past its last day has ended, kept and read by nothing
(Replaced and Ended, folded on the Memory page). Walls refuse a secret, an order (How to work) and
"next week" (step 2). What a person wrote an agent changes only on their Change it, on a card,
and what a person changes on the page every agent hears on its next turn. Wherever an agent reads
a memory (at a session's start, in each message's hint, where its own lines come first, in a
search) it reads when it was noted, who learned it and its last day; a search may ask for the
replaced and ended ones too, and an agent hears when one it was given is no longer read (step 3).
A memory may be about one row, the firm's unless said otherwise (one from a person's own
connection is theirs): it shows on the row's page, comes along whenever that one row does (a
query's answer, the hint, Ask about this) while a list of many says how many have some, and it
follows the row: hidden in the trash, back with it, moved by a merge, gone with it for good (step 4).
Every change to a memory is kept on the line that says it, as it was and as it is: a person's
change or delete is a line in Logs with the old words and Revert, and Revert on a turn or a run
takes back what it noted (forgotten) and brings back what it replaced or forgot, only where nothing
changed it since; a revert of memories can itself be reverted (step 5).
How-to knowledge is skills, which agents can write for themselves; how the person wants things
done is How to work.

## Tasks and workflows

**A task** is one piece of work: a title, a state, a place it concerns, what it touches, an owner,
a due day, a reminder and a repeat. Given to an agent, it runs in its own thread with up to 4 at
once per agent, and the rest wait in To do. The thread ending well makes it Done. A card or a
failure makes it Waiting, with Run again. A due day alone is information. A task can be told to
start later, and each copy of a repeat given to an agent starts on its own day.

**A workflow** is a module's standing work (the workflows design, 6 Dec): a file,
`workflows/<name>.md` (kit API 7), whose front matter says when it starts, the steps it runs in
order and what it may touch, and whose body is its brief. A step `runs` a script, `wakes` an agent
(`wakes: <agent key>` in a kit, or picked on Setup, else the Chief of staff) or `makes` a tab, and
its `does` say in sentences what it does. It may `reads` a setup table row by row, work `on` a
table, decide by `lines` (a table written as text, under its headings) and name `outcomes`, each a
heading's sentence and the choice it sets. Bad shapes and names that are not there are refused at
keep and by `pnpm kit check` (`docs/rules.md` W1, W2). The work starts a module's workflow (a time
the work needs, a row changing, a row's button, a document filed, a row becoming a state), which
outlives any agent. A person asking an agent for something on a clock, for themselves, makes a
routine: a workflow of one step, `automations/<name>.md` in that agent's folder, with the person
who asked, shown on its page. A kit's agent ships clock routines only (`pnpm kit check`), and an
agent made here, deleted, passes its routines to the Chief of staff, still for who asked. When is
an hour, a day, a weekday, a named day, a week, a pattern, a table changing, a document filed, a
row's button or a row becoming a state.
The scheduler ticks once a minute, and a background job that fails says so: a journal line each
time and a card on Home after two in a row, or at once for a backup. One run of a workflow happens
at a time, a missed run becomes one run, and a workflow with 24 runs in a day stops until the next.

**What a run does.** A workflow's run holds one run for each step under it
(`modules/runs/workflow.ts`). Steps run in order and a step that fails stops the run there (W3);
the card it opens offers Run again from that step, which runs it and those after it on what the
stopped run had done (W6). Each step is handed what the steps before it added and changed, read
from the journal's lines of their runs, never their words (W5). A step that reads a list runs its
script once over every row that is on, in one process: a row that fails is kept with why while
the rest go on, a row switched off on its row is passed by, and the step fails only when none was
read (W4); at the workflow's minutes it stops, says how far it got, and the rows not reached go
first next run. A kit's setup row may start switched off, for a source the firm follows but should
not read yet; only a new row starts off, and an update never changes a row's switch (W14). A start
on a state takes every row that became it, whoever set it, each once (W7).
A module's script runs in the sandbox under the walls of its file. A step that wakes an agent
first runs its check, when it has one: a script that returns no wake, or wake with what it found.
A check only looks, and costs nothing. A wake opens a task in a fresh thread, told what to do, what
was found, how late it is and what it reported last, and the workflow's next step waits for that
task to end. It reports on the task's page, on Home and in a notice, never in the agent's chat,
though the agent knows what it reported. A run with nothing worth telling closes silently, and a
run cannot make or change workflows. A run still open holds the next, and they become one.

**What a person sees of one** (step 4, 6 Dec): one view of each workflow (`api/workflow-view.ts`)
gives each step's uses (the rows of the table it reads, the lines it decides by under its
outcomes, W8) and how it went in a run: rows read, failed and not reached, rows added and changed
and the fields written on them, each outcome's rows and the rows each line caught, all from that
step's run's records and each opening those rows (W10). A step that decides by lines says which
rows each line caught, and only rows its run touched are kept; a step's `does` are said again
whenever its script changes (W9). A workflow's start on the clock is changed where it shows, and
its file is then the firm's own. A module's workflows are the first card on its Setup (ui-rules
M6; 8 Dec, back to the design's screens and then calmer: what a workflow does and its steps, not
its runs): each workflow three short lines, a head line of its name and how it starts, its
sentence, which says what it does and never when (W12), and its steps as chips in order, each
saying what it changes as its newest run that wrote anything wrote it (W10). Its runs show there
only while one needs the person (stopped, failed, waiting on a card, W6, or waiting for its module
to be rebuilt, W13) or is at work; its last and next run are on its own page, and earlier runs
live in Logs. A workflow kept in the shape modules had before workflows does not run until its
module is rebuilt, and says so (W13). A step opens beside the page as its panel (M7),
one column with no card in it: which step of which workflow, what it does, the rows it reads with
their switches, its rules (each outcome a group with what it does and the lines under it), what
it writes, its last run said once with every count opening its rows, and Run again from this
step where a run stopped there. A heading of lines
a step decides by lives in that step's panel alone, never also on Setup's Rules. Change this
workflow opens Change this module with the workflow as its tag (a step's panel with the step),
and its runs show alone in Logs. Settings › Workflows is one table of every workflow (its module or
agent, how it starts, its last run, its switch), and a workflow's own page is its card plus one
light line of its start, its last run and its next. Paused stops a workflow's own start, on the clock or on a state, never a
person's press: Run now, its row buttons and a page's button run it once and leave it paused (W11).

## Cards, rules and walls

**Walls refuse; gates ask.** A rule for the model is one or the other, in code, or it is not
written.

**Three gates** are the only gates: anything that leaves the firm's world, deleting the person's
own entries when they did not ask, and a sign-in. A gate opens a card with a preview, what it
rests on and what cannot be undone. The call does not run. The person's yes lets the same call
through once when the model makes it again, so a yes outlives a turn and a restart.

**Boundaries** come before the gates (`docs/rules.md` K1–K4, 28 Nov). A boundary is a line on
one of three sides: Never (refused before it runs, naming the line), Ask first (a card in its words,
even where no gate would ask; never for a plain read) or May (no card where a gate would ask). It
holds for everyone, or only where it names a place: a module, an agent, one person's asks, one
automation. It covers a call in parts code can match: what it does, through what, to whom, which
sites, tables and fields, and whether Alpha does it on its own (an automation's run, its script, the
task it woke and any task that one handed on; never the person's own asks). It never names a row's
values: that is a rule of the module. Every switched-on line covering a call is read wherever it is
set, and the most careful wins. A call is in the module of its row or table (a send, of the rows
holding its recipients), else its automation's, else its draft's, else the modules its turn read or
wrote, else the page it was asked from. A boundary is approved by the person on its Save card or
noticed by Alpha; only the person approves one, and a line switched off is kept, to switch on
again. Always on a card is an approved May for exactly one kind of thing, offered after three
unchanged yeses. The model reads the lines that hold for it, grouped: everyone's, each module's,
each agent's own, the person's own.

**How to work** lines sit beside the boundaries in the same table (step 2, 28 Nov): how the person
wants things done, in their words, for everyone, one person or a module, under a heading when they
have one ("About you"). Nothing in code holds them; Alpha follows them, the narrower line where two
disagree. The two files they were kept in before are read in once and left as they were. Both kinds
are drawn and edited where they show: Settings › Boundaries, a module's Setup, an agent's page
(`window/src/Boundaries.tsx`, `HowToWork.tsx`; `docs/ui-rules.md` L41).

**A module's rules as text** (step 3, 28 Nov): a kit marks a setup table as text in its
`module.yaml` (its headings, the table its checks measure, the fields a reading fills; kept in the
world as the table's `written`). The person writes lines under the headings; each line is read into
one row of the table, found by the line's key, so the module's scripts read rows as before. The
model fits every line, with the measured table's fields and the module's script that runs the
check in front of it (`config/fitting.md`), since words can be anything (Kenil, 28 Nov); code only
guards the fit (the field is there, the test is the kit's and fits it, the value reads), asks once
more with what failed, and a line no check holds is saved at once as one Alpha judges on its own,
from each row's own words, where the kit lets it (`world/text.ts`). A kit ships its lines with its
own reading of each in setup.yaml, checked by code at install; on an update, a line the firm never
changed takes the kit's new words, and one it changed stays, the kit's new wording offered beside it,
marked new, for ✓ or ✕ (`world/text-kit.ts`; step 4). No effect is shown before a change is kept
(Kenil, 28 Nov: the rules doc's call 10 dropped). Agents change the text only, on a card saying how it reads (the rule tool, kind
module_rule); the row tools refuse its reading fields. A module's terms are lines among its rules
too (Kenil, 29 Nov: no sentence of settings): a table of terms says in its text which field holds
the term a line sets and which its value, and the model fits a line such as "We charge a fee of
2%" to one of the terms the module's script reads (`config/fitting-terms.md`), code checking the
term is one the table knows and the value suits its field (`world/text-terms.ts`). Setup shows one
Rules part, the kit's headings inside it, checks and terms alike. A line no check can hold is
judged by Alpha itself on each row, unless its kit names one of its agents (`judged_by`): just
before the module's automation runs its script, only the row and line pairs that changed, rows a
check of code's already failed under the same heading left out, packed into calls by a token
budget in `config/limits.yaml` (never by a count), each verdict kept with its why in
`text_judgements` for the script to read with `alpha.rows.judged(line, row)`
(`modules/runs/judge-lines.ts`, `config/judging-lines.md`; Kenil, 29 Nov).

**A kit's own lines** (kit API 4; step 4, 28 Nov): `rules.yaml` beside `module.yaml`, and one in an
agent's folder, ships the kit's boundaries (Never and Ask first only: a May stays the firm's to
give) and How to work lines, each by a lasting key, checked by `pnpm kit check` against the kit's
own tables and fields. Every line knows where it came from: the firm's, noticed by Alpha, or a
kit's (its module and key, in the lines table). An install puts them in, switched on; an update
replaces each by its key, puts a new one in and takes out one the kit no longer ships, never
touching the firm's own, and one the firm switched off stays off. A kit's line is never deleted
or rewritten here, since the next update would undo it: switching it off is how the firm
drops it, and in a managed module it stays on (`world/kit-lines.ts`, `modules/kits/lines.ts`; rule
K5). The core serves kit API 2, 3 and 4; a kit before 4 ships no lines.

**The web** (`docs/rules.md` L1): agents and their scripts open any site with no card, and a Never
closes one. "Ask before agents and scripts open a new website" in Permissions, off on a fresh
install, turns on the web check: an agent opens a link it was shown, or a site on its list
(`sites.yaml` in its folder, shared with its scripts and shell) or named by the person, with no
card, and a link it wrote itself to any other site is a card, since what is in an address reaches
that site. A yes puts the site on its list.

**Walls** include the sandbox's paths and network, read-only SQL, the journal refusing change,
secrets never in the world, the builder's walls in `engine/tools/walls.ts`, and what an automation's
file lets it touch. The window shows a refusal beside what was pressed.

## Connectors

A connector is a package written against the SDK, in its own sandboxed process, holding no secret
of the core's. Its manifest names how it signs in and the hosts it reaches, and each tool names
its effect, its card and its words. The SDK gives every connector pacing, retries for reads only,
cursors, a journal line per call, provenance on what it lands, and the human-pace browser. It
never disguises itself; at a check page it waits and tries again, and one that does not clear by
itself waits for the person.

**What is kept of a connection** (Kenil, 12 Dec; rule D22). Connecting an app lets Alpha reach it, and
its agents read it as it is now; nothing is copied. Each table a connector can fill is a ready-made
sync, off until someone asks (`connectors/keeping.ts`): the person tells any agent to keep it, presses
Keep my calendar here over the empty table, or turns on a module that reads it, whose Ready names what
starts. What a person asks for that no connector has ready is a module's own workflow, which says
`copies:` with the connector's name. Settings › Workflows lists all of it under Kept in sync, with the
table each is in and its switch. Set up Alpha, where a person has Alpha read to get to know them, keeps
from the start, as a connection made before 12 December does.

The same browser is an agent's hands on a site that has no connector (`browse`): profiles are one
person's, one per site, signed in by the person in Settings › Connections, as any app is; a piece of work has a tab
of its own; and what an agent puts into a site waits for the person's yes (rules L2, L3). The
person can watch the page an agent works on as a live picture, take it over and hand it back; an
agent that meets what only the person can do asks them onto the page on a card.

What a connection to a person's own things reads passes the **never-use list** first (rules N1, 18
Nov; 30 Nov: personal sources only, a business system's records such as QuickBooks read whole): the
list Alpha ships in `core/config/never.yaml`, kept very short for now (passwords and sign-in codes,
keys and tokens by their form, bank and pay statements, medical results), changed there alone and
never shown in Alpha. The list travels
with every call; the connector's host leaves a matching row or file out before it lands, in the
connector's own process, so on a person's computer it never leaves it, and the core leaves it out
again as it lands. Each connection says how many its last read left out, never which. Each read
counts by table what it met, added, changed, found the same, passed over and left out, in the host
every connector goes through; its journal line says the counts and who allowed the connection, and
they are added to the connection's running totals (`read_totals`, migration 12), which Settings ›
What Alpha read shows per source, with the rows the reads made. A connector
that lands nothing (QuickBooks, read by a module's own scripts) is outside it.

A connection is connected, needs sign-in, not working, paused, or waiting for the customer. Signing
in is as the person, so Alpha reaches only what they can. Each action says whether it can be
taken back, so Revert can cover what left Alpha. A module travels as a pack (Export
module, M10 of the rules); a pack need not be signed to go in, and only one signed with Kenil's
key can make a module managed, whose files are checked at every start.

Gmail, Outlook (mail, calendar and contacts), Google (Calendar and Contacts, through the firm's own Google app), QuickBooks (reads only, through the firm's own Intuit app, kept by the module that reads through it), files and the Mac's own apps ship; LinkedIn is added by hand. Every calendar and address book lands in the one Events and the one Contacts table (`connector-sdk/src/shared-tables.ts`, a table naming its module), as Gmail and Outlook share Mail. Those are Alpha's own **Calendar** and **People** (`core/kits/`, installed at every start, first in the rail under Tasks, Kenil 16 Nov): Calendar opens on a calendar of Events by month, week or day; People's module is named Network; its tabs are People and Organizations; Contacts is People's own source and never a tab (Kenil, 22 Nov). A module of their name that only a connector made is adopted, its rows kept; one the person made is left alone. On a hosted Alpha,
connectors run on the server unless they physically cannot, and those run on the person's own
computer through the Bridge. Each manifest says where it runs (`runs: server`, `computer` or
`either`); a folder runs either, so on a Mac's own Alpha it runs there as before and on a server
only on a computer.

**The Bridge** (step 1 of its design, 16 Nov) is a small program in `bridge/`, a zip per computer
(a Mac with an Apple chip, Windows on x64) with Node inside, signed with Kenil's key; Alpha hands
out only a zip whose signature holds (`pnpm bridge pack`, then `pnpm server bridge`). Settings ›
Connections, Your Mac or PC, makes a one-time pairing link, good for 15 minutes, on any Alpha for now (Kenil,
17 Nov): until every row has an owner, what a computer lends is read by everyone signed in. `alpha-bridge pair <link>` makes the computer's own key there,
its private half in the Keychain or Windows' Credential Manager, and Alpha keeps the public half
against the person. The Bridge connects outward to the Alpha's own address over one websocket
(`/ws/bridge`), proves itself by signing a fresh challenge at every connect, and nothing on the
computer listens. It runs the same connector child the core runs, with the same lines carried over
that connection: the world's asks (keep a file, land rows, the cursor, a journal line) go to the
core, the computer's (a secret, the browser, the Mac helper) are answered there. What it lends is
its own list (`alpha-bridge lend <folder>`), which Alpha learns at every connect and never adds to;
it refuses any call for anything else, whatever Alpha sends (rules B2). A connection on a computer
acts only as its person (rules B1). A computer that is away answers a conversation at once that it
is, and its connection's reads wait, saying "Waiting for" it on the tile, with no card; the first
read once it is back takes everything new. Removed in Alpha, it is turned away at once and what it
lent is paused, kept. On a Mac its connector runs in Anthropic's sandbox; on Windows, where there is
none yet, the signature is the wall.

Step 2 (16 Nov) wraps it in **Alpha Bridge**, a Tauri app in `bridge/app/` (an icon in the Mac's
menu bar or Windows' tray, no terminal): a disk image for the Mac, signed ad hoc as the Mac app is
until the Apple account, and a per-person setup program for Windows, unsigned while testing and
made on GitHub's Windows machine (`pnpm bridge mac`, `pnpm bridge windows`). The app runs the same
Bridge as its child and tells it what to do in lines (`alpha-bridge serve`). An `alpha-bridge:`
link from Connections pairs it (pasting the link is the fallback); Lend a folder, in Alpha or the
menu, opens the computer's own picker, and only a pick lends. Pause, for an hour or until resumed,
refuses every call there and says Paused on the tile; Sign out removes the computer. What it did
is kept on the computer (`did.txt`). It starts at sign-in and updates itself from the Alpha it is
paired with, which hands out an update only under Kenil's signature, and the app takes it only
under its updater key's (a second key in his Keychain).

Each computer is one connection on Settings › Connections (12 Dec), with a switch for each thing
Alpha may reach there and its folders by name, which open its own page (`#/computer/<id>`, 17 Nov):
how it stands, the Bridge it runs, what it lends, Lend a folder, Delete, and its latest reads. On a
Mac's own Alpha that computer is This Mac, where a folder is added by
its path. A computer that connects again is read at once, so "Waiting for" goes with it.

Step 4 (17 Nov) puts the browser on the computer for the sites that refuse a server. On a hosted
Alpha a site listed in `core/config/sites.yaml` (Google, LinkedIn), or one whose sign-in on the
server ended without the person in twice (moved for that person, said once), is signed in to on
the person's own computer: Sign in opens it in a normal Chrome window of its own profile there
(Alpha Bridge's folder, never their everyday Chrome), with nothing driving it, and quitting that
Chrome lends the site. Chrome only (Kenil, 17 Nov). Agents' steps on it then run in that profile,
out of sight: the Bridge starts Chrome with its DevTools on a pipe and carries it over its one
connection, and the core hands it to Playwright through a websocket on its own loopback
(`bridge/cdp.ts`), so the browse tool, connectors' browser calls, Watch and Take over work as on
the server, the gates deciding first. The Browser switch in Alpha Bridge's menu is off until its
person turns it on. A computer that is off, paused, or with Browser off answers a step at once,
in words. Sites shows where each was signed in, and a computer's page lists its sites with Sign
out.

A connection read as its person (LinkedIn) is signed in to the same way (12 Dec): on a hosted Alpha
its Sign in opens on their computer, and its reads go there, theirs alone (B1). LinkedIn's connector
reads the person's connections for People, and for a module's workflow the job searches they made
there and the postings it needs (`connectors-extra/linkedin/src/jobs.ts`): the connector holds a
day's reading small (50 jobs a search, 100 postings), and one check page ends it for the day.

Step 3 (16 Nov) lends a Mac's own Calendar and Contacts the same way: two ticks in Alpha Bridge's
menu, each off until ticked, with Alpha's helper carried inside the app and run there, so macOS asks
that Mac's person (signed ad hoc, a changed helper asks again). They run either: on a Mac's own
Alpha there, on a server only lent from a Mac. On Windows, or anywhere, the server reads them from
the person's account instead: Outlook with two more read permissions, Google with its own app.

## Modules and kits

A module is a folder kept as a git repository: `module.yaml` with its business case, tables, views
and sites, then `NOTES.md`, `pages/`, `scripts/`, `skills/`, `workflows/` and `files/`. A script is
its code (`scripts/<name>/`, with what it reads beside it), which a workflow's step or the run tool runs; a
skill is only ever a how-to the model follows (`skills/<name>/SKILL.md`), for a module or an agent
(the definitions, 27 Nov), and `pnpm kit check` and the keep tool refuse code in one. A module
names the other modules whose tables its scripts read (`uses` in `module.yaml`: a kit's by the
other kit's name, one made here by the other module's, through the shape tool's reads), and reads
nothing else of theirs; Module details shows what it reads and what reads it, and a change that
deletes or renames what another module reads is on a card first, by any door (`docs/rules.md` M9). A module may sit inside
another. A kit is a module with no person's rows, and the kit API is version 7, whose standing
work is workflows; a kit of an older API is not installed and is rewritten, never read in its old
shape (Kenil's call 7, 6 Dec; `docs/kit-api.md`).
Scripts are plain JavaScript in the sandbox, importing nothing of Alpha's and handed one `alpha`
object. They are deterministic, and the model is reached only through named calls.
An agent tries a module's script or automation in a world of its own (`modules/trial.ts`, rules
D14): the module and the modules it reads staged as kits into a fresh world, the made-up rows the
agent gives, sites read under the firm's own site rules, connections only from answers it gives,
nothing sent or asked; it says what the run left and is thrown away, so the firm's rows never hold
a try (Kenil, 1 Dec). It runs in the firm's world only on the person's words asking for it now,
and nothing untried runs there by itself: an automation an agent keeps goes on only once a try of
its code has passed since that code last changed, and waits paused until then (rules D15).

**A build on New module** (the Module builder redesign, step 3, 1 Dec): the person's words become a
task, "Build a module: …", that the Module builder works in its own thread, shown on the New
module page. Its instructions are short (five stages: understand, brief, build, prove, Ready); its
craft is in ten skills beside them (`core/agents/module-builder/skills/`), and it holds the map of
what a module can have, made from kit-sdk's words, reading a part's guide topic before it writes
that part. Two cards hold a build, through the `build` tool (`modules/builds.ts`): the brief,
before anything is built, always with the job in the person's words, how we'll know it works and
the steps it will build, the rest only where the module has something to say; and Ready, before
anything runs, with what was not done first, every check of the brief with its result, and Turn
it on. Nothing of the module is made before Build it (rules D16), which makes the brief's steps the
build's own, ticked as each check passes; Ready lists every check (D17); an automation kept in the
build waits paused until Turn it on (D18). A build Set up Alpha started was agreed there: its brief
is kept without a card. Under way on New module says where each build stands.
Step 3b (2 Dec): a build is met on New module only, never among the person's tasks, and an ask of
the Module builder from anywhere opens one there; the page is a flow, its stages across the top
and one thing at a time (what it looked at, the one question waiting, the brief's parts each
changed in the person's words, the steps, Ready), the builder's prose one click away; one question
waits at a time and the brief comes after one is answered (D16); Delete stops a build midway, what
it made going too only on the person's word (D19).
Step 4 (2 Dec): a module's tests are its checks, run again by the core after any change to its
files or tables, by any door (D21): the turn that made the change hears what broke before it ends
(Claude Code's Stop hook asks the gate, which also holds a turn that left a module file unkept,
D20), and a change outside a chat puts a card on Home only when a check that passed now fails.
Module details shows each check, how it last came out, and Run now.
With workflows (10 Dec, the workflows design's last step): the builder hears the work as stages,
draws them on the brief as the module's workflows, each a start and its steps in order, for the
person to correct before anything exists (D16, `modules/brief.ts`); a list written out as copies
is refused where files are kept (W15, kit-sdk's `copies.ts`); each workflow of several steps is
tried from start to end before Ready (D17), where an agent a step would wake is said and never
woken; and Ready draws each with its steps. A module from before workflows is made into them by a
change build ("Runs again once … is rebuilt" opens it), its old automations kept in sight until
a workflow of their name takes their place or their files are taken out.
In a draft (10 Dec, the core plan's Part B, step 1): a new module is written whole, as a kit, in a
folder of its build's own under the firm's data (`<tenant>/drafts/<task>`, `modules/build-draft.ts`),
begun at Build it. The builder writes its files there with its file tools, module.yaml too, as a
developer writes a kit; the file wall lets that build write its own draft and no module's folder,
and the doors on the firm's world (shape, keep, module set, the row tools) stay shut to it (D16).
The build tool's check gives every problem at once: the kit check, a name taken in this Alpha, then
the draft's tests, made the way a try makes it (`modules/draft-check.ts`). A try runs from the draft
as it runs from a module (`trial.ts`), noted by its build. Ready needs a draft the check does not
fault and each workflow tried from start to end (D17). Turn it on installs the draft the way a kit
is installed, then drops what marks a kit, so it is a module made here; it switches on what was
tried and runs it once (D18, `modules/turn-on.ts`). What needs the module to be there waits for
that press: the person's own rows from a file, each Never or Ask first line on its Save card, a
look at a page on a real row.
A change in a draft (11 Dec, step 2, `modules/draft-change.ts`): at Build it the module is copied
into the build's draft as a kit, its module.yaml as the core writes it now and its files, never
its rows, with the hashes of what was copied kept beside it. The builder changes the copy; the
doors stay shut to the build, so the module runs as it is. Ready says what changes, worked out
from the copy, and a workflow the change left alone needs no new try (D17). Turn it on brings the
copy in: a file only where the module's own is as it was copied, tables and lists only where the
copy changed them (through the same shaping a kit's update uses), a shipped row only where none
has its key, and nothing deleted; a workflow it added is switched on, and only what it added or
changed runs once (D18). A managed module takes no change; a kit someone else keeps takes it on
the person's one yes and its keeper is told (M4). A small change outside a build still goes
through the doors.
Ready by code (11 Dec, step 3, `modules/build-ready.ts`): the builder names, for each check of the
brief, the test in its draft that proves it or why no test can; putting Ready runs the draft's
check, and code writes each result from the tests as they ran, a failing one first, which does
not stop Turn it on. Code adds what is in the module and what arrives with it, the newest picture
of each page the builder looked at (`modules/draft-look.ts`: the page drawn in a world of its own
on the rows the draft ships and the made-up rows given), and what was assumed where the person
skipped the questions. Skip the questions, a link under a build's question card, has the brief
kept without a card and the build go on its best guess. The walls on how the builder comes to
its brief (look something up, ask, one question at a time) are its instructions now, and the
walls of a build with no draft (a workflow held paused, the undrawn workflow) are gone: every
build has a draft.
A fix once it is on (11 Dec, `modules/build-mend.ts`, Kenil's B after his npm build): a build
that is on changes its module only as a change does. What its look at the real rows finds wrong,
or what the person asks for next in its thread, is a fix: the build tool's mend copies the module
into the build's draft again, Ready says what changes ("A fix to … is ready"), and their Turn it on
brings it in. Their own rows still come in through the row tools; the other doors and the
module's folder are shut to that build (D18).
Step 5 (2 Dec): Change this module, in a module's menu, opens a build for that module on New
module (the build sits on it, and goes by its name): the builder reads it whole, asks only what
the change needs, puts a short brief of the change, and its checks pass again before Ready. The
Chief of staff keeps small things (a table, a field, a list, a line of a rule) and hands a whole
module, or a change to what one does by itself, to the builder, which opens a build there.

Every module is open, the firm's to change, or managed, changed only by a newer signed pack. On an
update, what the person changed is kept and nothing of theirs is deleted: a list the kit made and no
longer names goes only while nobody has changed it, taking no rows, and leaves everyone's order. `pnpm kit check` and `pnpm kit test`
try a kit before it installs, and tests record the model's answers rather than call it.

Pages are HTML files drawn in a sandboxed frame with no network. They read the module's rows
through the window, use the kit's blocks for their look, and print to PDF. A module's page can belong to
one table's records: it is drawn on each record's page, for that record (Kenil, 22 Nov).

A **plugin** (`plugins/<name>`, first-party code in this repository) loads only where the Alpha's
`alpha.yaml` names it, `plugins: [interviews]`, set per Alpha shipped and never in the window
(rules P1). It is given a host (`plugin-sdk`) that is all it may do: read rows, call a connector's
tool, ask the model once, keep rows in its own kit's module, answer routes under
`/api/plugins/<name>/` as whoever asks, add to the start of a conversation, give tools to an agent
its kit carries (that agent's alone), start a conversation with that agent for a person, and put
lines for How to work to the person on a card, written as theirs only on their Keep (rules P2).
Its screens (`plugins/<name>/window/`) show only while the core says it is on (`/api/me`). Switched
off after use, what it made stays, and its agents and automations are hidden and stop until it is on
again (`kits.plugin`, migration 5). On a server, `pnpm server plugins <address> interviews` (the
server's `alpha plugins`) writes the line and restarts that Alpha.

**Interviews** (`plugins/interviews`, the onboarding plan of 18 Nov) is the one plugin so far. Its
kit is Your work, a managed module holding each person's report (Workflows, their Steps and
Proposals) and the About you lines put to them, and it carries the Interviewer, an agent titled
"Learns how you work and what would help".

**Set up Alpha** (23 Nov) is the first run as one continuous
page over the window: a slim progress bar and Later at the top, each step opening under the one
before once that is done or skipped. The core owns which steps a person has and how each stands
(the `story` table, `core/src/api/story.ts`): the owner's Hello, About you (the organization's name
guessed from their mail domain, its website asked as a yes or no, business or personal), Connect
my thinking (Claude, only while no model is set), Your computer (Alpha Bridge, before the accounts
so the apps it finds are offered next), Your accounts and Invite team; a member's Hello, What's
here, Your computer and Your accounts; then Done. A plugin adds steps through the host's `chapter`
call: Interviews adds What I learned, A few questions and Off your plate after Invite team.
Connecting a source is the permission to read it; what is connected is read in the background and
What I learned fills in place. Every step can be skipped; a step on which nothing happened is
marked skipped, never done, and the page always ends on something to do.
Every mail, calendar and contacts account is one line, in Your accounts and in Settings ›
Connections alike, added from one Add (Google, Microsoft or other mail), as many as the person
wishes: a Google account's mail (an app password) and its calendar and contacts (the firm's sign-in
app) on one line. Disconnect pauses a line and forgets its kept sign-in; Delete removes the account,
as removing a connection does. Apps left out of what Alpha Bridge found wait under Excluded.

## The window

The rail has Home, Agents, Tasks and the modules, with Settings at its foot. The
assistant starts closed and opens beside any screen from Alpha's face at the right of the bar. Home is what needs the person, today's
tasks and what was recently completed, with what comes next today in its bar and the day beside it. The chat looks and feels like Claude Code, in a blue accent.
Agents switches each agent between its chat and its Setup, the agent's own page, and marks the
agents waiting on the person or failed since they last looked. A person's text size and pinned
modules are theirs, kept by Alpha like the look. Settings groups its parts under General,
Intelligence, Rules and Data, one part at a time. Rules read as sentences, and a file belongs to the
modules whose rows it sits on. A table holding places can be a map, its tiles from OpenFreeMap,
which learns the area in view and nothing of the rows. Tables are one
grid with saved lists, shown as pills that say what each holds, and a row, task or automation opens
beside the page. Screens explain themselves through ⓘ, never sentences, in plain words. Rules for
all of it are in `docs/ui-rules.md`, held by `window/src/look.test.ts` where code can hold them. The
Mac app is WebKit, so what is seen there is the proof, not a Chromium pane. In the Mac app a message
box has a mic: Apple's own recognition turns speech into words on the Mac (`desktop/mac/listen.swift`,
SpeechAnalyzer on macOS 26), no audio kept or sent and no second model provider; the words land in
the box, never sent by speaking. A browser tab and a server Alpha have no mic yet: a speech service
through the server is the route when they do.

## People and hosting

On a Mac, the per-install token signs the window in. With `sign_in: true` in `alpha.yaml`, each
person signs in with a name and password or Microsoft for 30 days, and every request acts as that
person. Their conversations and cards are theirs. Two roles exist: only the owner sets the model
and the data, says who may sign in, and installs a pack.

Clients are hosted, and nothing must be installed on a client's computer: the Bridge is optional,
per person. A server is a Linux virtual
machine, not a container, because Anthropic's sandbox in a container needs a much weaker mode. A
firm gets its own machine; one machine may also hold a few Alphas side by side (the owner's own
for testing beside a firm's, Kenil, 16 Nov), each its own system user, data, sealed secrets,
service, port, release and address, sharing nothing but the machine, Node and the releases' code
(`as <name>` on `pnpm server`, `alpha <name> …` on the machine).
For people who are not one firm and share nothing (a pilot's friends, Kenil, 14 Dec), one hosted Alpha holds
a space for each: such an Alpha of their own, behind one front door (`core/src/door/`, a small program of
its own user) that alone is reached from outside, with one address and one sign-in page. It finds whose
a request is and carries it there; the space proves who it is. Whoever runs it adds people, and opens
their spaces to help them (rules A10), from their own Settings (`release/server/spaces.mjs` makes the space on the machine), a template of modules in each, and
one release updates them all (`pnpm server spaces`). `pnpm server` sets one up from the Mac and sends it a signed release when pressed, and a
release that does not start goes back by itself. Secrets are one encrypted file whose key is sealed
to the machine. Tailscale gives it an https address, private to devices signed in to the owner's
Tailscale, or open to the internet through Funnel on the owner's word (`pnpm server address <ssh> public`),
each person still signing in; or an Alpha has its own domain, with a certificate Caddy keeps
renewed, once the domain points at the machine's fixed IP (`pnpm server address <ssh> domain <name>`). A site's sign-in is a live picture of the server's browser in the window, so
Alpha never holds the password, and Claude comes as a subscription token from `claude setup-token`.
Before the first client: the firm's own API key, off-site backups and a heartbeat. The Mac's installer is a self-installing disk image and the `alpha` command.

On a Windows PC (the Windows design, 26 Nov), Alpha is the servers' own Linux Alpha inside the Linux
Windows runs for it (WSL2, a distribution called Alpha, from one image made and smoke-tested on
GitHub's Windows machine), and the Windows Alpha app (`desktop/src/pc/`) is its window, its icon by
the clock, its notifications and its engine's starter, which hands in the secrets' key Windows seals
to the person and keeps the Linux running. One setup program for the person alone, unsigned while
testing, installs it, turning WSL on once with Windows' own prompt and a restart; a newer setup
carries the data over, and Kenil's small signed file (`pnpm server pc`, Update from a file… in the
menu) updates it by the servers' own update. Claude signs in through the window, its code pasted
back. The app carries Alpha Bridge's code too, paired with the PC's own Alpha by itself (plain http
only for this PC's own address), so the PC's folders and Chrome are lent from the Windows side, from
Set up Alpha, Settings › Connections or the menu by the clock, with no second app. A new PC's Alpha starts
with the Interviewer on (Kenil, 27 Nov), so Set up Alpha offers what the Bridge reads there. Uninstalling saves the
data in Documents and takes the Linux and the pairing with it.

## Proving it

- **`pnpm check`:** types, lint, tests, the time-zone tests, the walls and `pnpm rules`. Tests never
  call the model or touch a real tenant.
- **`docs/rules.md`:** each rule says how it is held, and its test tries it through every door in
  `core/src/rules/doors.ts`. A route or tool that writes must be listed there.
- **Journeys:** YAML steps and checks on the world, each on a fresh tenant with the real model,
  never reading the model's prose where the world can answer. `pnpm journeys` runs them all, and
  a client's run from its own repository. A failure becomes a journey before it becomes a change.
- **A look:** the real app, on an empty home, with exact test steps, before anything is pushed.

## Working rules

`CLAUDE.md` has these in full. Every change is proposed in writing first, built in this shape,
looked at in the app, and committed after review. Prompts, models and judgements live in
`core/config/`, never as constants in code. Nothing is built for a client who has not asked.

**Deliberately absent:** a second provider or Alpha's own loop; cards to make an agent; built-in
characters beyond the Chief of staff and the Module builder (Kenil, 10 Nov); numeric limits on an agent's looking.
