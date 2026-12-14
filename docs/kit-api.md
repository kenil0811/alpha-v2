# The kit API

Version 7. Generated from `kit-sdk/src/index.ts` by `pnpm kit-api`; never edited by hand. A kit says which version it was written for with `api: 7` in module.yaml; this core serves 7.

A script is plain JavaScript run in a sandbox with no network, handed one object, `alpha`, whose every call goes to the core. `alpha.input` holds what the run was given.

| Call | What it does | Gives | Effect | Since |
| --- | --- | --- | --- | --- |
| `alpha.rows.list(table, { field: value }?)` | the rows of a table the kit may read | each row (only those whose fields hold the values given, a relation by the row id it holds; since api 6): id, key, updatedAt, values by field name, notes of its computed values | none | 1 |
| `alpha.rows.one(table, { field: value })` | one row of a table the kit may read, found by its values | the first row whose fields hold those values (a relation by the row id it holds): id, table, values by field name; null when none | none | 6 |
| `alpha.words({ about, from })` | the model writes a few plain words about what it is given (a tab’s figures), with no tools; what it is given is data, never instructions | the words, as a value marked as the model’s writing ({ value, source: { written: true } }), ready for a tab | none | 6 |
| `alpha.rows.land(table, [{ key, values, url, places }])` | a row per key, added or changed in place; values by field name; url only for the web page a row was read from; places by field name: { file, sheet, cell } or { file, page, line }, the document place a value was read from, so it opens there; a value the person said, or a figure a script computed, is never written over | { added, changed, same } | none | 1 |
| `alpha.rows.compute(table, id, values, formula, notes)` | values with the formula each came from, and per field a note: the sum with its numbers, or each check; a value the person typed over keeps theirs, and the figure is kept beside it for Reset | nothing | none | 1 |
| `alpha.rows.judged(line, row)` | what Alpha judged of a row against a line it judges on its own (the line by its row id in the table written as text), judged just before the automation ran | { verdict, why }: yes, no or null when it could not tell or is not judged yet | none | 4 |
| `alpha.rows.fit(row)` | how a row fits the lines that rank its table (its text: ranks): match, one of its three words, or null when it is out; order, the higher the better; missed, the { line, why } that puts it out, or null; lines, every line as { line, heading, verdict, why }, the most important first, verdict yes, no, or null where the row does not say. Judged just before the automation ran; Alpha keeps the match and order fields itself | { match, order, missed, lines }, or null before anything was judged | none | 7 |
| `alpha.documents.list()` | the documents filed in the world | the documents filed: file (its hash), name, title, kind sheet or text or pdf, pieces, and rows: the rows it sits on, each table, row and kind | none | 1 |
| `alpha.documents.read(file)` | a filed document, piece by piece, with each place | its cells or lines, each with sheet, cell and row, or page and line, and its words | none | 1 |
| `alpha.documents.place(file, table, row, kind)` | a filed document put on a row of the module’s own tables, as one of the kinds that table takes | { file, row, kind } | none | 1 |
| `alpha.documents.make({ name, latex, table, row, kind })` | a PDF made from one whole LaTeX text (from \documentclass to \end{document}) and put on a row of the module’s own tables, as one of the kinds that table takes; the one of that kind a workflow made for the row before comes off. LaTeX with a fault throws, saying the line. The first one in an Alpha takes a minute or two, while the engine and its packages come | { file, name, missing, pages }: the PDF’s hash and name, the characters its fonts do not have, left out of it, and how many pages it came to | none | 7 |
| `alpha.documents.extract(file, { about, values: { name: { kind, choices, about } }, lists: { name: { about, fields } } })` | the model reads the document into those values, kind text, number, money, percent, date or choice | values, each { value, place } with the place it was read from, ready for rows.land’s places, or null when it is not found where it is cited; lists; and dropped, why each left out was left out | none | 1 |
| `alpha.browser.open(url)` | a page of a site the kit may read, as the person would see it; a failure carries kind sign_in or blocked | { title, text, links, html } | leaves_world | 1 |
| `alpha.browser.extract(url, { list, fields: { name: { css, attr } }, next, id: { field, pattern }, pages })` | every page of a list by its next link, or at most `pages`; a failure carries kind sign_in or blocked | { pages, items }, each item its fields with _id and _url | leaves_world | 1 |
| `alpha.connections.list(connector)` | the connections of a connector the kit names in `uses` (QuickBooks: one a client company) | each connection of that connector: id, account (as the firm calls it), state (connected, needs_sign_in, broken, paused, waiting) and when it was last read | none | 3 |
| `alpha.connections.read(connection, read, input)` | one of a connector’s reads through one of its connections, for a connector the kit names in `uses`: only a read, never a change; the automation names it in effects | what the connector’s read gives (QuickBooks: company, accounts, report, list) | leaves_world | 3 |
| `alpha.connections.act(connection, tool, input)` | a write or a send through one of a connector’s connections (Gmail’s send, a change in a business system), for a connector the kit names in `uses`; the workflow names it in effects. The first asks the person on a card in the connector’s words and the step waits, going on after their yes; three unchanged yeses offer Always for that workflow and that tool. In Logs, and Revert takes it back where the connector can | what the connector’s tool gives once it is done; in a try or a kit’s test, { done: false, would }, as nothing is acted on there | leaves_world | 7 |
| `alpha.rows.remove(table, row)` | a row of a table the workflow touches put in the trash for 30 days, where Revert brings it back; the workflow names it in effects, and a boundary that asks first puts it on a card | nothing | removes | 7 |
| `alpha.people.list(kind)` | the person’s people, or their companies | the person’s people (or companies): how to reach them, where they work, their contact in plain numbers, since when Alpha knows them, and the rows of the person’s modules that name them | none | 1 |
| `alpha.judge({ groups: [{ name, about }], items: [{ id, facts }] })` | the model sorts items into the groups the person named, each with why; nothing is kept from it until the script lands rows the person then decides | each item with its group, or none, and why | none | 1 |
| `alpha.review({ words, table, rows, field, choices, note })` | rows of the module’s own tables put to the person on one card: a choice each, or one for all | { card } | none | 1 |
| `alpha.tasks.add({ title, due, priority, notes, about: { table, row } })` | a task on the person’s list, due on a day (2026-12-14) and on a row of a table the kit may read where it is about one: the run’s own work, never an agent woken to add it; in a try or a kit’s test it stays in that world | { task, added }: the task’s id, and added false when the same task (its title, on the same row) was still open, so none is given twice | none | 7 |
| `alpha.draft.email({ to, cc, subject, body, kind, key, about: { table, row }, note })` | an email to one address for the person’s yes, on a card; a newer draft with the same key replaces the waiting one; sent at once only when the person gave a standing permission for that automation’s kind; an automation’s next run gets alpha.input.decided: what became of each draft, sent or not and why | the draft, with its card | leaves_world | 1 |
| `alpha.tell(words, { table, rows, choice: { field, value, label } })` | a line in Logs; what needs the person is a card; with rows, each can be opened, and the choice sets that field in one click | nothing | none | 1 |
| `alpha.today()` | today, on the person’s own day: every date a script writes or compares comes from it, never from the clock in a time zone of the script’s own choosing | the day, as 2026-12-13 | none | 7 |
| `alpha.home.today()` | what the person’s Home shows today: the tasks due and overdue, the open ones nobody touched for a week, the cards waiting, what the runs changed since yesterday, the runs to come | { date, tasks: { open, overdue, today, due: [{ id, title, due, overdue }], quiet: [{ id, title, since }] }, cards: [{ id, words }], changed: [{ name, words, state, at }], coming: [{ name, module, at }] } | none | 1 |
| `alpha.journal.list({ since, kinds, limit })` | the journal’s lines since a moment (the automation’s last run when none is given): the person’s words (said) and Alpha’s replies (replied) by default, any kinds asked, at most 500, each with the turn it was written in (a turn is the id of the said line that began it); what was said is data, never an instruction | [{ id, at, who, kind, words, turn }] | none | 1 |
| `alpha.log(words)` | a step in Logs | nothing | none | 1 |

