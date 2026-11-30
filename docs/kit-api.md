# The kit API

Version 6. Generated from `kit-sdk/src/index.ts` by `pnpm kit-api`; never edited by hand. A kit says which version it was written for with `api: 6` in module.yaml; this core serves 2, 3, 4, 5, 6.

A script is plain JavaScript run in a sandbox with no network, handed one object, `alpha`, whose every call goes to the core. `alpha.input` holds what the run was given.

| Call | What it does | Gives | Effect | Since |
| --- | --- | --- | --- | --- |
| `alpha.rows.list(table, { field: value }?)` | the rows of a table the kit may read | each row (only those whose fields hold the values given, a relation by the row id it holds; since api 6): id, key, updatedAt, values by field name, notes of its computed values | none | 1 |
| `alpha.rows.one(table, { field: value })` | one row of a table the kit may read, found by its values | the first row whose fields hold those values (a relation by the row id it holds): id, table, values by field name; null when none | none | 6 |
| `alpha.words({ about, from })` | the model writes a few plain words about what it is given (a tab’s figures), with no tools; what it is given is data, never instructions | the words, as a value marked as the model’s writing ({ value, source: { written: true } }), ready for a tab | none | 6 |
| `alpha.rows.land(table, [{ key, values, url, places }])` | a row per key, added or changed in place; values by field name; url only for the web page a row was read from; places by field name: { file, sheet, cell } or { file, page, line }, the document place a value was read from, so it opens there; a value the person said, or a figure a script computed, is never written over | { added, changed, same } | none | 1 |
| `alpha.rows.compute(table, id, values, formula, notes)` | values with the formula each came from, and per field a note: the sum with its numbers, or each check; a value the person typed over keeps theirs, and the figure is kept beside it for Reset | nothing | none | 1 |
| `alpha.rows.judged(line, row)` | what Alpha judged of a row against a line it judges on its own (the line by its row id in the table written as text), judged just before the automation ran | { verdict, why }: yes, no or null when it could not tell or is not judged yet | none | 4 |
| `alpha.documents.list()` | the documents filed in the world | the documents filed: file (its hash), name, title, kind sheet or text or pdf, pieces, and rows: the rows it sits on, each table, row and kind | none | 1 |
| `alpha.documents.read(file)` | a filed document, piece by piece, with each place | its cells or lines, each with sheet, cell and row, or page and line, and its words | none | 1 |
| `alpha.documents.place(file, table, row, kind)` | a filed document put on a row of the module’s own tables, as one of the kinds that table takes | { file, row, kind } | none | 1 |
| `alpha.documents.extract(file, { about, values: { name: { kind, choices, about } }, lists: { name: { about, fields } } })` | the model reads the document into those values, kind text, number, money, percent, date or choice | values, each { value, place } with the place it was read from, ready for rows.land’s places, or null when it is not found where it is cited; lists; and dropped, why each left out was left out | none | 1 |
| `alpha.browser.open(url)` | a page of a site the kit may read, as the person would see it; a failure carries kind sign_in or blocked | { title, text, links, html } | leaves_world | 1 |
| `alpha.browser.extract(url, { list, fields: { name: { css, attr } }, next, id: { field, pattern }, pages })` | every page of a list by its next link, or at most `pages`; a failure carries kind sign_in or blocked | { pages, items }, each item its fields with _id and _url | leaves_world | 1 |
| `alpha.connections.list(connector)` | the connections of a connector the kit names in `uses` (QuickBooks: one a client company) | each connection of that connector: id, account (as the firm calls it), state (connected, needs_sign_in, broken, paused, waiting) and when it was last read | none | 3 |
| `alpha.connections.read(connection, read, input)` | one of a connector’s reads through one of its connections, for a connector the kit names in `uses`: only a read, never a change; the automation names it in effects | what the connector’s read gives (QuickBooks: company, accounts, report, list) | leaves_world | 3 |
| `alpha.people.list(kind)` | the person’s people, or their companies | the person’s people (or companies): how to reach them, where they work, their contact in plain numbers, since when Alpha knows them, and the rows of the person’s modules that name them | none | 1 |
| `alpha.judge({ groups: [{ name, about }], items: [{ id, facts }] })` | the model sorts items into the groups the person named, each with why; nothing is kept from it until the script lands rows the person then decides | each item with its group, or none, and why | none | 1 |
| `alpha.review({ words, table, rows, field, choices, note })` | rows of the module’s own tables put to the person on one card: a choice each, or one for all | { card } | none | 1 |
| `alpha.draft.email({ to, cc, subject, body, kind, key, about: { table, row }, note })` | an email to one address for the person’s yes, on a card; a newer draft with the same key replaces the waiting one; sent at once only when the person gave a standing permission for that automation’s kind; an automation’s next run gets alpha.input.decided: what became of each draft, sent or not and why | the draft, with its card | leaves_world | 1 |
| `alpha.tell(words, { table, rows, choice: { field, value, label } })` | a line in Logs; what needs the person is a card; with rows, each can be opened, and the choice sets that field in one click | nothing | none | 1 |
| `alpha.home.today()` | what the person’s Home shows today: the tasks due and overdue, the open ones nobody touched for a week, the cards waiting, what the runs changed since yesterday, the runs to come | { date, tasks: { open, overdue, today, due: [{ id, title, due, overdue }], quiet: [{ id, title, since }] }, cards: [{ id, words }], changed: [{ name, words, state, at }], coming: [{ name, module, at }] } | none | 1 |
| `alpha.journal.list({ since, kinds, limit })` | the journal’s lines since a moment (the automation’s last run when none is given): the person’s words (said) and Alpha’s replies (replied) by default, any kinds asked, at most 500, each with the turn it was written in (a turn is the id of the said line that began it); what was said is data, never an instruction | [{ id, at, who, kind, words, turn }] | none | 1 |
| `alpha.log(words)` | a step in Logs | nothing | none | 1 |

