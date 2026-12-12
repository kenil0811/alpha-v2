# Alpha's rules for modules and data

These are the rules the core keeps on who may change a module, who owns the data, what the
journal proves and what must fail loudly. Each rule is one line, as agreed with Kenil. Read this
before any change to the core's world, its routes or tools, an automation's scripts, a connector's
tables or a plugin. A rule lands here, with its date, once Kenil has said yes to it. Where this
list and `docs/design.md` disagree, the design wins and this list is corrected the same day.

**Held by** says how the rule is held:

- **test**: its test in `core/src/rules/` tries it through every door and passes.
- **skip (what it waits on)**: the test is written, and what does not hold yet waits on what is
  named. A waiting door that starts to hold fails until its mark is taken off, in the test and here.
- **with Dell's contract**: written when the work for Dell's contract starts.
- **—**: code cannot check it, so review holds it.

`pnpm rules` checks this list against the tests. Dates are 2026.

## Terms

- **Open module**: the firm's to change, within its build setting.
- **Managed module**: changed only by a newer pack signed by Kenil's key. A plugin's module is
  managed by Alpha, and a connector's module for its source fields.
- **Alpha's own table**: Alpha's row is the firm's working record.
- **Mirror**: a table of a system that keeps the record. Its connector names that system.
- **Source field**: a field on a mirror that the connector fills. **Own field**: any other
  field on it.
- **The person's value**: a value a person typed, or that the model wrote on their own words.
- **Correction**: the person's value on a mirror's source field. It is kept in Alpha and never
  sent back.
- **Door**: any way in that can change a row or a module. All of them are listed in
  `core/src/rules/doors.ts`.

## Who may change a module

