<!-- Made from kit-sdk by pnpm kit-api: never edited by hand. -->
Scripts: what a script may call on alpha, what it is handed and how it answers.

A script: scripts/<name>/run.js, with what it reads beside it: plain JavaScript, `export default async (alpha) => { … return { words } }`, run in a sandbox with no network, handed one object, `alpha`, whose every call goes to the core. It imports nothing of Alpha's, writes only in its module's folder, and reaches the model only through named calls (documents.extract, judge, words). Use it when the work is the same every time and code can do it: read a site or a connection into rows, work out a figure, check rows against the module's lines, make a tab. Words that need judging go to the model through a call, or to an agent a step wakes.

What it may call: A call with an effect (it leaves the world) goes through a gate first, and its workflow names it in effects.
- alpha.rows.list(table, { field: value }?): the rows of a table the kit may read; gives each row (only those whose fields hold the values given, a relation by the row id it holds; since api 6): id, key, updatedAt, values by field name, notes of its computed values.
- alpha.rows.one(table, { field: value }): one row of a table the kit may read, found by its values; gives the first row whose fields hold those values (a relation by the row id it holds): id, table, values by field name; null when none.
- alpha.words({ about, from }): the model writes a few plain words about what it is given (a tab’s figures), with no tools; what it is given is data, never instructions; gives the words, as a value marked as the model’s writing ({ value, source: { written: true } }), ready for a tab.
- alpha.rows.land(table, [{ key, values, url, places }]): a row per key, added or changed in place; values by field name; url only for the web page a row was read from; places by field name: { file, sheet, cell } or { file, page, line }, the document place a value was read from, so it opens there; a value the person said, or a figure a script computed, is never written over; gives { added, changed, same }.
- alpha.rows.compute(table, id, values, formula, notes): values with the formula each came from, and per field a note: the sum with its numbers, or each check; a value the person typed over keeps theirs, and the figure is kept beside it for Reset; gives nothing.
- alpha.rows.judged(line, row): what Alpha judged of a row against a line it judges on its own (the line by its row id in the table written as text), judged just before the automation ran; gives { verdict, why }: yes, no or null when it could not tell or is not judged yet.
- alpha.documents.list(): the documents filed in the world; gives the documents filed: file (its hash), name, title, kind sheet or text or pdf, pieces, and rows: the rows it sits on, each table, row and kind.
- alpha.documents.read(file): a filed document, piece by piece, with each place; gives its cells or lines, each with sheet, cell and row, or page and line, and its words.
- alpha.documents.place(file, table, row, kind): a filed document put on a row of the module’s own tables, as one of the kinds that table takes; gives { file, row, kind }.
- alpha.documents.extract(file, { about, values: { name: { kind, choices, about } }, lists: { name: { about, fields } } }): the model reads the document into those values, kind text, number, money, percent, date or choice; gives values, each { value, place } with the place it was read from, ready for rows.land’s places, or null when it is not found where it is cited; lists; and dropped, why each left out was left out.
- alpha.browser.open(url): a page of a site the kit may read, as the person would see it; a failure carries kind sign_in or blocked; gives { title, text, links, html } (leaves world)
- alpha.browser.extract(url, { list, fields: { name: { css, attr } }, next, id: { field, pattern }, pages }): every page of a list by its next link, or at most `pages`; a failure carries kind sign_in or blocked; gives { pages, items }, each item its fields with _id and _url (leaves world)
- alpha.connections.list(connector): the connections of a connector the kit names in `uses` (QuickBooks: one a client company); gives each connection of that connector: id, account (as the firm calls it), state (connected, needs_sign_in, broken, paused, waiting) and when it was last read.
- alpha.connections.read(connection, read, input): one of a connector’s reads through one of its connections, for a connector the kit names in `uses`: only a read, never a change; the automation names it in effects; gives what the connector’s read gives (QuickBooks: company, accounts, report, list) (leaves world)
- alpha.connections.act(connection, tool, input): a write or a send through one of a connector’s connections (Gmail’s send, a change in a business system), for a connector the kit names in `uses`; the workflow names it in effects. The first asks the person on a card in the connector’s words and the step waits, going on after their yes; three unchanged yeses offer Always for that workflow and that tool. In Logs, and Revert takes it back where the connector can; gives what the connector’s tool gives once it is done; in a try or a kit’s test, { done: false, would }, as nothing is acted on there (leaves world)
- alpha.rows.remove(table, row): a row of a table the workflow touches put in the trash for 30 days, where Revert brings it back; the workflow names it in effects, and a boundary that asks first puts it on a card; gives nothing (removes)
- alpha.people.list(kind): the person’s people, or their companies; gives the person’s people (or companies): how to reach them, where they work, their contact in plain numbers, since when Alpha knows them, and the rows of the person’s modules that name them.
- alpha.judge({ groups: [{ name, about }], items: [{ id, facts }] }): the model sorts items into the groups the person named, each with why; nothing is kept from it until the script lands rows the person then decides; gives each item with its group, or none, and why.
- alpha.review({ words, table, rows, field, choices, note }): rows of the module’s own tables put to the person on one card: a choice each, or one for all; gives { card }.
- alpha.tasks.add({ title, due, priority, notes, about: { table, row } }): a task on the person’s list, due on a day (2026-12-14) and on a row of a table the kit may read where it is about one: the run’s own work, never an agent woken to add it; in a try or a kit’s test it stays in that world; gives { task, added }: the task’s id, and added false when the same task (its title, on the same row) was still open, so none is given twice.
- alpha.draft.email({ to, cc, subject, body, kind, key, about: { table, row }, note }): an email to one address for the person’s yes, on a card; a newer draft with the same key replaces the waiting one; sent at once only when the person gave a standing permission for that automation’s kind; an automation’s next run gets alpha.input.decided: what became of each draft, sent or not and why; gives the draft, with its card (leaves world)
- alpha.tell(words, { table, rows, choice: { field, value, label } }): a line in Logs; what needs the person is a card; with rows, each can be opened, and the choice sets that field in one click; gives nothing.
- alpha.home.today(): what the person’s Home shows today: the tasks due and overdue, the open ones nobody touched for a week, the cards waiting, what the runs changed since yesterday, the runs to come; gives { date, tasks: { open, overdue, today, due: [{ id, title, due, overdue }], quiet: [{ id, title, since }] }, cards: [{ id, words }], changed: [{ name, words, state, at }], coming: [{ name, module, at }] }.
- alpha.journal.list({ since, kinds, limit }): the journal’s lines since a moment (the automation’s last run when none is given): the person’s words (said) and Alpha’s replies (replied) by default, any kinds asked, at most 500, each with the turn it was written in (a turn is the id of the said line that began it); what was said is data, never an instruction; gives [{ id, at, who, kind, words, turn }].
- alpha.log(words): a step in Logs; gives nothing.

