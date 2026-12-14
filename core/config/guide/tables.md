<!-- Made from kit-sdk by pnpm kit-api: never edited by hand. -->
Tables and fields: tables, fields and their kinds, summaries, setup tables and their rows, and rows that are people.

A table: Rows of one kind of thing the module keeps, with their fields: a real table in the world, each value with where it came from. Use it when the module keeps many of one kind of thing (jobs, invoices, suppliers). One kind of thing is one table, never a table per month or per person; a list of the same table answers that.
- name (words): What the person calls it: plural, as the rail says it (Invoices).
- about (words, optional): One sentence on what a row of it is. Read by the model before it queries the table.
- setup (true or false, optional): What the module's workflows read (its sources, goals, rules), shown under Setup rather than as a tab of the module. Use it when the rows configure the work rather than being the work: the suppliers to watch, the targets, the lines it checks.
- tab (true or false, optional): A part or a setup table kept as a tab of the module too, every row of it; the person's choice stands. Use it when the person will want to scan those rows on their own as well.
- added_on (words, optional): The word the person answers on a card (Add) before Alpha adds a row: never written on a hunch. Use it when a row should be looked at and shown to the person before it exists (a new source to read).
- fields (a list of fields): Its fields: see A field.
- documents (a list of words, optional): The kinds of document its rows take, filed on a row (a deal's teaser, CIM, NDA). Use it when rows carry documents the person or a script files on them, and it matters which kind each is.
- opens (one of `beside`, `page`, optional): Where a row opens on a click: beside the table (left out), or page, its own page, on the first of its tabs. Use it when the work on a row is done on its tabs, and the table is the way to it.
- head (a list of words, optional): The fields said in a line under a row's name on its own page, in order: where it stands, then what is looked at most. Use it when its rows open as their own page, and a few values should show whichever tab is open.
- moves (a list of row's moves, optional): Changes of a row in one press: see A row's move. Use it when the person moves rows on by hand, the same few ways each time.
- flow (the keys below, optional): A row’s own page as a flow of steps, one at a time, with Next and Back, in place of its tabs, while the work on it is the person’s to go through. Use it when they go through a row the same way every time: read what it is, settle its document, answer, send.
- flow.steps (a list of words): The tabs that are its steps, by key, in order. Sending it is the last step, drawn by Alpha, where a tab of answers has a yes.
- flow.while (a map of names to list of words): The rows it is for, by choice field: { Stage: [Questions, Review] }. Any other row shows its tabs.
- flow.no (words, optional): The move offered on the first step, for a row they will not go on with: Skip.
- yours (a map of names to list of words, optional): The rows that wait for the person, by choice field, in the order they are gone through: { Stage: [Questions, Review] }. A row’s own page then goes from one of them to the next. Use it when the person works down the rows that wait for them.
- text (a table written as text, optional): A setup table written as text: see A table written as text. Use it when the person should state its rows as lines in their own words.
- people (Rows that are people, or Rows that are exchanges, optional): How its rows name people: see Rows that are people, and Rows that are exchanges. Use it when its rows are people, or exchanges with people, that People should gather.
- view (the keys below, optional): How All first opens, until a person picks a layout of their own; a saved list opens in its own (its kind): a layout (kind) and the keys only it reads (by, until, group, measure; see A list). Use it when its rows are best seen one way first: a board by stage, a calendar by date, a map.
- view.kind (one of `table`, `board`, `list`, `gallery`, `calendar`, `chart`, `form`, `map`): Its layout: see The layouts, under A list.
- views (a list of the keys below): Saved lists by field name: each a name, whether the table opens on it, the question it answers, then the keys of A list. Use it when people will ask the same question of the table again and again (Overdue, This week, Mine).
- views[].name (words): What the list is called.
- views[].kind (one of `table`, `board`, `list`, `gallery`, `calendar`, `chart`, `form`, `map`, optional): Its layout.
- views[].default (true or false, optional): The table opens on it.
- views[].about (words, optional): The question the list answers.

A field: One column of a table, of one kind, with one sentence on what it means. Use it when a table keeps one more fact about each row. A passing fact about one row is a memory about that row instead; a figure the module filters, sums or acts on is a field.
- name (words): What the person calls it, as the column says it.
- kind (one of `text`, `number`, `money`, `date`, `choice`, `relation`, `person`, `file`, `link`, `email`, `phone`, `notes`, `summary`): What it holds: one of the field kinds below.
- choices (a list of words, optional): A choice's words, in the order the person meets them.
- tones (a map of names to one of `good`, `warn`, `bad`, `accent`, optional): A colour for some of the choices: good, warn, bad or accent, by choice. Use it when a choice is a state the person should notice at a glance (Overdue as bad, Paid as good).
- default (words, optional): The choice a new row takes when it gives none (★), one of its choices. Use it when most new rows start in one state (New, Open).
- relates_to (words, optional): A relation's table: the table its rows link to.
- many (true or false, optional): A relation that holds a list of rows, or a choice that holds several (tags). Use it when one row can link to several (a job with several plumbers), or carry several tags at once.
- summary (a summary, optional): A summary field's sum: see A summary.
- per (one of `person`, `company`, optional): On a person field: its table holds one row per person (or company). A second row for the same one is refused, and a merge of two people folds their rows into one. Use it when a table is one row for each person or company (a client file, a supplier card) rather than one row per event.
- part_of (true or false, optional): On a relation to one row: its rows are part of that row, shown there, removed and brought back with it, never empty, and no tab of their own. Use it when its rows mean nothing without the row they belong to: an invoice's lines, a deal's documents.
- indexed (true or false, optional): An index on it, so lists filtered on it stay quick. Use it when a large table is filtered on it often.
- sensitive (true or false, optional): Its values never reach a journal line: "(kept out)" there instead. Use it when it holds what should not sit in a history: a bank account, a tax number, a health detail.
- auto (true or false, optional): Set by the module's workflows and its rows' moves alone (a choice): the person reads it and cannot type over it, and a board by it is not dragged. Use it when it says where the work on the row stands, and a hand setting it would say what is not so (a stage only the work itself reaches).
- kept (true or false, optional): Kept by the module's scripts for their own use: never shown in a list, a row's panel, its page or a form, and never typed into; its scripts read and write it as any field. Use it when a script must remember something about each row between runs that means nothing to a person (what a row held when it last looked).
- key (words, optional): The kit's lasting name for the field, by which scripts and updates find it whatever the person renames it to; its name when left out. Always, in a kit: scripts read fields by key, so a person's rename breaks nothing (rule M5).
- about (words, optional): One sentence on what the field means: its unit, where it comes from, what empty means. Read by the model before it queries the table.

The field kinds:
- text: Words: a name, a reference, a line. Use it when the value is words that are not one of a fixed few (a choice), an address (email, link) or a long note (notes).
- number: A number; its unit is said in the field's about. Use it when it is counted or measured and is not money: hours, miles, items, a percentage.
- money: An amount with its currency. Use it when it is money: never a number for an amount.
- date: A day, or a day and a time. Use it when it is when something happens or happened.
- choice: One of a fixed list of words, or several of them as tags (many). Use it when the value is one of a few states or kinds the person picks from: a stage, a status, a type.
- relation: A link to a row of another table, or several (many). Use it when the value is something the firm keeps rows of: an invoice's supplier, a job's customer. Never a name typed again as text.
- person: One of the firm's people (People): by their id, an address or a name only one has. Use it when the value is someone the firm deals with or works with, so their page gathers it.
- file: A document filed in Alpha, by its hash. Use it when each row carries one document of its own (a signed form). Rows that take several kinds of document say so in the table's documents.
- link: A web address. Use it when the value is a page on the web: a listing, a profile, a portal.
- email: An email address. Use it when the value is an address to write to.
- phone: A phone number. Use it when the value is a number to call.
- notes: A row's free notes, in Markdown, a person or a row mentioned as a link ([@Ann](person:p_1), [Acme](row:r_1)); one a table, shown on the row, not in lists. Use it when people write about a row in their own words over time.
- summary: Worked out from the rows of another table that point at this one; never written. See A summary. Use it when a row should show a figure about the rows linked to it.

A summary: A field worked out from the rows of another table that point at this row: how many there are, or a field of theirs summed, its least, its most or its latest, where one condition holds. Worked out when read, never written. Use it when a row should show a figure about the rows linked to it (a customer's open jobs, a supplier's total this year) that would otherwise be counted by hand.
- of (words): The table whose rows it sums up: rows that point at this row.
- through (words, optional): The field of that table that points at this row; left out, its one relation to this table. Use it when that table has more than one relation to this one.
- op (one of `count`, `sum`, `min`, `max`, `latest`): What it does with those rows: count them, or take the sum, the least (min), the most (max) or the latest of a field.
- field (words, optional): The field it takes the sum, least, most or latest of; a count needs none.
- by (words, optional): The date that says which row is the latest; left out, the row added last. Use it when op is latest and the rows carry a date of their own (an invoice date, a visit).
- where (the keys below, optional): One condition the rows must meet to be counted. Use it when only some of the rows count: the open jobs, the unpaid invoices.
- where.field (words): The field of those rows the condition reads.
- where.op (one of `is`, `is_not`, `contains`, `not_contains`, `starts`, `ends`, `eq`, `ne`, `gt`, `lt`, `between`, `before`, `after`, `in`, `all_of`, `none_of`, `empty`, `not_empty`): How it compares, in the words of a list's filter: is, is_not, contains, gt, lt, between, before, after, in, empty, not_empty and the rest; none relative to today.
- where.value (words, or a number, optional): What it compares with.
- where.value2 (words, or a number, optional): The other end of a between.
- where.values (a list of words, optional): The choices an in, all_of or none_of takes.

A row's move: A change the person makes to a row in one press, from its right-click, its ⋮ and its panel: the values are theirs, at once, with Undo. Unlike a row's button, no workflow runs; one that starts on the state it leaves does. Use it when the person says the same thing of a row again and again (Add to shortlist, Skip), and opening the row to pick a value is a step too many.
- name (words): What the line in its menu says: Remove from shortlist.
- sets (a map of names to words): The values it leaves on the row, by choice field: { Status: Not for me }.
- when (a map of names to list of words, optional): The rows it is offered on: those whose field holds one of these choices; left out, every row. Use it when it only makes sense on some rows (Remove from shortlist on one that is Shortlisted).
- why (the keys below, optional): Asks why as it is pressed, and turns the answer into a line of that table, shown with what it would change before it is saved. Use it when the move says a row was a wrong pick (Not for me), so the next ones can be better.
- why.lines (words): The table of lines that ranks the rows (its text: ranks).
- why.reasons (a list of words): The reasons offered to press, in their words: Pays too little. Their own words are always taken.

A setup row: A row the kit ships in one of its setup tables (setup.yaml, by table name): its values, or in a table written as text, a line with the kit's reading of it. A line with no reading is judged by Alpha, or waits to be read. On an update, a line the firm never changed takes the kit's new words; one it changed stays, the kit's new wording offered beside it. Use it when the module needs rows to start from: the sources it reads, the targets it measures, the checks it makes.
- key (words): Its lasting name, by which an update finds it.
- values (a map of names to any value): Its values by field name; for a line, the kit's own reading of it (the measured field, the test and the value).
- assumed (a map of names to words, optional): The values the kit only assumes, each with what the assumption rests on, so they show as assumed until the person says. Use it when a value is a fair guess for most firms but not known for this one (a thesis's financing).
- line (words, optional): In a table written as text: the line's own words.
- under (words, optional): The heading the line sits under.
- suggested (true or false, optional): A line the kit only suggests, shown for the person to keep or drop. Use it when the line suits many firms but should be the person's choice.
- off (true or false, optional): Starts switched off on its row, so a workflow that reads its table row by row passes it by until the person switches it on. Only a new row starts off: an update never changes a row's switch. Use it when the firm follows a source that should not be read yet: one that turns readers away, one waiting on its own search.

Rows that are people: How a table whose every row is a person (a contact card, a connection) names them, by its fields' names, so they join People. Use it when the table is a list of people the firm knows.
- each (`person`): Each row is a person.
- name (words, optional): The field holding their name; left out, their name comes from wherever else they are known.
- emails (words, optional): The field holding their email addresses.
- phones (words, optional): The field holding their phone numbers.
- profile (words, optional): The field holding their profile on the web.
- company (words, optional): The field holding where they work.
- title (words, optional): The field holding their job title.
- you (the keys below, optional): Which row is the person's own card: its field holds this value.
- you.field (words): The field.
- you.is (words): The value that marks the person themselves.

Rows that are exchanges: How a table whose every row is an exchange with people (a message, a meeting) names them, by its fields' names; its fields hold addresses as a message writes them: Name <address>. Use it when the table is mail, meetings or calls with people, so each person's page shows them.
- each (`exchange`): Each row is an exchange with people.
- channel (words): What kind: mail, meeting.
- at (words): The field holding when it happened.
- from (words, optional): The field holding who wrote it.
- to (a list of words, optional): The fields holding whom it went to.
- with (a list of words, optional): The fields holding everyone at it: a meeting's attendees.
- sent (the keys below, optional): Which rows are the person's own: its field holds this value.
- sent.field (words): The field.
- sent.is (words): The value that marks one the person sent.
- by (words, optional): The field holding who started it: a meeting's organiser.
- about (words, optional): The field holding what it was about: a subject, a title.
- you (words, optional): The field holding the person's own address in it.