| # | Rule | Date | Held by |
|---|---|---|---|
| M1 | Every module is open or managed. Only a pack signed by Kenil's key makes one managed (`managed: true` in its module.yaml); a pack need not be signed to go in, and one that is not goes in open, whatever it says. A plugin's module is managed by Alpha itself, and a connector's module for its source fields (the firm's own fields beside them stay the firm's, D7) | 4 Nov, 5 Nov, 8 Dec | test |
| M2 | In a managed module nobody changes its tables, fields, choices, relations, automations, skills, scripts, pages or business case: not a person, the model, an automation or a plugin. Every door refuses in words that say who manages it; the window greys the control with that reason. A connector that comes with a plugin makes its own mirror tables in the plugin's module, as the plugin's kit does. What a person adds to People and Organizations (their +) is theirs: two tables in Alpha's own People module, People details and Organization details, marked by lasting keys, which only the person makes and adds fields to; nothing else in a managed module, never Alpha's tool or a kit, and a connection's field there stays its connector's | 4 Nov, 20 Nov, 22 Nov | skip (Dell's contract) |
| M3 | Only a newer signed pack changes a managed module. Its files are checked against the signature at every start; a changed file does not load and says what changed | 4 Nov | test |
| M4 | In an open module everything is the firm's to change. A kit's update follows the ownership rule, and a maintained kit's shape change, or a change to a file it shipped, goes on its card from every door, not only the model's tool; a file the firm adds to its module (a source's own reader) is the firm's. A fix the person asked for needs no second yes: a data file the kit shipped (a reader, a list a script reads), changed in the turn the person asked in, is kept without the card and counted as a change the maintainer has not seen; the same holds for a list of choices the person asks to change (a new stage, a renamed one, a new order); a script, an automation, a skill's words, the notes, a page and every other change of shape (a table, a field) still go on the card. A change a build made on a copy of the module (D16) goes in on the person's Turn it on, their one yes for all of it, counted once as a change the maintainer has not seen | 4 Nov, 5 Nov, 15 Nov, 11 Dec | test |
| M5 | Kit code finds tables and fields by their lasting key, never by a name a person can change, so a rename never breaks an automation or a reader | 4 Nov | test |
| M6 | Who may build is one firm setting: everyone, admins or nobody. Building is a new module, table, field, automation or page, and installing a kit (exporting a module is everyone's, M10) | 4 Nov, 8 Dec | with Dell's contract |
| M7 | The developer switch (`developer: true` in alpha.yaml, out of the window since 7 Nov), installing packs, restoring, bringing in or removing data are for admins only (the owner, until there are users); the model's route is everyone's to set | 4 Nov, 7 Nov, 19 Nov | with Dell's contract |
| M8 | A managed kit's update may rename, retype and remove, by a scripted migration signed with it; an open kit's update only adds | 4 Nov | with Dell's contract |
| M9 | A module names the other modules whose tables its scripts read (`uses`), and reads nothing else of theirs; a change that deletes or renames a table, or a field of one, that another module reads is on a card from every door, naming that module, and nothing changes until the person says Do it now anyway | 28 Nov | test |
| M10 | Anyone signed in exports a module as a file, from its Module details. Its rows never go; its setup rows and its own lines only when the person ticks Include my setup; an agent its workflows wake goes with its instructions and skills, never its memory or chats; a module made here that it reads goes too, first, one file each. A file holding what looks like a key or a token (the never-use list's shapes) does not leave, and says which file. Each export is a line in Logs, and takes the next version only when it differs from the last. A file brought in is the owner's to install (M7): one that is not signed asks first, saying what it is in its own description; a signed one, or one already there, goes straight in | 8 Dec | test |

## Who owns the data: Alpha's own

| # | Rule | Date | Held by |
|---|---|---|---|
| D1 | Every table is Alpha's own or a mirror. A mirror names the system that keeps its record; a field its connector does not fill is Alpha's own | 4 Nov | test |
| D2 | The person's value beats every machine. No reader, connector, script, automation, revert of a machine's run, or the model on its own writes over it or clears it; the model changes it only in a turn on the person's own words, or stated on their yes to a card for that row's change (an Ask first, K3) | 4 Nov, 28 Nov | test |
| D3 | A machine's newer value for a field the person set is kept beside theirs, with its source and time. The cell is marked ("the page now says …") and Reset puts the source's value back | 4 Nov | test |
| D4 | A row the person removed stays removed: its item key is remembered, so a reader that meets it again leaves it out. Bring back returns it | 4 Nov | test |
| D5 | A number, an amount or a date the model calls "stated" must be in the person's message or a card's answer; otherwise it lands as assumed | 4 Nov | test |

## Who owns the data: mirrors

| # | Rule | Date | Held by |
|---|---|---|---|
| D6 | A mirror's source field takes a correction kept in Alpha, never sent back. The corrected value is what Alpha shows and uses, marked "Corrected in Alpha; Gmail says …"; each read keeps the source's value beside it, and Reset puts it back. A field the connector declares writable is the exception (D10). In a managed module the kit decides whether corrections are allowed. An action that leaves the world on a corrected value uses the correction, and its card says so | 4 Nov | skip (Dell's contract) |
| D7 | Alpha's own fields may sit beside the source's on a mirror's row (tags, notes, a link to a deal) and follow the rules for Alpha's own data | 4 Nov | test |
| D8 | A mirror's rows come and go only with the source: no remove, trash, Bring back or Revert of them in Alpha. A record deleted at the source is marked gone and kept, out of the default lists, so the notes, tasks and links on it stay findable | 4 Nov | test |
| D9 | Each mirror's connector declares what may change at the source (add, change which fields, remove), each through one named action. What it does not declare is never sent; mail, calendar, contacts and LinkedIn declare nothing | 4 Nov | test |
| D10 | A change to a declared field is a request, not a write. It goes through the declared action as a step that leaves the world (`outward`, never `write`), on a card unless an approved rule allows it. It carries the value it was based on, and is refused when the record changed since | 4 Nov | skip (Dell's contract) |
| D11 | The row shows the request as waiting until a read shows the system took it; only then is it the row's value. Not confirmed in time, it becomes a card. Each step is a journal line | 4 Nov | with Dell's contract |
| D12 | A mirror's row says when it was last read; an action that leaves the world on a mirror's value reads that row fresh first | 4 Nov | skip (Dell's contract) |
| D13 | A guess the person turned down (✕ on a grey value, which empties it) is never written back: an estimate or an assumption of the same value in the same field of the same row is refused, by every door that guesses; a different value, or the person's own, is not. What was turned down goes with its row to the trash and comes back with it | 22 Nov | test |
| D14 | An agent's try of a module's script or automation runs in a world of its own: the module's tables and files, the made-up rows the agent gives (never copies of the firm's; a build's draft is tried with the rows it ships too, but in a table the try gives rows for), sites read under the firm's own site rules, connections only from answers it gives, nothing sent and nothing asked of the person; nothing of it reaches the firm's rows, so nothing is left to tidy. An automation's try is handed only what its own runs are (its file's input, a filed document, a row for its button), so it proves the run that will happen. An agent runs one in the firm's world only on the person's own words asking for it now, quoted | 1 Dec | test |
| D15 | Nothing untried runs on the firm's rows: an automation an agent keeps goes on only once a try of its code (its script's folder, as it is now) has passed since that code last changed; until then it waits, paused, keep says so, and the try that passes switches it on. A change to its script pauses it again until it is tried; a person's own keep is theirs. A build keeps nothing in the firm's world: its workflows are in its draft until Turn it on, which switches on what a try ran from start to end (D17, D18) | 1 Dec, 11 Dec | test |
| D16 | In a build on New module, nothing of the module is made before the person answers its brief Build it: a table, a field, a business case, a row, a kept file or a part of module.yaml is refused until then, with words that say to look, ask about the work and put the brief on its card. The brief always holds the job in the person's words, how we'll know it works and the steps it will build, which become the build's steps on Build it; it draws what the module will do by itself, each workflow with when it starts and its steps in order, or says nothing does: one without is refused, and so is a brief put beside a question still waiting. How the builder comes to its brief (looking things up, asking about the work one question at a time, saying what it knows and where from) is its instructions, no wall (9 Dec). A person may skip its questions, by the link on a question's card or in their own words: the brief is then kept without a card, the build goes on its builder's best guess, and Ready says what was assumed. A build Set up Alpha started was agreed there: its brief is kept without a card. From Build it a build works in its draft, a kit's folder of the build's own that only that build writes: a new module is written whole there, and a change to a module that is there is made on a copy of it (its tables as they are, its files, never its rows). Nothing of either is in the firm's world until the person's Turn it on, so a table, a field, a row, a kept file or a part of module.yaml is still refused to the build, with words that say where the draft is and how to work in it, and so is a file written in a module's folder. A managed module takes no change from a build: its brief is refused (M2) | 1 Dec, 10 Dec, 11 Dec | test |
| D17 | A build's Ready card lists every check of the brief the person answered, each with its result as code read it from the tests that ran: the builder names the test that proves a check, or says why no test can, and never the result itself. One that leaves a check out is refused, and so is one naming a test the draft does not keep, a Ready before the brief, and one with a failing test that does not say what could not be fixed and why; a failing test is then said first on the card and does not stop Turn it on (9 Dec). Code adds what is in the module and what arrives with it, read from the draft, what the builder assumed where the person skipped its questions, the newest picture of each page it looked at in the draft, and what Turn it on switches on. Ready is refused while a workflow in the draft has no passing try from its first step to its last as its code is now, so Turn it on always switches on what it built; and it shows each workflow with its steps. A draft the check faults gets no Ready: what the kit check finds, a module or a table of a name taken here, a rules.yaml (a Never or Ask first line is the person's to Save), or what putting it in a world of its own refuses. A change's Ready says what Turn it on will change, worked out by code from its copy (workflows new, changed or gone, tables, fields and lists gained, pages, rows it ships) and what stays as the module has it because it changed since the build began; a copy that changes nothing gets no Ready, and a workflow the change left alone needs no new try | 1 Dec, 6 Dec, 10 Dec, 11 Dec | test |
| D18 | Nothing a build made runs until the person presses Turn it on, on its Ready card. A new module's Turn it on puts its draft in the way a kit is installed, as a module made here that is no kit's, switches on each workflow a try ran from start to end, and the draft goes; one that cannot go in (a name taken meanwhile) stays a draft, the build is not on, and the person is told why. A change's Turn it on brings its copy into the module: a file goes in only where the module's own is as it was when the copy was made (one changed meanwhile stays, and the builder is told which), tables and lists only where the copy changed them, a row it ships only where none has its key; nothing is deleted, so a field or a table the copy dropped stays with its rows; a workflow the change added is switched on once tried, and one that was there keeps its state. Either way each that runs by itself then runs once at once, on the real rows (the person's Turn it on is their word for that run): what starts by the clock or a change first, then what starts on a row's state, so the rows the first left there are taken up at once; after a change, only the workflows it added or changed. Once it is on, the build changes its module only on a copy: what is wrong, or what the person asks for next in its thread, is a fix (the build tool's mend), the module copied into the build's draft again as a change's is, and Ready ("A fix to … is ready") says what it changes until their Turn it on brings it in. Their own rows still come in through the row tools; shape, keep, module set and a file written in the module's folder are refused to it (Kenil, 11 Dec) | 1 Dec, 10 Dec, 11 Dec | test |
| D19 | A build is the person's on New module, never among their tasks, and a whole-module ask anywhere (the Chief of staff's chat) opens one there. They may delete it midway: the builder stops, what waits on them is withdrawn, the build and its steps go, and what it made goes too only when they say so (the owner's word, as deleting a module is); the journal says what went | 2 Dec | test |
| D20 | A turn never ends with a module's file written and not kept: a file in a module's places (its scripts, pages, automations, components, skills, files, tests and NOTES.md) that the turn wrote by the shell or the file tools and did not keep keeps the turn going, told which and to keep or remove each (a few times at most, so it never loops). A build writes its draft, which is no module's folder, so there is nothing for this to hold there (D16) | 2 Dec, 11 Dec | test |
| D21 | A module's checks (its tests) run again in the core after any change to its files or tables, by any door, never by the model: a turn that changed a module hears, before it ends, a check its change broke, and tells the person first; a change made outside a chat (a kit's update, the person's own edit) puts a card on Home only when a check that passed now fails. A failing check never refuses the change. Module details shows each check, how it last came out and when, and Run now | 2 Dec | test |
| D22 | Connecting an app lets Alpha reach it and copies nothing. Each kind of its data that can be kept in Alpha (a connector's table: mail's sender, subject and date, calendar, contacts, LinkedIn connections) is off until its person asks: in their own words to an agent in their conversation (the sync tool, quoting them; refused to an agent on its own idea, an automation and a teammate's ask), by its switch, by the Turn it on of a module that reads it, which Ready names, or in Set up Alpha. Only what is kept is read and landed. Stopping one keeps its rows. One that can only be copied (a folder, the sites a person visits) is kept from its connecting, as switching it on is the asking; a connection made before this keeps what it kept. Each that is copied on a schedule is listed in Settings › Workflows, Kept in sync, with how often, its switch and the table its rows are in | 12 Dec | test |

## Who may change an agent

| # | Rule | Date | Held by |
|---|---|---|---|
| G1 | An agent that shipped, Alpha's own or a kit's, changes only with its source. No one changes a shipped agent's instructions, title, description, skills or automations in place: not the model, another agent, itself or a person; each refuses in words that name the source. What the firm wants of a kit's agent is that agent's own How to work, kept by the Chief of staff on the person's word (a proposal from the window, or asked in the chat), under its instructions on its page | 11 Nov, 25 Nov, 28 Nov | test |
| G2 | An update never touches an agent's memories, conversations, the files it kept itself, its own How to work or the model the person picked, and a shipped agent the firm deleted stays deleted. Instructions the firm changed before 28 Nov go back to the kit on its first update (a kit before api 4 is no longer installed, 6 Dec), the firm's kept beside them on the agent's page until the person removes them, and the Chief of staff is given the task of keeping the firm's changes as that agent's How to work, asking first | 11 Nov, 25 Nov, 28 Nov, 6 Dec | test |

## Workflows

A module's standing work is a workflow: its steps, one or many, run in order (the workflows design,
step 2, 6 Dec).

| # | Rule | Date | Held by |
|---|---|---|---|
| W1 | A step names what does it: `runs` a script, `wakes` an agent (its script, when it has one, only looks, R7), or `makes` a tab and nothing beside it. A workflow names none of its own, and its step names are not repeated. Refused at keep and by `pnpm kit check` | 6 Dec | test |
| W2 | What a step and a start name is there: `reads` a setup table of its module, `lines` a table written as text with those headings, `on` a table of its module (or one it uses), each `sets` and each `becomes` a choice field and one of its choices. Refused at keep and by `pnpm kit check`, saying what is missing | 6 Dec | test |
| W3 | Steps run in order, and a step that fails stops its run: no later step of that run starts | 6 Dec | test |
| W4 | A row of a step's list that fails does not stop the step; the step fails only when none was read, and each row's result is kept. A row switched off is passed by | 6 Dec | test |
| W5 | What a step added and changed is read from the journal's lines of its own run, never from its words or its summary, and handed to the steps after it | 6 Dec | test |
| W6 | Run again from a step runs that step and those after it, handed what the earlier steps did in the run that stopped; the card a stopped workflow opens names the step, and the workflow waits on it, after a restart too, its view saying so in place of a next run, until the card is answered (on the card or from the step's panel) or a run of it goes to the end, which withdraws the card | 6 Dec, 8 Dec | test |
| W7 | A start on a state takes every row that became it, whoever set it, each row once (a row that leaves the state and comes back is taken again), and a row that became it while the workflow was paused is picked up when it is on | 6 Dec | test |
| W8 | Each heading a step decides by is one of its outcomes (or the heading its only_for names), so every line the person writes sits under an outcome with its sentence on what it does. Refused at keep and by `pnpm kit check` | 6 Dec | test |
| W9 | A step's does are said again whenever its script changes: a workflow kept with a step's does unchanged, though its script was kept after it, is refused, and a build's Ready waits while any step's does are older than its script | 6 Dec | test |
| W10 | The rows a step says each of its lines caught are kept only for the lines of the table it decides by, and only rows its run was handed, worked through or wrote: a line's count never names a row the step did not touch. Every count a workflow's view gives (rows read, failed and not reached, rows added and changed, fields written, an outcome's rows, a line's catch) comes from its step's run's records, and opens those same rows; what a step changes (the tables it adds to and the fields it writes) is what its newest run that wrote anything wrote | 6 Dec, 8 Dec | test |
| W11 | Paused stops a workflow running by itself, never a person's own press: a paused workflow's row buttons stay on its table's rows, and Run now, a row's button and a page's button run it once and leave it paused; only its start, on the clock or on a state, waits until it is on | 6 Dec | test |
| W12 | A workflow's description says what it does, never when: words of a time, a day, a period or a change it runs on ("every morning", "at 07:00", "whenever Bids change") are refused at keep and by `pnpm kit check`, naming them, since its start says when beside it. A file kept before is still read | 8 Dec | test |
| W13 | A module's workflow kept in the shape modules had before workflows does not run, by its start or a press, until its module is rebuilt; its view gives it no next run and says it waits for its module to be rebuilt, never a next run that will not come | 8 Dec | test |
| W14 | A kit's setup row may start switched off on its row, so a workflow that reads its table row by row passes it by until the person switches it on; only a new row starts off, and an update never changes a row's switch. A row shipped off on a table no workflow reads row by row is refused by `pnpm kit check` | 9 Dec | test |
| W15 | A list written out as steps is refused, at keep and by `pnpm kit check`: steps that start the same way and run the same code on different things (one script handed different fixed inputs, or a reader of a site or a connection copied with only its words changed) are rows of a setup table that one step reads, and the refusal says so. Steps that start differently (a weekly and a monthly summary, two buttons) are two things done with one script, and stand | 10 Dec | test |

## Boundaries the firm keeps

A boundary is a line the person saves on its card: Never (refused before it runs), Ask first (a
card first) or May (no card where a gate would ask), for everyone or only where it names a place: a
module, an agent, one person's asks, one automation. It covers what Alpha does (reads, changes,
removes, sends, reaches a site, signs in, exports a file), through what, to whom,
which sites, tables and fields, and whether on its own; it never names a row's values. Switched off,
it is kept, and switched on again it holds. The doors are Alpha's: its tools, a connector's call, a
web address or a browse step, an automation's script and an automation's draft; the person's own edits in
the window are theirs.

| # | Rule | Date | Held by |
|---|---|---|---|
| K1 | Every switched-on line that covers a call holds, wherever it is set, and the most careful wins: Never beats Ask first beats May, so a May anywhere never loosens a Never or an Ask first anywhere | 28 Nov | test |
| K2 | "On its own" holds for what an automation's run does: its script, the task it woke and any task that one handed on. It never holds for the person's own asks: their chat, or their own words in that task's thread | 28 Nov | test |
| K3 | Ask first puts a card in the boundary's words before the call, even where no gate would ask, and the person's yes lets that one call through; it never holds up a plain read. An automation's script that meets it waits on the card, and its run goes again on the yes | 28 Nov | test |
| K4 | A call's module, for the boundaries, is its row's or table's (for a send, the rows holding its recipients' addresses), then its automation's, then its draft's, then the modules the turn read or wrote in, and only then the page it was asked from, so a module's Never holds on what is about its rows wherever it is asked | 28 Nov | test |
| K5 | A kit's own lines (kit API 4: Never and Ask first boundaries and How to work, for its module or one of its agents) come in by their keys: an install puts them in, switched on and holding; an update replaces each by its key, puts a new one in and takes out one it no longer ships, never touching the firm's own lines, and one the firm switched off stays off. A kit's line is never deleted or rewritten here (an update would undo it), only switched, and in a module its maintainer manages it stays on | 28 Nov | test |

## What leaves

| # | Rule | Date | Held by |
|---|---|---|---|
| L1 | Agents and their scripts open any website with no card, through every way out (WebFetch, look, the shell, a script), and a Never boundary closes a site. Where the owner turns on asking before new sites, an address opens with no card only when it was shown in the conversation (the person's message, or a page, a search or a connector's read, never something the agent wrote itself) or its site is on the agent's list or named by the person; any other goes to the leaves-your-world gate, and a yes puts the site on the agent's list for good | 11 Nov | test |
| L2 | A browse step that puts something into a site asks first: typing, choosing, a key that types, Enter where text goes or in a form, and a button that sends to other people or is seen by them, or accepts for the person (Share, Publish, Post, Follow, Like, Connect, Accept, Remove connection; a site's cookies aside). It asks once for the agent, the site and the piece of work (the task, or the person's one request), and the yes holds for that work within its hours; three such yeses in a row offer Always, which is one agent's on one site and the person's own. A step whose button or dialog cannot be taken back (pay, buy, order, transfer, send, sign, delete for good) asks every time, under a yes and under Always. Reading, moving around and every other click ask nothing; a Never boundary on the site refuses with no card, and an Ask first on it holds over an Always. Code decides which a step is before it runs, from the action and the element; the words are `core/config/words.yaml` | 13 Nov, 12 Dec | test |
| L3 | A browse step opens only the profiles of the person its work is for, or the firm's: one person's sign-in to a site is never another's. Only that person may watch the page their work is on or take it over; while they have it, no step of the agent's reaches it, and the record keeps that they had it and for how long, never what they did | 13 Nov | test |
| L4 | A workflow's script writes or sends through a connection (connections.act) only where its file names that effect and its kit names the connector. On its own, each act asks first on a card in the connector's words, the step waits and its run goes again on the yes, which lets that one act through; a May, or Always (offered after three unchanged yeses for that workflow and that tool), lets it go with no card; a Never refuses it. Each act is a line in Logs with how it is undone, and a try or a kit's test acts on nothing | 10 Dec | test |

## A person's computer

| # | Rule | Date | Held by |
|---|---|---|---|
| B1 | A computer acts only as its person. A connection on a person's computer (the Bridge) is theirs: their own turns (their conversation, the tasks they give) and the scripts run for them may use it; another person's turn and a script run for the firm or for someone else are refused, in words that name the computer. So is a connection read as its person (LinkedIn) once its site is signed in to on their computer: theirs alone, where a workflow run by the clock counts as the Alpha's owner's, as a script's own page reads do | 16 Nov, 12 Dec | test |
| B2 | What a computer lends is said on the computer. A folder there is lent in the Bridge, never named in Alpha; a site is lent only once its person signed in to it there, in a window nothing drives, with the Browser switch on; a reader its Alpha offers (Browsing, Apps, AI work), a Mac's Calendar or Contacts, or its Browser switch may be turned on or off from Alpha by the computer's own person, and the Bridge says so there and keeps its switch to turn it off; the Bridge refuses any call for what it does not lend, whatever Alpha sends | 16 Nov, 17 Nov, 24 Nov | test |

## What is never kept

| # | Rule | Date | Held by |
|---|---|---|---|
| N1 | The never-use list applies as things are read: a row or a file holding one of its words, or a key or token by its form, never lands, from any connection to a person's own things (mail, calendar, contacts, files, a computer), and a live read handed to a module's script leaves it out too. A business system the firm keeps its records in (its connector says `business`, as QuickBooks does) is read whole, since its accounts and clients carry those words as everyday work. The list is the one Alpha ships (`core/config/never.yaml`), the same for every connection, changed there alone and never shown in Alpha. A connection on a person's computer leaves a match out in its own process there, before it leaves the computer, and the core leaves it out again as it lands. Each connection says how many its last read left out, never which | 18 Nov, 19 Nov, 22 Nov, 30 Nov | test |

## Files made from a conversation

| # | Rule | Date | Held by |
|---|---|---|---|
| F1 | A file made from a conversation (Export) opens only for the person who asked, in their window and through their own agents: nobody else opens it, lists it, imports it or finds it by its name, the owner included, and it is never put on a row. Only that person deletes it. Its Logs line says who exported what and how many rows, never what is in the file | 8 Dec | test |

## Interviews

| # | Rule | Date | Held by |
|---|---|---|---|
| I1 | Every line, workflow, step, question and proposal the Interviewer proposes, in its chat or in Set up Alpha's draft, cites what it rests on (a row read, the person's answer, a page, a file, a line of what they did in Alpha), and only that: one that cites nothing, cites what nothing read holds, names a site or file nothing read holds, or says "you said" of words not in the answers it cites is refused | 19 Nov | test |
| I2 | The report's numbers come from code: how often from the rows that are each one time, counted over the days read; how long from the person's answer; hours a month from the two. Where one is not to hand it may be estimated, and is kept as estimated with what it rests on, as are the hours it makes | 19 Nov | test |
| I3 | Connecting a source is the permission to learn from it: the interview reads a source only once its person connected it, never one they turned off in Your work's Interview sources, and nothing unread is cited; a source is never asked for on a card in a chat | 19 Nov, 22 Nov, 23 Nov | test |
| I4 | A line the person dropped, or a proposal they declined (by its name or what it does), is never proposed again, in a chat or in Set up Alpha's What I learned | 19 Nov, 22 Nov | test |

## Plugins

| # | Rule | Date | Held by |
|---|---|---|---|
| P1 | A plugin loads only where the Alpha's alpha.yaml names it (`plugins: [interviews]`), set per Alpha shipped and never in the window: one not named adds no agent, tool, route, automation, row or screen. One switched off after use keeps what it made (its module and rows, the lines kept in How to work) while its agents and automations are hidden and do not run; switched on again, it carries on where it was | 19 Nov | test |
| P2 | A plugin works through an agent its kit carries: the tools it gives are that agent's alone, a conversation it starts is in that agent's chat for the person who asked, and lines it proposes for How to work are put to the person on a card, written there as theirs only on their Keep (For everyone here only by the owner) | 19 Nov | test |

## Cards and pages

What a card puts to the person, and how a module's page may look (the UI standardisation's
step 4, Kenil's calls of 29 Nov).

| # | Rule | Date | Held by |
|---|---|---|---|
| C1 | What a card recommends is one of its own answers, with why in a line, said by the agent asking; the window shows it with why, under what the card says or on that answer itself (ui-rules R9), and makes that answer the main one, and never works one out itself | 29 Nov | test |
| C2 | A decision card says what, who owns it (someone who signs in here) and by when, with its amount when there is money, and is answered Yes or No. Its Yes writes one task for the owner, due that day, as the person's own act in the answer's own transaction, by every door that answers a card; its No writes nothing | 29 Nov | test |
| C3 | A module's page draws with the page kit's look alone: no `<style>`, no `style=` and no script setting one, no colour written out, no font of its own, and none of Alpha's own words the window never says. It is refused when kept, whoever keeps it, and `pnpm kit check` reports it in a kit; every page Alpha ships passes, and the frame stays open to inline styles (Kenil's call 8) | 29 Nov | test |

## Audit

| # | Rule | Date | Held by |
|---|---|---|---|
| A1 | One journal line per change, written in the change's own transaction by the world function that makes it; no door writes a line of its own beside it | 4 Nov | test |
| A2 | Every line names a real actor: the signed-in person, an automation with its run, a connector with its account, or Alpha's turn with the message it served | 4 Nov | with Dell's contract |
| A3 | The chain's newest hash is written outside the world every day, in a manifest beside the daily backup, so a rewritten tail cannot verify | 4 Nov, 10 Nov | test |
| A4 | A line that adds, changes or lands rows carries a digest of the values it wrote, so `pnpm journal verify` finds a value changed in the file | 4 Nov | test |
| A5 | In a firm with users, reading a managed module's records is a journal line, folded after its days like the model's reads | 4 Nov | with Dell's contract |
| A6 | Where Alpha asks people to sign in, every request but the sign-in pages and the Bridge's pairing, door and updates (proved by the link's one-time code, the computer's own key, and the signatures on what it fetches) carries a live session and acts as that person: their conversation and the cards raised in it are theirs alone, and only the owner sets the data, who may sign in, the workspace's name and picture (one for the whole Alpha), and installs a pack, in Settings and in Set up Alpha alike; a member sets the model as the owner does, journaled as theirs | 9 Nov, 19 Nov, 22 Nov | test |
| A7 | A row's discussion keeps each line with who said it and when; anyone signed in may change or remove any line, and an agent or a workflow may say one, marked as its own. Each line said, changed, removed or brought back is one journal line, in its own transaction, holding the line as it was and as it is, so Revert in Logs puts it back; a removed row takes its discussion to the trash and brings it back with it | 10 Dec | test |
| A8 | What reaches a person stays in this Alpha: a tag of a member (in a discussion or notes), a row made theirs by its person field, or a task given them is a line under For you on their Home, never sent outside; nobody hears of their own doing; a contact outside the firm tagged is a link that reaches nobody; an agent tagged wakes on the row only on a person's line, so agents never wake each other | 10 Dec | test |

## Reliability

| # | Rule | Date | Held by |
|---|---|---|---|
| R1 | Every scheduled job that fails says so: a journal line each time, and a card on Home after two failures in a row, closing itself when the job next works | 4 Nov, 10 Nov | test |
| R2 | A daily backup that failed is a card the same day | 4 Nov, 10 Nov | test |
| R3 | Each rule here says how it is held; its test tries it through every door, and `pnpm check` fails when a rule and its test disagree | 4 Nov | test |
| R4 | The scenario journeys that do not wait run before any push that touches the world, and the session's log names their reports | 4 Nov | — |
| R5 | Plugins are first-party code in this repository; nothing from elsewhere loads through the plugin host. One that must, runs in its own process as a connector does | 4 Nov | test |
| R6 | One request of a person makes at most 8 asks or tasks given between agents and 4 hops in a chain, then waits for Continue; Alpha counts them, not the model, and the same ask is not made twice in one chain | 9 Nov | test |
| R7 | A check only looks, an agent's or that of a module's automation that wakes one: it reads and cannot write, draft, send or use the model. A scheduled run cannot make or change an automation | 10 Nov, 28 Nov | test |
| R8 | A refusal the window acts on carries a code beside its words (gone, System Settings after a no), and the window acts on the code, never on the words; a connector that does not load is said in words with what to do, the system's own error kept for the core's log | 29 Nov | test |