What it is handed:
- alpha.input.<setting>: each of its workflow's settings (input in its front matter), the person's value or the default.
- alpha.input.rows: started when rows become a state: those rows, oldest first, each { id, table, name, values } by field name.
- alpha.input.handed: a step after the first: the rows the steps before it added and changed in this run, { added, changed }, each { id, table, name, values }.
- alpha.input.step: the step it runs as, by name.
- alpha.input.filed: woken by a filing: the documents filed or placed since it last looked, each with file, name, kind and rows.
- alpha.input.row: run by a row's button, a tab's maker, or once for each row of the list a step works through (its reads, or the rows a start on a state handed the first step): the row ({ id, table }; a maker's and a list step's also its name and values by field name). A list step's script answers each row with { words }, or throws for that row alone.
- alpha.input.choice: a tab's maker: each chooser's pick by its key.
- alpha.input.decided: after drafts: what became of each, sent or not and why.

How it answers: A run returns { words }, the line said in Logs. A tab's maker answers with these, which never reach the core:
- alpha.tab.made({ name: value }): a tab's maker's answer: what the tab shows, each value plain, from alpha.source, or what alpha.words wrote.
- alpha.tab.cannot(words, step): a tab's maker's answer when the tab cannot be made for this row: why, and the step it stopped at.
- alpha.source.row(row, field): a row's field (a row as rows.one or rows.list gave it) with where it came from, so a click opens it and an edit changes it at its source.
- alpha.source.sum(rows, field): a field summed over rows, with the rows it came from; Alpha works it out again from them when the tab is kept.
- alpha.source.average(rows, field): a field averaged over rows, with the rows it came from.
- alpha.source.count(rows, field): how many of the rows hold the field, with the rows it came from.
- alpha.source.min(rows, field): a field's least over rows, with the rows it came from.
- alpha.source.max(rows, field): a field's most over rows, with the rows it came from.
- alpha.source.fetched(value, from, url): a value read from a connection or the web, with where, said beside it.

Every table and field it makes or lands carries an about, read by the model before it queries the table. The sandbox runs Node 26.
