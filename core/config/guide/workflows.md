<!-- Made from kit-sdk by pnpm kit-api: never edited by hand. -->
Workflows: when a workflow starts, its steps in order, what each does and decides, and what it may touch and send.

A workflow: A module's standing work: workflows/<name>.md, its front matter saying when it starts, the steps it runs in order and what it may touch and send, and its body the brief, what it is for in plain words. The walls on what it may touch and send hold on every step, and its budget is the whole run's. Use it when the module should do something without being asked: read its sources each morning, rank what came in, pick up a row that reached a state, make a tab, put a button on each row. A one-off is a run, not a workflow.
- name (words, optional): What the person calls it; left out, its file's name.
- description (words, optional): One line on what it does, never when: its start says when, beside it on its page and in Settings. For its page and the kit directory.
- trigger (On a clock, or On a pattern, or When a row changes, or When a row becomes a state, or When a document is filed, or a row's button, or a list of them): When it starts: one of the starts below, or a list of them.
- steps (a list of steps): Its steps, in the order they run: at least one. A workflow of one step lists that one.
- touches (a list of words, optional): The tables it may write, a wall; left out, its own module's tables. Use it when it writes a table of another module, or must be held to fewer than its own.
- copies (words, optional): The connector whose data it only keeps in step in its table (linkedin): Settings › Workflows then lists it under Kept in sync, with that table. Use it when all it does is copy from a connection that has no ready-made sync for it; never a workflow that also ranks, files or acts on what it reads.
- effects (a list of words, optional): The calls with an effect it may make (draft.email, browser.open, connections.read, connections.act, rows.remove); any other is refused before a card. Left out (an older file): allowed, and said in the run. Always, for a run that reads the web or a connection, acts through a connection, removes a row, or drafts mail.
- needs (the keys below): What it depends on, checked at install and shown when missing. Use it when it cannot run without a connection or another module's table.
- needs.connectors (a list of words): Connectors none of it works without: a run does not start until each is connected.
- needs.some_rows (a list of words): Connectors only some rows of the list its first step reads need (a LinkedIn search among other sites). Without one the run goes on and the other rows are read; the script throws for a row that needs it, saying it isn't connected. Use it when its list holds rows of more than one kind, and not every kind is read through that connection.
- needs.tables (a list of words): Tables it needs, by name.
- input (a map of names to the keys below, optional): Its settings by name, each with a default, shown on Setup as a form; a value may come from a setup row. Use it when a number the person may change sits in the work (days before due, an amount): never a constant in the script.
- input.*.default (any value, optional): Its value until the person changes it.
- input.*.about (words, optional): What it is, in a line.
- input.*.setup (the keys below, optional): The setup row its value comes from.
- input.*.setup.table (words): A setup table.
- input.*.setup.key (words): Its row, by key.
- input.*.setup.field (words): The field holding the value.
- budget (the keys below): How long one run may take and how many a day: 15 minutes and 24 runs when left out. Use it when a run reads a long list or makes a tab for many rows.
- budget.minutes (a number): The longest one run may take.
- budget.runs (a number): The most runs in a day.

A step: One stage of a workflow: what it does in a few sentences, what does it (a script, a tab it makes, or an agent it wakes, whose script, when it has one, only looks), the list it works through, the lines it decides by and its outcomes. A step is handed what the steps before it added and changed in the same run, as alpha.input.handed. Always: a workflow is its steps, one or many, in the order they run.
- name (words): What the person calls it: Source jobs. Once in a workflow.
- does (words, or a list of words): What it does, a few sentences in the order things happen, as the person reads it in the step.
- runs (the keys below, optional): Its script and what it is handed. Use it when the work is the same every time and code can do it (read a list, land rows, work out a figure).
- runs.script (words): Its script, as scripts/<name>/run.js.
- runs.input (a map of names to any value, optional): What the script is handed in alpha.input, besides its settings.
- makes (the keys below, optional): A tab it makes in place of a script: its maker run row by row in one run, a row whose maker read nothing that changed since its kept result skipped, and at its minutes it stops and carries on next time. Use it when a tab should be ready before anyone opens it: last month's statement on each client, made on the 1st.
- makes.tab (words): One of the module's tabs, by key.
- makes.where (a map of names to any value, optional): Only the rows whose fields hold these values.
- makes.choice (a map of names to words, optional): Each chooser's pick by its key; last is the newest it offers.
- wakes (true or false, or words): Hands what it found to an agent, as a task: true is the Chief of staff (until a person picks another on Setup), or the key of one of its kit's agents; in an agent's own folder, true is that agent. Use it when the work needs judgement (words to weigh, a reply to write), which a script cannot do; its script, when it has one, only looks and says whether to wake.
- reads_form (true or false, optional): Its agent opens a form as the person and fills in what is known, only to read what it asks: one row a task, with no card, on the sites the row’s links are on. It types only words the row and its parts hold, so each answer is written on a part of the row first, and it can never press what sends the form. Use it when a form must be filled in later, as the person approves it, and what it asks is only known by going through it.
- asks (the keys below, optional): It asks the person about each row, on a card of its own, and the row waits there as long as they like. Approve takes that row on through the steps after it; the others do not wait for it. Use it when the person looks before the work goes on: an application before it is sent, a payment before it is made. Never a workflow of its own, and never a state they must set. Each such step is a tab of its module, by its name, with how many wait.
- asks.shows (a list of words): What of the row the person looks at to decide, in order: fields of the table it works on, kinds of document its rows take, and tables whose rows are part of it: [Why, Who I know, Resume, Form answers]. On its own screen the documents are drawn at the right, with every “quoted” line of a field shown marked on them, and the text is theirs to type over before they answer.
- asks.says (the keys below, optional): What the person reads on Home while rows wait here, where a row’s name alone would not say what it is or what it needs.
- asks.says.one (words): For one row, {name} its name: “{name} is ready to check and send”.
- asks.says.many (words): For several at once, {n} how many: “{n} applications are ready to check and send”.
- asks.fills (words, optional): The field of the row their answer goes in: the step then asks them a question, the row’s name, and the row goes on once they answered, as the one row of alpha.input.approved. Use it when the work needs something only the person knows (their notice period), a row a question: several pieces of work that need the same answer wait on one row, so it is asked once.
- asks.options (words, optional): A text field of the row that holds answers they can press, one a line; their own words go too. Use it when the question has a fixed list of answers (a form’s own choices).
- asks.ticks (words, optional): A choice field of the row, Yes or No, drawn as a tick under the question, its name beside it. Use it when the answer may hold for more than this once, and the person says whether it does.
- asks.yes (words): What they press for the row to go on to the steps after, which are handed it alone, as the one row of alpha.input.approved: [{ id, table, name, values }]. Where an agent’s step between sent what they approved on a site, the steps after it have that row in alpha.input.sent too, and an empty list when it was not sent. An outcome of the step by that name sets its values.
- asks.no (words, optional): What they press for the row to go no further: one of the outcomes of the step, which says what it leaves on the row (Not for me). Use it when the person may turn the row down.
- asks.change (words, optional): The step before it a row goes back to when they say in words what to change: that step and those after it run again for the row, handed the words as alpha.input.change, to this step once more. Use it when what they look at was made by an earlier step, which can make it again from their words.
- reads (words, optional): A setup table of its module whose rows it works through one by one, a source each: its script is called once for each row that is on, handed it as alpha.input.row. Use it when the step reads several sources of the same kind (boards, inboxes, folders): one row each, never a step each.
- on (words, optional): The table whose rows it works on and leaves in a state. Use it when the step works on rows the steps before it added or changed. The first step of a workflow that starts when rows become a state works through those rows one by one, as a step that reads a list does.
- lines (the keys below, optional): The lines it decides by: a table written as text and the headings of it this step reads. The lines stay what they are; they show in this step. Use it when the step decides by the person's own words (what must be true, what counts a lot), which they change without changing code.
- lines.table (words): A table of the module written as text, by name.
- lines.headings (a list of words): The headings of it the step decides by, each one of the step's outcomes (or its only_for).
- outcomes (a list of outcomes, optional): What can happen to a row here, in the order that settles a clash. Use it when the step decides something about each row.
- only_for (words, optional): A heading of its lines that says which rows the step is for; the rest pass by it, counted. Use it when the step is for some rows only (a team, a kind), said in lines the person can change.

An outcome, written { name: Must have, does: …, sets: { Fit: Not a fit } }: What can happen to a row at a step: its name, a sentence on what it does, and the values it leaves on the row. Each heading the step decides by is one of its outcomes, with that heading's lines under it. Use it when a step decides something about each row (a fit, a score, a team), so the person sees each way a row can go and what it leaves.
- name (words): What can happen to a row here, as the person says it.
- does (words): What it does to the row, in a sentence.
- sets (a map of names to words, optional): The values it leaves on the row, by field: { Status: Shortlisted }; each a choice of that field. Use it when the outcome moves the row on (a state another workflow starts on, a team it is sorted to).

On a clock, written { every: day, at: '07:30' }: A time the work needs, in the firm's own time zone. Use it when the work is due at a time whatever happens: a morning read, a weekly summary, a reminder before month end.
- every (one of `hour`, `day`, `weekday`, `week`, `month`, `sunday`, `monday`, `tuesday`, `wednesday`, `thursday`, `friday`, `saturday`): How often: every hour, day, weekday, week (Monday), month (the 1st) or a named day.
- at (words, optional): The time, as 07:30, in the firm's own time; left out, the start of the hour or day.

On a pattern, written { cron: '*/15 * * * *' }: A time no simple clock says: every 15 minutes, the last Friday of each month. Use it when every, at and a named day cannot say the time.
- cron (words): A cron pattern, as */15 * * * *, in the firm's own time.

When a row changes, written { changes: Invoices }: A row added or changed in a table, by anyone: the run is handed what changed. Use it when the work follows from a change (a new invoice to check, a stage moved on), rather than from a time.
- changes (words, or a list of words): The table, or tables, whose rows added or changed start it.

When a row becomes a state, written { becomes: Shortlisted, in: Jobs }: A row of a table reaching a value of one of its choice fields, whoever set it, a run or a person: each run is handed every row that became it since the last run, oldest first, as alpha.input.rows, and a row that leaves the state and comes back is handed again. Use it when one workflow picks up where another leaves off (a job marked Shortlisted goes on to an application, a lead sorted to Sales goes to its team), so a row moved by hand takes the same path.
- becomes (words): The value a row reaches: one of the choices of a choice field.
- in (words): The table whose rows it watches, by name.
- field (words, optional): The choice field, by name; left out, the one field of the table that offers that value. Use it when two choice fields of the table offer the same value.

When a document is filed, written { filed: true }: A document filed and read (an export dropped in, a file placed on a row): the run gets alpha.input.filed, each with its file, name, kind and rows. Use it when the work starts from a document arriving, such as a monthly export to read into rows.
- filed (`true`): true.

A row's button, written { row: Clients, button: Add next month }: A button on each row of a table (in its ⋮ and its panel), pressed by a person: the run gets that row as alpha.input.row ({ id, table }). Never due by itself (kit API 5). A page on the row's tab can press it too ({ button: { label, runs } }). Use it when a person should start the work for one row when they choose: add the next month, draft the reminder, check this one now.
- row (words): The table whose rows carry the button, by name.
- button (words): Its words, as the button says them: Add next month.
- words (words, optional): What its box asks, when the person says what they want as they press it: the run is handed their words as alpha.input.words. Such a button shows where a tab draws its box, not in the menu. Use it when the work is done as the person asks this time (change the resume the way they say).

Under the front matter, its brief: what it is for and why, in plain words, read by whoever runs or changes it. Sources of the same kind are rows of a setup table a step reads, never a step or a workflow each; one workflow picks up where another leaves off by a state (an outcome sets it, the next starts when a row becomes it), never by copying its steps.