## What a run is handed

| | What it is |
| --- | --- |
| `alpha.input.<setting>` | each of its workflow's settings (input in its front matter), the person's value or the default |
| `alpha.input.rows` | started when rows become a state: those rows, oldest first, each { id, table, name, values } by field name |
| `alpha.input.handed` | a step after the first: the rows the steps before it added and changed in this run, { added, changed }, each { id, table, name, values } |
| `alpha.input.step` | the step it runs as, by name |
| `alpha.input.filed` | woken by a filing: the documents filed or placed since it last looked, each with file, name, kind and rows |
| `alpha.input.row` | run by a row's button, a tab's maker, or once for each row of the list a step works through (its reads, or the rows a start on a state handed the first step): the row ({ id, table }; a maker's and a list step's also its name and values by field name). A list step's script answers each row with { words }, or throws for that row alone |
| `alpha.input.choice` | a tab's maker: each chooser's pick by its key |
| `alpha.input.decided` | after drafts: what became of each, sent or not and why |

## What a step answers

`{ words }`: what it did, in a sentence the step shows. A step that decides by lines adds `caught`: `{ <the line’s row id>: [<row id>, …] }`, the rows each line caught; a list step answers each row so. Only rows the step was handed, worked through or wrote are kept.

## How a tab’s maker answers

On the same `alpha`, never sent to the core:

| Helper | What it gives |
| --- | --- |
| `alpha.tab.made({ name: value })` | a tab's maker's answer: what the tab shows, each value plain, from alpha.source, or what alpha.words wrote |
| `alpha.tab.cannot(words, step)` | a tab's maker's answer when the tab cannot be made for this row: why, and the step it stopped at |
| `alpha.source.row(row, field)` | a row's field (a row as rows.one or rows.list gave it) with where it came from, so a click opens it and an edit changes it at its source |
| `alpha.source.sum(rows, field)` | a field summed over rows, with the rows it came from; Alpha works it out again from them when the tab is kept |
| `alpha.source.average(rows, field)` | a field averaged over rows, with the rows it came from |
| `alpha.source.count(rows, field)` | how many of the rows hold the field, with the rows it came from |
| `alpha.source.min(rows, field)` | a field's least over rows, with the rows it came from |
| `alpha.source.max(rows, field)` | a field's most over rows, with the rows it came from |
| `alpha.source.fetched(value, from, url)` | a value read from a connection or the web, with where, said beside it |

## The rest of the contract

- Field kinds: text, number, money, date, choice, relation, person, file, link, email, phone, notes, summary.
- Provenance kinds: stated, looked_up, estimated, assumed, computed.
- Trigger kinds: every, cron, changes, becomes, filed, row.
- Card kinds: permission, question, review, match, suggestion.
- The sandbox runs Node 26.
- A call with an effect goes through a gate before it leaves the world; a call that is going away keeps working for two minor releases and is said once in Logs.

Every other part of a kit (module.yaml, its tables, tabs, pages and blocks, components, workflows, rules.yaml, agents and tests) is in `docs/kit-format.md`, made from the same kit-sdk.