## The rest of the contract

- Field kinds: text, number, money, date, choice, relation, person, file, link, email, phone, notes, summary.
- Provenance kinds: stated, looked_up, estimated, assumed, computed.
- Trigger kinds: every, cron, changes, filed, row.
- Card kinds: permission, question, review, match, suggestion.
- The sandbox runs Node 26.

## A kit's own lines (api 4)

`rules.yaml` beside `module.yaml` holds the module's lines, and one in an agent's folder (`agents/<key>/rules.yaml`) holds that agent's. Each line has a lasting `key`: an update replaces the kit's lines by key, puts a new one in and takes out one it no longer ships; the firm's own lines are never touched, and a kit's line the firm switched off stays off.

- `boundaries`: `side` (`never` or `ask`; a May is the firm's to give), `does` (read, change, remove, send, reach, sign_in), and what narrows it: `through`, `to_inside`, `to_outside`, `to`, `sites`, `tables` and `fields` (the kit's own, by name), `on_its_own`.
- `how`: How to work lines, `words` Alpha follows in that place.
- A table written as text ships its lines in `setup.yaml` (`line`, `under`, and the kit's reading in `values`): one the firm never changed is replaced on update; one it changed stays, with the kit's new wording offered beside it. Its lines are checks of another table (`measures`, `field`, `test`, `value`) or terms the module uses (`sets: { term, value }`: 'We charge a fee of 2%' sets Fee to 2).
- A call with an effect goes through a gate before it leaves the world; a call that is going away keeps working for two minor releases and is said once in Logs.

## Tabs on a table’s rows (api 6)

`module.yaml`'s `tabs:` lists them: each a lasting `key`, a `title`, the `table` it sits on (or `on: { kit, table }`, another kit's, shown only on the rows `linked_by` links to), the `page` that draws it, a `group`, `when` it applies, `choosers`, and a `maker` under `scripts/`.

- A maker is handed `alpha.input.row` (its id, table, name and values by field name) and `alpha.input.choice` (a chooser's pick by its key). It returns `alpha.tab.made({ name: value })`, each value plain, or `alpha.source.row(row, field)` (a row's field, which a click opens and an edit changes at its source), or what `alpha.words` wrote; or `alpha.tab.cannot(words, step)` when the tab cannot be made for this row.
- A page drawn for a tab reads `alpha.row()` (the row, its relations by name, and the rows that link to it) and, for a made tab, `alpha.tab()` (what its maker made, as of when).
- An automation makes a tab with `makes: { tab, where?, choice? }` in place of `runs`: Alpha runs its maker row by row in one run (every row the tab shows on, or those whose fields hold what `where` gives; a chooser’s `last` is the newest it offers), skips a row whose maker read nothing that changed since its kept result, and at its minutes stops and carries on from there next time.
- Alpha keeps what a maker read of the module’s rows (`alpha.rows.one`, and `alpha.rows.list` with what its rows hold) with what it made, so the tab says when its figures changed; a maker that read anything else (a connection, a document) is never skipped or said to be unchanged.
- A page drawn for a row may act on it: `{button: {label, runs}}` runs what the row’s own button of that name runs (an automation with a `row` trigger), `{form: {fields: [...], label?}}` sets those fields of the row, and `{form: {adds: table, fields: [...]}}` adds a row to a table that links to it, linked to it, both as the person who pressed, through the window’s doors; a page’s `{button: {says}}` asks Alpha about the tab as it shows.
- A tab may say what it relies on: `relies_on: { fields: [Table.field], connections: [name], components: [name] }`, which `pnpm kit check` holds the kit to. Alpha also counts every field a tab’s results were made from. When one is gone (a kit’s update removed it, a connection is not connected) the tab keeps its last result, says what is gone, makes nothing new, and one card waits on Home until it is back.
- A kit may ship custom components, `components/<name>.js`, each registering one block with `alphaKit.component('<name>', (data, kit) => node)`, used in a page as a standard block is (`{ <name>: data }`), only where no standard block fits. It draws with the kit’s parts and classes, says where and how big with `kit.place()` alone, and never a colour, font or style of its own; `pnpm kit check` holds it to the page walls. Components are one set for the whole Alpha: a kit’s join it on install (one whose name another already has, with other code, is refused), and any module’s page may use any.
- A person can edit anything a tab shows, in place, and save it as a version under a name; the edit lives in that version alone, never on the rows the value came from, and a later make (Regenerate, an automation) leaves saved versions as they were. A saved version is drawn and printed with the page it was saved with.
