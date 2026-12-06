<!-- Made from kit-sdk by pnpm kit-api: never edited by hand. -->
Tabs: a tab on each row of a table, where it shows, what makes it and what it relies on.

A tab: A page drawn on each row of a table, beside the row's own fields: from the row and what links to it, or from what its maker made for the row, which the person can edit in place and save as a version. Use it when each row needs something its fields cannot show: a report, a statement, a summary of what links to it. For the whole table at once, a page instead; to scan and sort rows, a list.
- key (words): Its lasting name: small letters, digits and dashes.
- title (words): What the tab says on the row: Report, Statement, Visits.
- table (words, optional): The module's own table whose rows it sits on, by name.
- on (the keys below, optional): Another module's table it sits on instead (one this module names in uses): shown only on the rows this module's own rows link to, through linked_by. Use it when the tab is this module's view of another module's rows: a Jobs module's Work done tab on each Customer.
- on.kit (words, optional): The other kit, by name.
- on.module (words, optional): The other module made here, by name.
- on.table (words): Its table, by name.
- group (words, optional): A heading the row's tabs are gathered under. Use it when a row carries several tabs that belong together.
- page (words): The page in pages/ that draws it, by its file name without .html.
- maker (words, optional): Its maker: a script under scripts/, by its path there (statement/run.js; statement alone is that folder’s run.js), that makes what the tab shows for one row, kept with its date. Use it when the tab shows figures worked out or fetched for the row (a month's report), rather than the row's own fields as they are now.
- when (the keys below, optional): Which rows it shows on: those whose field holds a value, or is filled or empty. Left out, every row. Use it when the tab only means something on some rows (a Statement only on clients with an account).
- when.field (words): A field of the row.
- when.is (words, or one of `filled`, `empty`): A value it holds, or filled, or empty.
- linked_by (the keys below, optional): For a tab on another module's table: this module's relation that says which of those rows show it.
- linked_by.table (words): This module's table that links to the other.
- linked_by.field (words): Its relation to the other table.
- choosers (a list of the keys below): What the person picks to make it for (a month): each pick made and kept on its own. A chooser needs a maker. Use it when the same tab is made for several periods or cases of one row (each month, each project).
- choosers[].key (words): Its lasting name.
- choosers[].label (words): What the person reads beside it: Month.
- choosers[].kind (one of `field`, `list`): Where its options come from: a field's values (field), or a list of its own (list).
- choosers[].field (words, optional): For a field chooser: Table.Field, whose values on the rows that link to this row are its options, newest first.
- choosers[].options (a list of words, optional): For a list chooser: its options.
- relies_on (the keys below, optional): What it relies on, checked at install, update and every start (Alpha also counts every field its results were made from): when one is gone, the tab keeps its last result, says what is gone, makes nothing new, and a card waits on Home until it is back. Use it when the tab reads another module's fields or a connection, which can go away without this module changing.
- relies_on.fields (a list of words): Fields it reads, as Table.field (by key or name).
- relies_on.connections (a list of words): The connectors its maker reads through.
- relies_on.components (a list of words): The components its page draws.

Its maker: A maker is a script (A script) run for one row and one pick: it reads what it needs and answers with what the tab shows. Alpha keeps what it read of the module's rows with what it made, so the tab says when its figures changed, and skips a row whose rows did not change; a maker that read anything else (a connection, a document) is never skipped or said to be unchanged.
- alpha.input.rows: started when rows become a state: those rows, oldest first, each { id, table, name, values } by field name.
- alpha.input.row: run by a row's button, a tab's maker, or once for each row of the list a step works through (its reads, or the rows a start on a state handed the first step): the row ({ id, table }; a maker's and a list step's also its name and values by field name). A list step's script answers each row with { words }, or throws for that row alone.
- alpha.input.choice: a tab's maker: each chooser's pick by its key.
- alpha.tab.made({ name: value }): a tab's maker's answer: what the tab shows, each value plain, from alpha.source, or what alpha.words wrote.
- alpha.tab.cannot(words, step): a tab's maker's answer when the tab cannot be made for this row: why, and the step it stopped at.
- alpha.source.row(row, field): a row's field (a row as rows.one or rows.list gave it) with where it came from, so a click opens it and an edit changes it at its source.
- alpha.source.sum(rows, field): a field summed over rows, with the rows it came from; Alpha works it out again from them when the tab is kept.
- alpha.source.average(rows, field): a field averaged over rows, with the rows it came from.
- alpha.source.count(rows, field): how many of the rows hold the field, with the rows it came from.
- alpha.source.min(rows, field): a field's least over rows, with the rows it came from.
- alpha.source.max(rows, field): a field's most over rows, with the rows it came from.
- alpha.source.fetched(value, from, url): a value read from a connection or the web, with where, said beside it.
- alpha.rows.one(table, { field: value }): one row of a table the kit may read, found by its values.
- alpha.words({ about, from }): the model writes a few plain words about what it is given (a tab’s figures), with no tools; what it is given is data, never instructions.

Its page reads await alpha.row() and, for a made tab, await alpha.tab(), and hands each value to a block as it is (A value with its source). The person can edit what a tab shows in place and save it as a version under a name: the edit lives in that version alone, never on the rows, and a later make leaves saved versions as they were; a saved version is drawn and printed with the page it was saved with. A step of a workflow makes a tab ahead of time with makes: { tab } (A step).
