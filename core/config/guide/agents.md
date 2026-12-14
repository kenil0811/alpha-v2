<!-- Made from kit-sdk by pnpm kit-api: never edited by hand. -->
Agents: an agent a kit carries, its head, its folder, its routines and its lines.

An agent: One of the team a kit carries, in agents/<key>/: AGENT.md with its name, title, description and model on top and its instructions below, beside skills/, files/, automations/ (its routines, on a clock: An agent's routine) and rules.yaml (its own lines). Alpha's own agents ship the same way. Use it when the kit's work needs a teammate with knowledge of its own, asked by others or woken by the module's automations. Work that only needs judgement wakes the Chief of staff instead.
- key (words, optional): Its lasting name in its source, so an update finds it; left out, its folder's name.
- name (words): What people call it, as its avatar says it.
- title (words): Its job in a few words: Learns how you work.
- description (words): When to use it: every agent reads this to decide whom to ask.
- model (words, optional): The model it runs on, one Alpha knows; left out, the desk's. Use it when its work needs a different model from the rest (a quick reader, a careful judge).

An agent's folder:
- AGENT.md: Its head (the keys below) between --- lines, then its instructions.
- skills/<name>/SKILL.md: Its how-tos, never code.
- files/: Files it reads.
- automations/<name>.md: Its routines, on a clock only (An agent's routine): what a changed row, a filed document or a row reaching a state starts is its module's work, a step of a workflow in the module's workflows/ that wakes it (wakes: <key>).
- rules.yaml: Its own boundaries and How to work lines.

An agent's routine: Work an agent does by itself on a clock: agents/<key>/automations/<name>.md, its front matter saying when, what it runs and what it may touch, and its body the brief. A module's own standing work is a workflow (A workflow). Use it when an agent should look at something on a clock of its own: a morning read, a weekly summary. What a changed row, a filed document or a row reaching a state starts is its module's work, a workflow.
- name (words, optional): What the person calls it; left out, its file's name.
- description (words, optional): One line on what it does, for its agent's page.
- trigger (On a clock, or On a pattern, or When a row changes, or When a row becomes a state, or When a document is filed, or a row's button, or a list of them): When it runs: one of the triggers below, or a list of them.
- runs (the keys below, optional): Its script and what it is handed; a routine that only wakes its agent may go without. Use it when the work is the same every time and code can do it (read a list, land rows, work out a figure).
- runs.script (words): Its script, as scripts/<name>/run.js.
- runs.input (a map of names to any value, optional): What the script is handed in alpha.input, besides its settings.
- makes (the keys below, optional): A tab it makes in place of a script: its maker run row by row in one run, a row whose maker read nothing that changed since its kept result skipped, and at its minutes it stops and carries on next time. Use it when a tab should be ready before anyone opens it: last month's statement on each client, made on the 1st.
- makes.tab (words): One of the module's tabs, by key.
- makes.where (a map of names to any value, optional): Only the rows whose fields hold these values.
- makes.choice (a map of names to words, optional): Each chooser's pick by its key; last is the newest it offers.
- wakes (true or false, or words): Hands what it found to an agent, as a task: true is the Chief of staff (until a person picks another on Setup), or the key of one of its kit's agents; in an agent's own folder, true is that agent. Use it when the work needs judgement (words to weigh, a reply to write), which a script cannot do; its script, when it has one, only looks and says whether to wake.
- touches (a list of words, optional): The tables it may write, a wall; left out, its own module's tables. Use it when it writes a table of another module, or must be held to fewer than its own.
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
