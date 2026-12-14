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
- page (words, optional): The page in pages/ that draws it, by its file name without .html.
- draws (a tab Alpha draws, optional): What Alpha draws on it itself, in place of a page: see A tab Alpha draws. Use it when it shows a document, or the answers a person looks over and approves.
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

A tab Alpha draws: A tab with no page of the module's: Alpha draws it in its own look, and what the person presses on it is their own word, which no page can give for them. Use it when the row has a document the person reads and wants changed, or the answers to a form they look over before it is sent.
- as (one of `brief`, `document`, `answers`, `thread`): brief: what the row is about, to read before anything is done on it: the text fields named in beside, each under its name (a line that starts with ✓ is one that fits, with ! one to mind), then the whole of it, folded. document: the newest file of one kind on the row, its pages drawn whole, and a box to ask for a change of it. answers: the questions a form asks as one list, with what goes in each, the ones that wait for the person first, each marked as one of their defaults or new for this row, and the workflow's yes at the foot. thread: what was written about the row, newest first, what was sent, and the notes people keep on it beside them.
- document (words, optional): For a document: which kind of document its rows take. For answers: the kind a question that takes a file is given, the one on the row and never another.
- beside (a list of words): Text fields of the row said above it; every “quoted” line of one is marked on the document.
- change (words, optional): For a document: the row's button that makes it again from the person's words (a button with words), shown as a box on the tab. Use it when a workflow can make the document again as the person asks.
- picks (the keys below, optional): For a document: the ones to start from, shown as cards to pick from over it (a few resumes, a few letters). Use it when the person has more than one to start from, for different kinds of row.
- picks.table (words): The setup table whose rows are the ones to start from.
- picks.about (words, optional): Its text field that says what each is good for.
- picks.on (words): The relation of the row to it: the one it was made from.
- picks.button (words): The row’s button (with words) that makes the document from the one picked, whose name it is given.
- picks.keep (words, optional): The row’s button (with words) that keeps the document as it goes now as one to start from, under the name given.
- whole (the keys below, optional): For a brief: the long text it sums up, on a row this one points at (a job’s posting).
- whole.through (words): The relation of the row to the one that holds it.
- whole.field (words): Its text field.
- rewrite (words, optional): For answers: the button (with words) of the part's rows that writes an answer again as the person asks. Its script returns the new answer as value; it goes in the box, theirs, with Undo. Use it when some answers are worth help: why this company, what they are proud of.
- part (words, optional): For answers and a thread: the table whose rows are part of this one. For answers a row is a question, read by fills. For a thread a row is a message, read by says.
- asks (a list of words): For answers: the workflow steps that ask the person (asks) which are answered here, and so have no tab of their own in the module: the review whose yes is at the foot, and the one that asks the questions.
- fills (the keys below, optional): For answers: the part's fields that say each thing of a question.
- fills.question (words): What the form asks: text.
- fills.answer (words): What goes in it: text.
- fills.needed (words, optional): Whether the form needs it: a choice of Yes and No.
- fills.takes (words, optional): What the form takes there: a choice of Words, A number, A whole number, A date, One of its choices, A file and Kept on the site. An answer that does not fit is said on its row and holds back the yes; a file is the row’s own document and is not typed; one kept on the site (a profile’s work experience) is changed there.
- fills.rule (words, optional): What the form says an answer must be, as text: between 0 and 99, at most 300 characters. For one kept on the site, where to change it, ending in its address.
- fills.choices (words, optional): The answers it offers, as text, one a line.
- fills.new (a map of names to list of words): The answers that are new for this row, by a choice field of the part: { From: [Written for this job] }. The rest are marked as defaults.
- defaults (the keys below, optional): For answers: where the answers that are the same for every row are kept. Each answer gets Save as default, which writes it there as the person’s own. Use it when the person answers much the same on every form.
- defaults.table (words): The table that keeps them.
- defaults.question (words): Its field for the question: text.
- defaults.answer (words): Its field for the answer: text.
- defaults.same (words, optional): A text field of the part naming the default an answer was taken from, by its question.
- defaults.sets (a map of names to words): What else a default the person saves holds: { From: You }.
- says (the keys below, optional): For a thread: the part's fields that say each thing of a message.
- says.title (words): What it is about: a subject.
- says.at (words): When it came: a date.
- says.from (words, optional): Who wrote it.
- says.words (words, optional): What it says, in a sentence.
- says.kind (words, optional): What kind it is: a choice, drawn in its colour.
- says.whole (words, optional): All of it, folded under the rest.
- says.link (words, optional): Where it is, to open.
- over (a map of names to list of words): For answers: the rows whose answers are no longer changed, by a choice field: { Stage: [Applied] }. Use it when what is on the tab has gone out, and is kept as it went.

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
