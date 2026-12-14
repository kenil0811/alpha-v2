# The kit format

Made from kit-sdk's own words by `pnpm kit-api`; never edited by hand. Each part of a kit says here what it is and when to use it, and each key what it holds. The same words are the guide topics every agent in Alpha reads before it writes that part (`core/config/guide/`), and `pnpm check` refuses a part without them. The calls a script may make are in `docs/kit-api.md`.

## At a glance

| Part | What it is | Guide topic |
| --- | --- | --- |
| module.yaml | A module's heart: its name and version, what it is for, its tables, its tabs, the sites its scripts read and what it reads of other modules. | module |
| What happens | The story of a module's work, as its Setup shows it first: from what starts it to where it ends, who does each step, and how many rows are there now. | module |
| A table | Rows of one kind of thing the module keeps, with their fields: a real table in the world, each value with where it came from. | tables |
| A field | One column of a table, of one kind, with one sentence on what it means. | tables |
| A summary | A field worked out from the rows of another table that point at this row: how many there are, or a field of theirs summed, its least, its most or its latest, where one condition holds. | tables |
| A row's move | A change the person makes to a row in one press, from its right-click, its ⋮ and its panel: the values are theirs, at once, with Undo. | tables |
| A setup row | A row the kit ships in one of its setup tables (setup.yaml, by table name): its values, or in a table written as text, a line with the kit's reading of it. | tables |
| Rows that are people | How a table whose every row is a person (a contact card, a connection) names them, by its fields' names, so they join People. | tables |
| Rows that are exchanges | How a table whose every row is an exchange with people (a message, a meeting) names them, by its fields' names; its fields hold addresses as a message writes them: Name <address>. | tables |
| A list | A saved way of looking at a table, shared by everyone: which rows (filters, search), in what order (sorts), which columns, grouped how, with totals and colours, and a layout. | views |
| A page | pages/<name>.html: a head that says what kind of page it is, and a script that calls alpha.page(async () => [ ...blocks ]), reading the module's own rows. | pages |
| A value | What a block draws: a number, words, a date ('2026-10-20', drawn as 20 Oct), money, or a value with its source. | pages |
| A value with its source | A value that knows where it came from: a made tab's value as alpha.tab() gives it, or one row's field as { value, source: { table, row, field } }. | pages |
| Money | An amount with its currency, as a money field holds it. | pages |
| What a click opens | Rows the window opens beside the page on a click: { table, rows } for a list of them, { table, row } for one, with field when the value drawn is that row's field. | pages |
| A change | How much a figure moved, and against what: drawn as +12% on last month, good or bad by which way is better. | pages |
| The heading block | A title over the blocks after it, kept with the next block on paper; level 1 is the page's own title. | pages |
| The text block | A paragraph of words; a bare string is one too. | pages |
| The stat block | One figure with its label, as stats draws each. | pages |
| The stats block | A row of figures, each a label, a value, what it is out of, how it moved and a tone: label, value, unit, of, change, tone, note, open. | pages |
| The chart block | Bars, lines or both over the same rows, with Chart or Table beside it; a value with its source opens it from its bar or point, and bars of two or more series also stand in 3D. | pages |
| The table block | Rows and columns of values, numbers to the right, rows past five folded under All N. | pages |
| The list block | Lines of words, each with a tone and what a click opens. | pages |
| The card block | A few words in a box of their own. | pages |
| The section block | One card holding a part of the page: its name in its head, its blocks inside. | pages |
| The grid block | Blocks side by side, one under another on a narrow window. | pages |
| The button block | A button that asks Alpha in the person's words (says), or on a row's tab runs the row's own button (runs); drawn on a look, never pressed then, and left off paper. | pages |
| The form block | On a row's tab: boxes for some of the row's fields, set as the person on Save through the window's own door (a choice picked from its choices); with adds, a new row of a table that links to it. | pages |
| The pairs block | Rows of a label and its value, as a statement reads. | pages |
| The bars block | A few items side by side, each a bar as tall as its share of the largest. | pages |
| The callout block | A paragraph or a few, set apart with a rule at their left. | pages |
| The flow block | The steps of a piece of work in order, each a tile marked as following the last. | pages |
| A tab | A page drawn on each row of a table, beside the row's own fields: from the row and what links to it, or from what its maker made for the row, which the person can edit in place and save as a version. | tabs |
| A tab Alpha draws | A tab with no page of the module's: Alpha draws it in its own look, and what the person presses on it is their own word, which no page can give for them. | tabs |
| A component | components/<name>.js: one kind of block of its own, registered with alphaKit.component('<name>', (data, kit) => node) and used in a page as any block is ({ <name>: data }). | components |
| A workflow | A module's standing work: workflows/<name>.md, its front matter saying when it starts, the steps it runs in order and what it may touch and send, and its body the brief, what it is for in plain words. | workflows |
| A step | One stage of a workflow: what it does in a few sentences, what does it (a script, a tab it makes, or an agent it wakes, whose script, when it has one, only looks), the list it works through, the lines it decides by and its outcomes. | workflows |
| An outcome | What can happen to a row at a step: its name, a sentence on what it does, and the values it leaves on the row. | workflows |
| On a clock | A time the work needs, in the firm's own time zone. | workflows |
| On a pattern | A time no simple clock says: every 15 minutes, the last Friday of each month. | workflows |
| When a row changes | A row added or changed in a table, by anyone: the run is handed what changed. | workflows |
| When a row becomes a state | A row of a table reaching a value of one of its choice fields, whoever set it, a run or a person: each run is handed every row that became it since the last run, oldest first, as alpha.input.rows, and a row that leaves the state and comes back is handed again. | workflows |
| When a document is filed | A document filed and read (an export dropped in, a file placed on a row): the run gets alpha.input.filed, each with its file, name, kind and rows. | workflows |
| A row's button | A button on each row of a table (in its ⋮ and its panel), pressed by a person: the run gets that row as alpha.input.row ({ id, table }). | workflows |
| A script | scripts/<name>/run.js, with what it reads beside it: plain JavaScript, `export default async (alpha) => { … return { words } }`, run in a sandbox with no network, handed one object, `alpha`, whose every call goes to the core. | scripts |
| A table written as text | A setup table the person writes as lines under the module's headings, each line read into one row, so the module's scripts read rows as before. | rules |
| rules.yaml | A kit's own lines (kit API 4), beside module.yaml for the module and in an agent's folder for that agent. | rules |
| A boundary | One of the kit's lines in rules.yaml: Never or Ask first, for what code can match of a call (what it does, through what, to whom, which sites, tables and fields, and whether on its own). | rules |
| A How to work line | One of the kit's lines in rules.yaml: how the work is done, in words Alpha follows in that place. | rules |
| A test | tests/<name>.yaml: one case `pnpm kit test` runs in a world of its own: a workflow or a script, the made-up rows it starts from, the pages and connection reads it meets, the model's recorded answers, and the rows it should leave. | tests |
| A source | Another kit's or module's tables the module's fields relate to, its scripts read or its workflows run on, or a connector its scripts read through (connections.list and connections.read). | sources |
| An agent | One of the team a kit carries, in agents/<key>/: AGENT.md with its name, title, description and model on top and its instructions below, beside skills/, files/, automations/ (its routines, on a clock: An agent's routine) and rules.yaml (its own lines). | agents |
| An agent's routine | Work an agent does by itself on a clock: agents/<key>/automations/<name>.md, its front matter saying when, what it runs and what it may touch, and its body the brief. | agents |

## A module

Guide topic `module`: module.yaml and a module's folder, and where each part lives.

### A module's folder

| | What it is |
| --- | --- |
| `module.yaml` | What the module is, its tables, tabs and sources (A module). |
| `setup.yaml` | Rows the kit ships in its setup tables, by table (A setup row). |
| `rules.yaml` | The kit's own boundaries and How to work lines (rules.yaml). |
| `NOTES.md` | What the module is for, what it does and what the next person changing it should know. |
| `pages/<name>.html` | Its pages, tabs and record pages (A page). |
| `components/<name>.js` | Blocks of its own, where no block fits (A component). |
| `scripts/<name>/run.js` | Its code, with what it reads beside it (A script). |
| `skills/<name>/SKILL.md` | How-tos for whoever works in the module: name and description on top, steps below, never code. |
| `workflows/<name>.md` | Its standing work, each with its steps and its brief (A workflow). |
| `agents/<key>/` | An agent it carries (An agent). |
| `tests/<name>.yaml` | Its tests (A test). |
| `files/` | Files its scripts read: a list, a template. |

### module.yaml

A module's heart: its name and version, what it is for, its tables, its tabs, the sites its scripts read and what it reads of other modules. A kit is a module with no person's rows; a module made in Alpha has one too, written by the core.

**Always: a module is a folder with module.yaml in it.**

| Key | Holds | What it is |
| --- | --- | --- |
| `name` | words | The kit's lasting name, by which updates and other kits find it. |
| `version` | words | Its version, as 1.2.3: an update installs only a newer one. |
| `api` | a number, optional | The kit API it was written for; this core says which it serves. |
| `uses` | a list of sources | What it reads through: see A source. *Use it when the module's work reads rows another module keeps, or a system the firm already runs.* |
| `maintainer` | the keys below, optional | Whose kit it is to keep; left out, the firm's own. *Use it when someone outside the firm keeps the kit and should hear of the firm's changes to it.* |
| `maintainer.name` | words | Who keeps it. |
| `maintainer.address` | words | Where changes the firm makes are reported. |
| `managed` | true or false, optional | Changed only by a newer pack signed by Kenil's key (rule M1); counts only from a signed pack. *Use it when the firm relies on it working exactly as shipped and should not change it.* |
| `core` | true or false, optional | Alpha's own kit: installed and kept up to date by the core, never uninstalled; its workflows can still be paused. *Use it when it is Alpha's own kit, shipped in core/kits/.* |
| `people` | true or false, optional | The module People and Organizations live in, as its tabs. *Use it when it is the one kit that is the firm's People.* |
| `hidden` | true or false, optional | Kept off the rail for everyone; it opens from its link and from search (⌘K). *Use it when the module only serves others (a list another module reads) and nobody works in it directly.* |
| `story` | What happens, optional | What happens in it, step by step, as its Setup tells it: see What happens. *Use it when it has workflows: the person should follow what happens without reading each one.* |
| `title` | words, optional | The module's name as the person sees it, when it differs from the kit's lasting name. *Use it when the name the firm reads should not be the kit's key.* |
| `history` | the keys below, optional | What changed between versions, so an update renames in place and leaves a removal removed. *Use it when a newer version renames or stops using a field.* |
| `history.renamed` | a list of the keys below | Fields renamed, so an update renames in place and keeps their rows. |
| `history.renamed[].from` | words | The field's key before. |
| `history.renamed[].to` | words | Its name now. |
| `history.renamed[].in` | words | The version that renamed it. |
| `history.renamed[].table` | words, optional | Its table; left out, any of the kit's. |
| `history.removed` | a list of the keys below | Fields the kit no longer uses: hidden on update, their rows kept. |
| `history.removed[].key` | words | The field's key. |
| `history.removed[].in` | words | The version that stopped using it. |
| `history.removed[].table` | words, optional | Its table. |
| `history.lists` | a list of the keys below | Lists (views) renamed or replaced by another, so an update keeps each in the place the person gave it among the lists. |
| `history.lists[].from` | words | The list's name before. |
| `history.lists[].to` | words | Its name now. |
| `history.lists[].in` | words | The version that renamed it. |
| `history.lists[].table` | words | Its table. |
| `description` | words, optional | One line on the kit, for the kit directory. |
| `business_case` | the keys below, optional | What the module is for: who it is for, what it keeps track of, and the decisions it serves. Read by Alpha before anything in it, shown at the top of Setup. *Always: Alpha writes one before a module's first table.* |
| `business_case.for` | words | Who it is for. |
| `business_case.keeps` | words | What it keeps track of. |
| `business_case.decides` | words | The decisions it serves. |
| `within` | words, optional | The module it sits inside, by name, in the rail. *Use it when it is one part of a larger piece of work the firm keeps as one module.* |
| `tables` | a list of tables | Its tables: see A table. |
| `network` | a list of words | The sites its scripts may read with no card, by host (example.com covers its subdomains). *Use it when its scripts read known sites: a supplier portal, a public register.* |
| `tabs` | a list of tabs | Tabs on its tables' rows (kit API 6): see A tab. Listed here, beside the tables, which the core writes back on every change. *Use it when a row needs a page of its own beside its fields.* |

### What happens

The story of a module's work, as its Setup shows it first: from what starts it to where it ends, who does each step, and how many rows are there now. The workflows themselves are one press away. Left out, Alpha tells it from the workflows as they are written.

**Use it when** a module has workflows. Say it from the side of the row they follow (an application, an invoice): never a button, a tidying or a check nobody would miss.

| Key | Holds | What it is |
| --- | --- | --- |
| `title` | words | What it tells, in a line: What happens to an application. |
| `steps` | a list of the keys below | Its steps in order, seven at the most where that says it: a step is what a person would call one, not a step of a workflow. |
| `steps[].name` | words | What happens, or what the person does, in a few plain words: Gets it ready; Check it and approve. |
| `steps[].you` | true or false | The person does this one; left out, Alpha does. Theirs stand out. |
| `steps[].when` | words, optional | When, in a few light words after who does it: always; every 2 hours; only if a form asks something new. |
| `steps[].says` | words, optional | What it does, in a sentence or two, shown once the step is opened. |
| `steps[].does` | a list of words | The workflows that do it, by name, for whether it is on, when it last ran and what stopped; where one workflow does several of these, its step too, Find jobs: Filter, so the one at work is lit. |
| `steps[].change` | a list of words | The tables of the module the person changes it by: their resumes, their rules. |
| `steps[].now` | the keys below, optional | How many rows are at it now. |
| `steps[].now.table` | words | The table its rows are in. |
| `steps[].now.where` | a map of names to list of words | The rows at this step, by choice field: { Stage: [Review] }. |
| `steps[].now.says` | words | How their number is said, {n} in it: {n} waiting. |

## Tables and fields

Guide topic `tables`: tables, fields and their kinds, summaries, setup tables and their rows, and rows that are people.

### A table

Rows of one kind of thing the module keeps, with their fields: a real table in the world, each value with where it came from.

**Use it when** the module keeps many of one kind of thing (jobs, invoices, suppliers). One kind of thing is one table, never a table per month or per person; a list of the same table answers that.

| Key | Holds | What it is |
| --- | --- | --- |
| `name` | words | What the person calls it: plural, as the rail says it (Invoices). |
| `about` | words, optional | One sentence on what a row of it is. Read by the model before it queries the table. |
| `setup` | true or false, optional | What the module's workflows read (its sources, goals, rules), shown under Setup rather than as a tab of the module. *Use it when the rows configure the work rather than being the work: the suppliers to watch, the targets, the lines it checks.* |
| `tab` | true or false, optional | A part or a setup table kept as a tab of the module too, every row of it; the person's choice stands. *Use it when the person will want to scan those rows on their own as well.* |
| `added_on` | words, optional | The word the person answers on a card (Add) before Alpha adds a row: never written on a hunch. *Use it when a row should be looked at and shown to the person before it exists (a new source to read).* |
| `fields` | a list of fields | Its fields: see A field. |
| `documents` | a list of words, optional | The kinds of document its rows take, filed on a row (a deal's teaser, CIM, NDA). *Use it when rows carry documents the person or a script files on them, and it matters which kind each is.* |
| `opens` | one of `beside`, `page`, optional | Where a row opens on a click: beside the table (left out), or page, its own page, on the first of its tabs. *Use it when the work on a row is done on its tabs, and the table is the way to it.* |
| `head` | a list of words, optional | The fields said in a line under a row's name on its own page, in order: where it stands, then what is looked at most. *Use it when its rows open as their own page, and a few values should show whichever tab is open.* |
| `moves` | a list of row's moves, optional | Changes of a row in one press: see A row's move. *Use it when the person moves rows on by hand, the same few ways each time.* |
| `flow` | the keys below, optional | A row’s own page as a flow of steps, one at a time, with Next and Back, in place of its tabs, while the work on it is the person’s to go through. *Use it when they go through a row the same way every time: read what it is, settle its document, answer, send.* |
| `flow.steps` | a list of words | The tabs that are its steps, by key, in order. Sending it is the last step, drawn by Alpha, where a tab of answers has a yes. |
| `flow.while` | a map of names to list of words | The rows it is for, by choice field: { Stage: [Questions, Review] }. Any other row shows its tabs. |
| `flow.no` | words, optional | The move offered on the first step, for a row they will not go on with: Skip. |
| `yours` | a map of names to list of words, optional | The rows that wait for the person, by choice field, in the order they are gone through: { Stage: [Questions, Review] }. A row’s own page then goes from one of them to the next. *Use it when the person works down the rows that wait for them.* |
| `text` | a table written as text, optional | A setup table written as text: see A table written as text. *Use it when the person should state its rows as lines in their own words.* |
| `people` | Rows that are people, or Rows that are exchanges, optional | How its rows name people: see Rows that are people, and Rows that are exchanges. *Use it when its rows are people, or exchanges with people, that People should gather.* |
| `view` | the keys below, optional | How All first opens, until a person picks a layout of their own; a saved list opens in its own (its kind): a layout (kind) and the keys only it reads (by, until, group, measure; see A list). *Use it when its rows are best seen one way first: a board by stage, a calendar by date, a map.* |
| `view.kind` | one of `table`, `board`, `list`, `gallery`, `calendar`, `chart`, `form`, `map` | Its layout: see The layouts, under A list. |
| `views` | a list of the keys below | Saved lists by field name: each a name, whether the table opens on it, the question it answers, then the keys of A list. *Use it when people will ask the same question of the table again and again (Overdue, This week, Mine).* |
| `views[].name` | words | What the list is called. |
| `views[].kind` | one of `table`, `board`, `list`, `gallery`, `calendar`, `chart`, `form`, `map`, optional | Its layout. |
| `views[].default` | true or false, optional | The table opens on it. |
| `views[].about` | words, optional | The question the list answers. |

### A field

One column of a table, of one kind, with one sentence on what it means.

**Use it when** a table keeps one more fact about each row. A passing fact about one row is a memory about that row instead; a figure the module filters, sums or acts on is a field.

| Key | Holds | What it is |
| --- | --- | --- |
| `name` | words | What the person calls it, as the column says it. |
| `kind` | one of `text`, `number`, `money`, `date`, `choice`, `relation`, `person`, `file`, `link`, `email`, `phone`, `notes`, `summary` | What it holds: one of the field kinds below. |
| `choices` | a list of words, optional | A choice's words, in the order the person meets them. |
| `tones` | a map of names to one of `good`, `warn`, `bad`, `accent`, optional | A colour for some of the choices: good, warn, bad or accent, by choice. *Use it when a choice is a state the person should notice at a glance (Overdue as bad, Paid as good).* |
| `default` | words, optional | The choice a new row takes when it gives none (★), one of its choices. *Use it when most new rows start in one state (New, Open).* |
| `relates_to` | words, optional | A relation's table: the table its rows link to. |
| `many` | true or false, optional | A relation that holds a list of rows, or a choice that holds several (tags). *Use it when one row can link to several (a job with several plumbers), or carry several tags at once.* |
| `summary` | a summary, optional | A summary field's sum: see A summary. |
| `per` | one of `person`, `company`, optional | On a person field: its table holds one row per person (or company). A second row for the same one is refused, and a merge of two people folds their rows into one. *Use it when a table is one row for each person or company (a client file, a supplier card) rather than one row per event.* |
| `part_of` | true or false, optional | On a relation to one row: its rows are part of that row, shown there, removed and brought back with it, never empty, and no tab of their own. *Use it when its rows mean nothing without the row they belong to: an invoice's lines, a deal's documents.* |
| `indexed` | true or false, optional | An index on it, so lists filtered on it stay quick. *Use it when a large table is filtered on it often.* |
| `sensitive` | true or false, optional | Its values never reach a journal line: "(kept out)" there instead. *Use it when it holds what should not sit in a history: a bank account, a tax number, a health detail.* |
| `auto` | true or false, optional | Set by the module's workflows and its rows' moves alone (a choice): the person reads it and cannot type over it, and a board by it is not dragged. *Use it when it says where the work on the row stands, and a hand setting it would say what is not so (a stage only the work itself reaches).* |
| `kept` | true or false, optional | Kept by the module's scripts for their own use: never shown in a list, a row's panel, its page or a form, and never typed into; its scripts read and write it as any field. *Use it when a script must remember something about each row between runs that means nothing to a person (what a row held when it last looked).* |
| `key` | words, optional | The kit's lasting name for the field, by which scripts and updates find it whatever the person renames it to; its name when left out. *Always, in a kit: scripts read fields by key, so a person's rename breaks nothing (rule M5).* |
| `about` | words, optional | One sentence on what the field means: its unit, where it comes from, what empty means. Read by the model before it queries the table. |

### The field kinds

| | What it is | Use it when |
| --- | --- | --- |
| `text` | Words: a name, a reference, a line. | the value is words that are not one of a fixed few (a choice), an address (email, link) or a long note (notes). |
| `number` | A number; its unit is said in the field's about. | it is counted or measured and is not money: hours, miles, items, a percentage. |
| `money` | An amount with its currency. | it is money: never a number for an amount. |
| `date` | A day, or a day and a time. | it is when something happens or happened. |
| `choice` | One of a fixed list of words, or several of them as tags (many). | the value is one of a few states or kinds the person picks from: a stage, a status, a type. |
| `relation` | A link to a row of another table, or several (many). | the value is something the firm keeps rows of: an invoice's supplier, a job's customer. Never a name typed again as text. |
| `person` | One of the firm's people (People): by their id, an address or a name only one has. | the value is someone the firm deals with or works with, so their page gathers it. |
| `file` | A document filed in Alpha, by its hash. | each row carries one document of its own (a signed form). Rows that take several kinds of document say so in the table's documents. |
| `link` | A web address. | the value is a page on the web: a listing, a profile, a portal. |
| `email` | An email address. | the value is an address to write to. |
| `phone` | A phone number. | the value is a number to call. |
| `notes` | A row's free notes, in Markdown, a person or a row mentioned as a link ([@Ann](person:p_1), [Acme](row:r_1)); one a table, shown on the row, not in lists. | people write about a row in their own words over time. |
| `summary` | Worked out from the rows of another table that point at this one; never written. See A summary. | a row should show a figure about the rows linked to it. |

### A summary

A field worked out from the rows of another table that point at this row: how many there are, or a field of theirs summed, its least, its most or its latest, where one condition holds. Worked out when read, never written.

**Use it when** a row should show a figure about the rows linked to it (a customer's open jobs, a supplier's total this year) that would otherwise be counted by hand.

| Key | Holds | What it is |
| --- | --- | --- |
| `of` | words | The table whose rows it sums up: rows that point at this row. |
| `through` | words, optional | The field of that table that points at this row; left out, its one relation to this table. *Use it when that table has more than one relation to this one.* |
| `op` | one of `count`, `sum`, `min`, `max`, `latest` | What it does with those rows: count them, or take the sum, the least (min), the most (max) or the latest of a field. |
| `field` | words, optional | The field it takes the sum, least, most or latest of; a count needs none. |
| `by` | words, optional | The date that says which row is the latest; left out, the row added last. *Use it when op is latest and the rows carry a date of their own (an invoice date, a visit).* |
| `where` | the keys below, optional | One condition the rows must meet to be counted. *Use it when only some of the rows count: the open jobs, the unpaid invoices.* |
| `where.field` | words | The field of those rows the condition reads. |
| `where.op` | one of `is`, `is_not`, `contains`, `not_contains`, `starts`, `ends`, `eq`, `ne`, `gt`, `lt`, `between`, `before`, `after`, `in`, `all_of`, `none_of`, `empty`, `not_empty` | How it compares, in the words of a list's filter: is, is_not, contains, gt, lt, between, before, after, in, empty, not_empty and the rest; none relative to today. |
| `where.value` | words, or a number, optional | What it compares with. |
| `where.value2` | words, or a number, optional | The other end of a between. |
| `where.values` | a list of words, optional | The choices an in, all_of or none_of takes. |

### A row's move

A change the person makes to a row in one press, from its right-click, its ⋮ and its panel: the values are theirs, at once, with Undo. Unlike a row's button, no workflow runs; one that starts on the state it leaves does.

**Use it when** the person says the same thing of a row again and again (Add to shortlist, Skip), and opening the row to pick a value is a step too many.

| Key | Holds | What it is |
| --- | --- | --- |
| `name` | words | What the line in its menu says: Remove from shortlist. |
| `sets` | a map of names to words | The values it leaves on the row, by choice field: { Status: Not for me }. |
| `when` | a map of names to list of words, optional | The rows it is offered on: those whose field holds one of these choices; left out, every row. *Use it when it only makes sense on some rows (Remove from shortlist on one that is Shortlisted).* |
| `why` | the keys below, optional | Asks why as it is pressed, and turns the answer into a line of that table, shown with what it would change before it is saved. *Use it when the move says a row was a wrong pick (Not for me), so the next ones can be better.* |
| `why.lines` | words | The table of lines that ranks the rows (its text: ranks). |
| `why.reasons` | a list of words | The reasons offered to press, in their words: Pays too little. Their own words are always taken. |

### A setup row

A row the kit ships in one of its setup tables (setup.yaml, by table name): its values, or in a table written as text, a line with the kit's reading of it. A line with no reading is judged by Alpha, or waits to be read. On an update, a line the firm never changed takes the kit's new words; one it changed stays, the kit's new wording offered beside it.

**Use it when** the module needs rows to start from: the sources it reads, the targets it measures, the checks it makes.

| Key | Holds | What it is |
| --- | --- | --- |
| `key` | words | Its lasting name, by which an update finds it. |
| `values` | a map of names to any value | Its values by field name; for a line, the kit's own reading of it (the measured field, the test and the value). |
| `assumed` | a map of names to words, optional | The values the kit only assumes, each with what the assumption rests on, so they show as assumed until the person says. *Use it when a value is a fair guess for most firms but not known for this one (a thesis's financing).* |
| `line` | words, optional | In a table written as text: the line's own words. |
| `under` | words, optional | The heading the line sits under. |
| `suggested` | true or false, optional | A line the kit only suggests, shown for the person to keep or drop. *Use it when the line suits many firms but should be the person's choice.* |
| `off` | true or false, optional | Starts switched off on its row, so a workflow that reads its table row by row passes it by until the person switches it on. Only a new row starts off: an update never changes a row's switch. *Use it when the firm follows a source that should not be read yet: one that turns readers away, one waiting on its own search.* |

### Rows that are people

How a table whose every row is a person (a contact card, a connection) names them, by its fields' names, so they join People.

**Use it when** the table is a list of people the firm knows.

| Key | Holds | What it is |
| --- | --- | --- |
| `each` | `person` | Each row is a person. |
| `name` | words, optional | The field holding their name; left out, their name comes from wherever else they are known. |
| `emails` | words, optional | The field holding their email addresses. |
| `phones` | words, optional | The field holding their phone numbers. |
| `profile` | words, optional | The field holding their profile on the web. |
| `company` | words, optional | The field holding where they work. |
| `title` | words, optional | The field holding their job title. |
| `you` | the keys below, optional | Which row is the person's own card: its field holds this value. |
| `you.field` | words | The field. |
| `you.is` | words | The value that marks the person themselves. |

### Rows that are exchanges

How a table whose every row is an exchange with people (a message, a meeting) names them, by its fields' names; its fields hold addresses as a message writes them: Name <address>.

**Use it when** the table is mail, meetings or calls with people, so each person's page shows them.

| Key | Holds | What it is |
| --- | --- | --- |
| `each` | `exchange` | Each row is an exchange with people. |
| `channel` | words | What kind: mail, meeting. |
| `at` | words | The field holding when it happened. |
| `from` | words, optional | The field holding who wrote it. |
| `to` | a list of words, optional | The fields holding whom it went to. |
| `with` | a list of words, optional | The fields holding everyone at it: a meeting's attendees. |
| `sent` | the keys below, optional | Which rows are the person's own: its field holds this value. |
| `sent.field` | words | The field. |
| `sent.is` | words | The value that marks one the person sent. |
| `by` | words, optional | The field holding who started it: a meeting's organiser. |
| `about` | words, optional | The field holding what it was about: a subject, a title. |
| `you` | words, optional | The field holding the person's own address in it. |

## Lists

Guide topic `views`: a table's saved lists, with their filters, sorts, groups, columns, totals, colours and layouts.

### A list

A saved way of looking at a table, shared by everyone: which rows (filters, search), in what order (sorts), which columns, grouped how, with totals and colours, and a layout. A list holds no rows of its own.

**Use it when** people ask the same question of a table again and again (Overdue, This week, By supplier). A list, never a second table: one kind of thing is one table.

| Key | Holds | What it is |
| --- | --- | --- |
| `kind` | one of `table`, `board`, `list`, `gallery`, `calendar`, `chart`, `form`, `map`, optional | How the table is drawn: one of the layouts below. Each person picks their own; a list a kit or an agent lays out draws it that way first. |
| `search` | words | Words every row it keeps holds somewhere. |
| `filters` | the keys below | Which rows it keeps. |
| `filters.match` | one of `all`, `any` | Whether a row meets every rule (all) or one (any). |
| `filters.rules` | a list of the keys below | Its rules. |
| `filters.rules[].field` | words | The field, by name. |
| `filters.rules[].op` | one of `is`, `is_not`, `contains`, `not_contains`, `starts`, `ends`, `eq`, `ne`, `gt`, `lt`, `between`, `before`, `after`, `today`, `this_week`, `next_days`, `in`, `all_of`, `none_of`, `empty`, `not_empty`, `me` | How it compares: one of the filters below. |
| `filters.rules[].value` | words, or a number, optional | What it compares with. |
| `filters.rules[].value2` | words, or a number, optional | The other end of a between. |
| `filters.rules[].values` | a list of words, optional | The choices of an in, all_of or none_of. |
| `sorts` | a list of the keys below | How its rows are ordered, the first sort first. |
| `sorts[].field` | words | The field, by name. |
| `sorts[].dir` | one of `asc`, `desc` | Up (asc) or down (desc). |
| `group` | words | The field rows are grouped by: a choice, text or a date; a board's columns, a chart's bars, a map's colours. |
| `folded` | a list of words | The choices whose columns a board folds away at its right, each a line with its count, until a person shows it: stages nobody works from there. |
| `by` | words | The date a calendar or a chart is laid on; a map's latitude, or its field of places ("35.2, -80.8"). |
| `until` | words | The date a calendar's item ends, for its week and day; a map's longitude. |
| `measure` | words | The number a chart adds up; left out, it counts rows. |
| `hidden` | a list of words | Fields it does not show. |
| `rows` | a list of words | Exactly these rows, by id; left out, every row its filters keep. |
| `away` | a list of words | Rows taken out of this list, by id. |
| `order` | a list of words | Its columns, in order, by field name. |
| `widths` | a map of names to numbers | Column widths in pixels, by field. |
| `frozen` | a number | How many columns stay at the left as it scrolls across. |
| `wrap` | a list of words | Fields whose words run onto more lines. |
| `overflow` | a list of words | Fields whose long words run on into the empty cells after them; any other is cut at its edge. |
| `totals` | a map of names to one of `sum`, `avg`, `min`, `max`, `count`, `empty`, `filled`, `unique`, `earliest`, `latest` | A total under a column, by field: sum, avg, min, max, count, empty, filled, unique, earliest or latest. |
| `colours` | the keys below | How its rows are coloured. |
| `colours.tint` | words | A choice whose colours tint its rows. |
| `colours.when` | a list of the keys below | Rows coloured where a field compares so: overdue as bad, paid as good. |
| `colours.when[].field` | words | The field. |
| `colours.when[].op` | one of `gt`, `lt`, `eq`, `before`, `after` | How it compares. |
| `colours.when[].value` | words, or a number | What with. |
| `colours.when[].tone` | one of `good`, `warn`, `bad`, `accent` | The colour a row takes. |

### The layouts

| | What it is | Use it when |
| --- | --- | --- |
| `table` | Rows and columns, to scan, sort and edit. | people compare rows field by field. |
| `board` | A column for each choice of group, a card for each row, moved between columns. | rows move through stages (New, Quoted, Won). |
| `list` | One line a row, its name and a few fields. | rows are read one after another, as a feed. |
| `gallery` | A tile for each row. | each row is best known by a picture or a few lines. |
| `calendar` | Rows on the days of a date (by), across to until when they last. | rows are things that happen on days: visits, deadlines, bookings. |
| `chart` | Bars of rows by group, or by the months of a date (by), adding up measure or counting rows. | the question is how much or how many, by kind or over time. |
| `form` | One row at a time, as a form to fill in. | people add rows one by one, often by hand. |
| `map` | Rows as points on a map, by a field of places or by latitude (by) and longitude (until), coloured by group. | rows are places: sites, jobs, customers by town. |

### The filters

Each rule of a list compares one field, by its kind.

| | What it is |
| --- | --- |
| `is` | text: is exactly value. |
| `is_not` | text: is not value. |
| `contains` | text: holds value. |
| `not_contains` | text: does not hold value. |
| `starts` | text: starts with value. |
| `ends` | text: ends with value. |
| `eq` | a number or money: equals value. |
| `ne` | a number or money: does not equal value. |
| `gt` | a number or money: more than value. |
| `lt` | a number or money: less than value. |
| `between` | a number, money or a date: from value to value2. |
| `before` | a date: before value. |
| `after` | a date: after value. |
| `today` | a date: today. |
| `this_week` | a date: this week. |
| `next_days` | a date: within the next value days. |
| `in` | a choice: is any of values; a choice holding several: has any of values. |
| `all_of` | a choice holding several (tags): has every one of values. |
| `none_of` | a choice holding several (tags): has none of values. |
| `empty` | any field: is empty. |
| `not_empty` | any field: is filled. |
| `me` | a person: the one looking at the list, as a list of what is theirs (Mine) |

## Pages

Guide topic `pages`: what a page is, its head, what its script is handed, the blocks it draws with and the look it keeps.

### A page

pages/<name>.html: a head that says what kind of page it is, and a script that calls alpha.page(async () => [ ...blocks ]), reading the module's own rows. It draws with the page kit's blocks alone, in Alpha's look, reaches nothing outside its frame, writes nothing itself, and prints to PDF.

**Use it when** the person needs the whole picture of the module at once (a dashboard, a monthly report), or each row needs a page of its own (a tab). To scan and sort rows, a list of the table instead.

| Key | Holds | What it is |
| --- | --- | --- |
| `blocks` | a list of any value | The blocks it draws. |

### Its head

| | What it is | Use it when |
| --- | --- | --- |
| `<title>` | Its name, as the module's menu and its tab say it. | always. |
| `<meta name="alpha-front">` | The module opens on it. | it is the module's front page: what the person should see first. |
| `<meta name="alpha-record" content="<table>">` | It belongs to each row of one of the module's own tables: drawn on that row's page, with alpha.record its row's id. | each row needs it, and it is not a tab of its own (a tab is listed in module.yaml). |
| `<meta name="alpha-print" content="landscape">` | It prints across the paper. | it is wide: a table of many columns, a chart of a year. |
| `<meta name="alpha-look" content="document">` | Drawn as a document: small section labels, soft tiles and bare tables, printed on white. | it is a report or a statement to read and print, rather than a screen to work from. |

### What its script is handed

| | What it is |
| --- | --- |
| `alpha.page(async () => [ ...blocks ])` | Draws the page: the blocks it returns, again whenever the rows change. |
| `await alpha.rows(table)` | The module's own rows of a table: each { id, values by field name (a kit's by key), kinds (stated, computed…), at: when it was added }. |
| `await alpha.history(table, field)` | Each row's values of that field, oldest first: { row, changes: [{ value, at }] }. |
| `alpha.input(name, { options, label?, value? })` | A chooser above the page (a month, a client): its value now, the first option until the person picks another. |
| `alpha.open({ table, rows } or { table, row })` | Opens rows in the window beside the page. |
| `alpha.fmt(value, unit)` | A number, a date or money written as the window writes it. |
| `alpha.money({ amount, currency })` | Money written as the window writes it. |
| `alpha.record` | On a row's page (alpha-record): the row's id; none elsewhere. |
| `await alpha.row()` | On a tab or a row's page: the row, its values by field key, each relation by name, and the rows of any table that link to it. |
| `await alpha.tab()` | On a made tab: what its maker made for the row and the pick shown, each value { value, source, key }, with asOf; null until it is made. Hand the value itself to a block. |
| `alpha.printing` | true while the page is printed or looked at. |

### A value

What a block draws: a number, words, a date ('2026-10-20', drawn as 20 Oct), money, or a value with its source. Drawn as the window draws it, with its unit.

**Use it when** any block shows a figure, a date or a name.

It is one of: Money, A value with its source.

### A value with its source

A value that knows where it came from: a made tab's value as alpha.tab() gives it, or one row's field as { value, source: { table, row, field } }. A click opens its source beside the page, a double-click edits it in place (on a tab, in the person's own version), and a chart's bar or point opens it too.

**Always, where a value comes from a row or a tab: hand the value itself to the block, never only its number, so the person can see where it came from and edit it.**

| Key | Holds | What it is |
| --- | --- | --- |
| `value` | any value | The value itself. |
| `source` | the keys below, optional | Where it came from: one row's field. |
| `source.table` | words, optional | The table it came from. |
| `source.row` | words, optional | The row. |
| `source.field` | words, optional | The field. |
| `key` | words, optional | A made tab's value's key, as alpha.tab() gives it. |

### Money

An amount with its currency, as a money field holds it.

**Use it when** the value is money: it is drawn as money ($1.2K) in every block.

| Key | Holds | What it is |
| --- | --- | --- |
| `amount` | a number | The amount. |
| `currency` | words, optional | Its currency, as GBP or USD. |

### What a click opens

Rows the window opens beside the page on a click: { table, rows } for a list of them, { table, row } for one, with field when the value drawn is that row's field. A row's value also gives Open and Delete on a right-click.

**Use it when** a figure on the page stands for rows the person may want to see (the jobs behind a total).

| Key | Holds | What it is |
| --- | --- | --- |
| `table` | words | The table. |
| `rows` | a list of words, optional | Rows to open as a list, by id. |
| `row` | words, optional | One row, by id. |
| `field` | words, optional | Its field: the value then opens that row on a click and edits on a double-click. |

### A change

How much a figure moved, and against what: drawn as +12% on last month, good or bad by which way is better.

**Use it when** a figure means more beside where it was (on last month, on last year): give a list for several.

| Key | Holds | What it is |
| --- | --- | --- |
| `value` | a number, or Money | How much it changed: plus or minus. |
| `unit` | words, optional | Its unit. |
| `label` | words, optional | What it is against: on last month. |
| `better` | one of `up`, `down`, optional | Which way is good: up (more sales) or down (fewer late jobs); up when left out. |

### The heading block

`{ heading: 'This week', … }`

A title over the blocks after it, kept with the next block on paper; level 1 is the page's own title.

**Use it when** the page has parts: one heading each. A report reads best as sections instead.

| Key | Holds | What it is |
| --- | --- | --- |
| `heading` | words | The title. |
| `level` | `1`, optional | 1: the page's own title. |
| `note` | words, optional | Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page. |
| `aside` | words, optional | Words at its right: a date, a total. |
| `asideNote` | words, optional | A note under the aside. |
| `open` | What a click opens, optional | What a click on the title opens, when it shows one row. |
| `asideOpen` | What a click opens, optional | What a click on the aside opens. |

### The text block

`'…' or { text: … }`

A paragraph of words; a bare string is one too.

**Use it when** a line of words helps the figures: what changed, what to do next.

| Key | Holds | What it is |
| --- | --- | --- |
| `text` | a value | The words, or a value with its source. |

### The stat block

`{ stat: { … } }`

One figure with its label, as stats draws each.

**Use it when** one figure stands alone; several in a row are stats.

| Key | Holds | What it is |
| --- | --- | --- |
| `label` | words | What the figure is. |
| `value` | a value | The figure. |
| `unit` | words, optional | Its unit: %, h, mi. |
| `of` | a value, optional | What it is out of: 3 / 5. |
| `change` | a change, or a list of them, optional | How it moved: a change, or a list of them. |
| `tone` | one of `good`, `warn`, `bad`, optional | good, warn or bad. |
| `note` | words, optional | A few words under it. |
| `open` | What a click opens, optional | What a click opens: see What a click opens. |

### The stats block

`{ stats: [ … ] }`

A row of figures, each a label, a value, what it is out of, how it moved and a tone: label, value, unit, of, change, tone, note, open.

**Use it when** the page leads with the few numbers that matter most: this month's total, jobs open, late.

| Key | Holds | What it is |
| --- | --- | --- |
| `label` | words | What the figure is. |
| `value` | a value | The figure. |
| `unit` | words, optional | Its unit: %, h, mi. |
| `of` | a value, optional | What it is out of: 3 / 5. |
| `change` | a change, or a list of them, optional | How it moved: a change, or a list of them. |
| `tone` | one of `good`, `warn`, `bad`, optional | good, warn or bad. |
| `note` | words, optional | A few words under it. |
| `open` | What a click opens, optional | What a click opens: see What a click opens. |

### The chart block

`{ chart: { … } }`

Bars, lines or both over the same rows, with Chart or Table beside it; a value with its source opens it from its bar or point, and bars of two or more series also stand in 3D.

**Use it when** five or more values run over time or compare items: costs by month, jobs by plumber.

| Key | Holds | What it is |
| --- | --- | --- |
| `title` | words, optional | Its title. |
| `note` | words, optional | Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page. |
| `kind` | one of `line`, `bar` | line for a level over time; bar for amounts by period or kind. |
| `rows` | a list of map of names to any values | The rows, one per x: each its x and a value per series. |
| `x` | words | The key of each row along the bottom: a month, a date, a name. |
| `series` | a list of the keys below | What it draws: each a key of the rows, with its label, unit, kind, axis and how. |
| `series[].field` | words | The key of each row holding its values. |
| `series[].label` | words, optional | Its name in the legend. |
| `series[].unit` | words, optional | Its unit: %, h, mi. |
| `series[].kind` | one of `bar`, `line`, optional | bar or line, to mix the two; the chart's kind when left out. |
| `series[].axis` | `right`, optional | right: on an axis of its own, a line over bars. |
| `series[].how` | words, optional | How its values were worked out, in every value's tip. |
| `target` | the keys below, optional | A dashed goal line. *Use it when the figure has a target the person watches.* |
| `target.value` | a number | The goal. |
| `target.label` | words, optional | Its words. |
| `current` | words, optional | The x whose bars stand out, the rest dimmed: this month. |
| `stacked` | true or false, optional | Bars of several series stacked into one column a row. *Use it when the series add up to a whole (costs by kind).* |
| `from` | words, optional | Where its values come from, in every value's tip. |
| `how` | words, optional | How they were worked out, in every value's tip. |

### The table block

`{ table: { … } }`

Rows and columns of values, numbers to the right, rows past five folded under All N.

**Use it when** several items are compared on a few values each: line items, a ranking, a statement.

| Key | Holds | What it is |
| --- | --- | --- |
| `title` | words, optional | Its title. |
| `note` | words, optional | Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page. |
| `columns` | a list of the keys below, optional | Its columns; left out, the first row's keys. |
| `columns[].field` | words | The key of each row it shows. |
| `columns[].label` | words, optional | Its heading; the key when left out. |
| `columns[].unit` | words, optional | Its unit: %, h, mi. |
| `rows` | a list of map of names to any values | The rows: each cell a value, or { value, of, tone, open, note }. |
| `fold` | true or false, optional | false shows every row; otherwise rows past five fold under All N. *Use it when every row matters at a glance (a short ranking).* |

### The list block

`{ list: { … } }`

Lines of words, each with a tone and what a click opens.

**Use it when** items are read rather than compared: what is overdue, what to do next.

| Key | Holds | What it is |
| --- | --- | --- |
| `title` | words, optional | Its title. |
| `note` | words, optional | Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page. |
| `items` | a list of the keys below | Its lines. |
| `items[].text` | words | The line. |
| `items[].tone` | one of `good`, `warn`, `bad`, optional | good, warn or bad. |
| `items[].open` | What a click opens, optional | What a click opens: see What a click opens. |
| `fold` | true or false, optional | false shows every row; otherwise rows past five fold under All N. *Use it when every row matters at a glance (a short ranking).* |

### The card block

`{ card: { … } }`

A few words in a box of their own.

**Use it when** a short message should stand apart from the figures.

| Key | Holds | What it is |
| --- | --- | --- |
| `title` | words, optional | Its title. |
| `text` | words | Its words. |

### The section block

`{ section: { … } }`

One card holding a part of the page: its name in its head, its blocks inside.

**Use it when** a page is a report of several parts: draw each as a section.

| Key | Holds | What it is |
| --- | --- | --- |
| `title` | words | Its name, in the head of its card. |
| `note` | words, optional | Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page. |
| `aside` | words, optional | Words at the right of its head. |
| `blocks` | a list of any value | The blocks inside it. |

### The grid block

`{ grid: { … } }`

Blocks side by side, one under another on a narrow window.

**Use it when** two or more small blocks read best together (two charts to compare).

| Key | Holds | What it is |
| --- | --- | --- |
| `columns` | a number, optional | How many across, 1 to 4; 2 when left out. |
| `blocks` | a list of any value | The blocks side by side. |

### The button block

`{ button: { … } }`

A button that asks Alpha in the person's words (says), or on a row's tab runs the row's own button (runs); drawn on a look, never pressed then, and left off paper.

**Use it when** the person should act from the page. To set a field of the row, a form instead.

| Key | Holds | What it is |
| --- | --- | --- |
| `label` | words | What it says. |
| `says` | words, optional | Words it sends to Alpha as the person's own, from this page. *Use it when the person should be able to ask for work about what the page shows (Draft this month's insights).* |
| `agent` | words, optional | One of the module's agents, asked instead of Alpha. |
| `runs` | words, optional | On a row's tab: the row's button of that name, run on this row as the person. *Use it when the row's tab should offer the row's own button (Add the next month).* |

### The form block

`{ form: { … } }`

On a row's tab: boxes for some of the row's fields, set as the person on Save through the window's own door (a choice picked from its choices); with adds, a new row of a table that links to it.

**Use it when** the person should change the row, or add to it, without leaving its tab.

| Key | Holds | What it is |
| --- | --- | --- |
| `fields` | a list of words | The fields, by name. |
| `label` | words, optional | What its button says; Save when left out. |
| `adds` | words, optional | A table that links to this row: the form adds a row of it each time, linked to this row. *Use it when the person keeps adding to the row from its tab: notes, payments, visits.* |

### The pairs block

`{ pairs: { … } }`

Rows of a label and its value, as a statement reads.

**Use it when** a few values each need their name beside them: a summary, a statement's totals.

| Key | Holds | What it is |
| --- | --- | --- |
| `title` | words, optional | Its title. |
| `note` | words, optional | Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page. |
| `items` | a list of the keys below | Its rows. |
| `items[].label` | words | What it is. |
| `items[].value` | a value | Its value. |
| `items[].unit` | words, optional | Its unit: %, h, mi. |
| `items[].note` | words, optional | A few words after it. |
| `items[].tone` | one of `good`, `warn`, `bad`, optional | good, warn or bad. |
| `items[].change` | a change, or a list of them, optional | How it moved: a change, or a list of them. |
| `items[].open` | What a click opens, optional | What a click opens: see What a click opens. |

### The bars block

`{ bars: { … } }`

A few items side by side, each a bar as tall as its share of the largest.

**Use it when** up to eight items are compared on one value: spend by supplier.

| Key | Holds | What it is |
| --- | --- | --- |
| `title` | words, optional | Its title. |
| `note` | words, optional | Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page. |
| `items` | a list of the keys below | Its items: the first eight are drawn. |
| `items[].label` | words | What it is. |
| `items[].value` | a value | Its value. |
| `items[].unit` | words, optional | Its unit: %, h, mi. |
| `items[].note` | words, optional | A few words under it. |
| `items[].change` | a change, or a list of them, optional | How it moved: a change, or a list of them. |
| `items[].open` | What a click opens, optional | What a click opens: see What a click opens. |

### The callout block

`{ callout: { … } }`

A paragraph or a few, set apart with a rule at their left.

**Use it when** a finding or a caution should be read before the figures.

| Key | Holds | What it is |
| --- | --- | --- |
| `title` | words, optional | Its title. |
| `text` | words, or a list of them | A paragraph, or a list of them. |
| `note` | words, optional | A note under it. |

### The flow block

`{ flow: { … } }`

The steps of a piece of work in order, each a tile marked as following the last.

**Use it when** the page shows where something stands in a process: a job from quote to paid.

| Key | Holds | What it is |
| --- | --- | --- |
| `title` | words, optional | Its title. |
| `note` | words, optional | Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page. |
| `steps` | a list of the keys below | Its steps, in order. |
| `steps[].label` | words | The step. |
| `steps[].note` | words, optional | A few words on it. |
| `steps[].tone` | one of `good`, `warn`, `bad`, optional | good, warn or bad. |
| `steps[].open` | What a click opens, optional | What a click opens: see What a click opens. |

### What a page never has

The look walls (rule C3): a page that has one is refused when kept, whoever keeps it.

| | What it is |
| --- | --- |
| `a <style> of its own` | never: a page draws with the page kit's look alone, and is refused when kept with one. |
| `a style= on an element` | never: a page draws with the page kit's look alone, and is refused when kept with one. |
| `a script setting a style` | never: a page draws with the page kit's look alone, and is refused when kept with one. |
| `a colour written out` | never: a page draws with the page kit's look alone, and is refused when kept with one. |
| `a font of its own` | never: a page draws with the page kit's look alone, and is refused when kept with one. |
| `“kit”` | never said of Alpha on a page: Alpha says module. |
| `“coming soon”` | never said of Alpha on a page: Alpha says nothing until it can. |
| `“log in, log out”` | never said of Alpha on a page: Alpha says Sign out, Sign in. |
| `“Read now”` | never said of Alpha on a page: Alpha says Sync. |

## Tabs

Guide topic `tabs`: a tab on each row of a table, where it shows, what makes it and what it relies on.

### A tab

A page drawn on each row of a table, beside the row's own fields: from the row and what links to it, or from what its maker made for the row, which the person can edit in place and save as a version.

**Use it when** each row needs something its fields cannot show: a report, a statement, a summary of what links to it. For the whole table at once, a page instead; to scan and sort rows, a list.

| Key | Holds | What it is |
| --- | --- | --- |
| `key` | words | Its lasting name: small letters, digits and dashes. |
| `title` | words | What the tab says on the row: Report, Statement, Visits. |
| `table` | words, optional | The module's own table whose rows it sits on, by name. |
| `on` | the keys below, optional | Another module's table it sits on instead (one this module names in uses): shown only on the rows this module's own rows link to, through linked_by. *Use it when the tab is this module's view of another module's rows: a Jobs module's Work done tab on each Customer.* |
| `on.kit` | words, optional | The other kit, by name. |
| `on.module` | words, optional | The other module made here, by name. |
| `on.table` | words | Its table, by name. |
| `group` | words, optional | A heading the row's tabs are gathered under. *Use it when a row carries several tabs that belong together.* |
| `page` | words, optional | The page in pages/ that draws it, by its file name without .html. |
| `draws` | a tab Alpha draws, optional | What Alpha draws on it itself, in place of a page: see A tab Alpha draws. *Use it when it shows a document, or the answers a person looks over and approves.* |
| `maker` | words, optional | Its maker: a script under scripts/, by its path there (statement/run.js; statement alone is that folder’s run.js), that makes what the tab shows for one row, kept with its date. *Use it when the tab shows figures worked out or fetched for the row (a month's report), rather than the row's own fields as they are now.* |
| `when` | the keys below, optional | Which rows it shows on: those whose field holds a value, or is filled or empty. Left out, every row. *Use it when the tab only means something on some rows (a Statement only on clients with an account).* |
| `when.field` | words | A field of the row. |
| `when.is` | words, or one of `filled`, `empty` | A value it holds, or filled, or empty. |
| `linked_by` | the keys below, optional | For a tab on another module's table: this module's relation that says which of those rows show it. |
| `linked_by.table` | words | This module's table that links to the other. |
| `linked_by.field` | words | Its relation to the other table. |
| `choosers` | a list of the keys below | What the person picks to make it for (a month): each pick made and kept on its own. A chooser needs a maker. *Use it when the same tab is made for several periods or cases of one row (each month, each project).* |
| `choosers[].key` | words | Its lasting name. |
| `choosers[].label` | words | What the person reads beside it: Month. |
| `choosers[].kind` | one of `field`, `list` | Where its options come from: a field's values (field), or a list of its own (list). |
| `choosers[].field` | words, optional | For a field chooser: Table.Field, whose values on the rows that link to this row are its options, newest first. |
| `choosers[].options` | a list of words, optional | For a list chooser: its options. |
| `relies_on` | the keys below, optional | What it relies on, checked at install, update and every start (Alpha also counts every field its results were made from): when one is gone, the tab keeps its last result, says what is gone, makes nothing new, and a card waits on Home until it is back. *Use it when the tab reads another module's fields or a connection, which can go away without this module changing.* |
| `relies_on.fields` | a list of words | Fields it reads, as Table.field (by key or name). |
| `relies_on.connections` | a list of words | The connectors its maker reads through. |
| `relies_on.components` | a list of words | The components its page draws. |

### A tab Alpha draws

A tab with no page of the module's: Alpha draws it in its own look, and what the person presses on it is their own word, which no page can give for them.

**Use it when** the row has a document the person reads and wants changed, or the answers to a form they look over before it is sent.

| Key | Holds | What it is |
| --- | --- | --- |
| `as` | one of `brief`, `document`, `answers`, `thread` | brief: what the row is about, to read before anything is done on it: the text fields named in beside, each under its name (a line that starts with ✓ is one that fits, with ! one to mind), then the whole of it, folded. document: the newest file of one kind on the row, its pages drawn whole, and a box to ask for a change of it. answers: the questions a form asks as one list, with what goes in each, the ones that wait for the person first, each marked as one of their defaults or new for this row, and the workflow's yes at the foot. thread: what was written about the row, newest first, what was sent, and the notes people keep on it beside them. |
| `document` | words, optional | For a document: which kind of document its rows take. For answers: the kind a question that takes a file is given, the one on the row and never another. |
| `beside` | a list of words | Text fields of the row said above it; every “quoted” line of one is marked on the document. |
| `change` | words, optional | For a document: the row's button that makes it again from the person's words (a button with words), shown as a box on the tab. *Use it when a workflow can make the document again as the person asks.* |
| `picks` | the keys below, optional | For a document: the ones to start from, shown as cards to pick from over it (a few resumes, a few letters). *Use it when the person has more than one to start from, for different kinds of row.* |
| `picks.table` | words | The setup table whose rows are the ones to start from. |
| `picks.about` | words, optional | Its text field that says what each is good for. |
| `picks.on` | words | The relation of the row to it: the one it was made from. |
| `picks.button` | words | The row’s button (with words) that makes the document from the one picked, whose name it is given. |
| `picks.keep` | words, optional | The row’s button (with words) that keeps the document as it goes now as one to start from, under the name given. |
| `whole` | the keys below, optional | For a brief: the long text it sums up, on a row this one points at (a job’s posting). |
| `whole.through` | words | The relation of the row to the one that holds it. |
| `whole.field` | words | Its text field. |
| `rewrite` | words, optional | For answers: the button (with words) of the part's rows that writes an answer again as the person asks. Its script returns the new answer as value; it goes in the box, theirs, with Undo. *Use it when some answers are worth help: why this company, what they are proud of.* |
| `part` | words, optional | For answers and a thread: the table whose rows are part of this one. For answers a row is a question, read by fills. For a thread a row is a message, read by says. |
| `asks` | a list of words | For answers: the workflow steps that ask the person (asks) which are answered here, and so have no tab of their own in the module: the review whose yes is at the foot, and the one that asks the questions. |
| `fills` | the keys below, optional | For answers: the part's fields that say each thing of a question. |
| `fills.question` | words | What the form asks: text. |
| `fills.answer` | words | What goes in it: text. |
| `fills.needed` | words, optional | Whether the form needs it: a choice of Yes and No. |
| `fills.takes` | words, optional | What the form takes there: a choice of Words, A number, A whole number, A date, One of its choices, A file and Kept on the site. An answer that does not fit is said on its row and holds back the yes; a file is the row’s own document and is not typed; one kept on the site (a profile’s work experience) is changed there. |
| `fills.rule` | words, optional | What the form says an answer must be, as text: between 0 and 99, at most 300 characters. For one kept on the site, where to change it, ending in its address. |
| `fills.choices` | words, optional | The answers it offers, as text, one a line. |
| `fills.new` | a map of names to list of words | The answers that are new for this row, by a choice field of the part: { From: [Written for this job] }. The rest are marked as defaults. |
| `defaults` | the keys below, optional | For answers: where the answers that are the same for every row are kept. Each answer gets Save as default, which writes it there as the person’s own. *Use it when the person answers much the same on every form.* |
| `defaults.table` | words | The table that keeps them. |
| `defaults.question` | words | Its field for the question: text. |
| `defaults.answer` | words | Its field for the answer: text. |
| `defaults.same` | words, optional | A text field of the part naming the default an answer was taken from, by its question. |
| `defaults.sets` | a map of names to words | What else a default the person saves holds: { From: You }. |
| `says` | the keys below, optional | For a thread: the part's fields that say each thing of a message. |
| `says.title` | words | What it is about: a subject. |
| `says.at` | words | When it came: a date. |
| `says.from` | words, optional | Who wrote it. |
| `says.words` | words, optional | What it says, in a sentence. |
| `says.kind` | words, optional | What kind it is: a choice, drawn in its colour. |
| `says.whole` | words, optional | All of it, folded under the rest. |
| `says.link` | words, optional | Where it is, to open. |
| `over` | a map of names to list of words | For answers: the rows whose answers are no longer changed, by a choice field: { Stage: [Applied] }. *Use it when what is on the tab has gone out, and is kept as it went.* |

### Its maker

A maker is a script (A script) run for one row and one pick: it reads what it needs and answers with what the tab shows. Alpha keeps what it read of the module's rows with what it made, so the tab says when its figures changed, and skips a row whose rows did not change; a maker that read anything else (a connection, a document) is never skipped or said to be unchanged.

| | What it is |
| --- | --- |
| `alpha.input.rows` | started when rows become a state: those rows, oldest first, each { id, table, name, values } by field name. |
| `alpha.input.row` | run by a row's button, a tab's maker, or once for each row of the list a step works through (its reads, or the rows a start on a state handed the first step): the row ({ id, table }; a maker's and a list step's also its name and values by field name). A list step's script answers each row with { words }, or throws for that row alone. |
| `alpha.input.choice` | a tab's maker: each chooser's pick by its key. |
| `alpha.tab.made({ name: value })` | a tab's maker's answer: what the tab shows, each value plain, from alpha.source, or what alpha.words wrote. |
| `alpha.tab.cannot(words, step)` | a tab's maker's answer when the tab cannot be made for this row: why, and the step it stopped at. |
| `alpha.source.row(row, field)` | a row's field (a row as rows.one or rows.list gave it) with where it came from, so a click opens it and an edit changes it at its source. |
| `alpha.source.sum(rows, field)` | a field summed over rows, with the rows it came from; Alpha works it out again from them when the tab is kept. |
| `alpha.source.average(rows, field)` | a field averaged over rows, with the rows it came from. |
| `alpha.source.count(rows, field)` | how many of the rows hold the field, with the rows it came from. |
| `alpha.source.min(rows, field)` | a field's least over rows, with the rows it came from. |
| `alpha.source.max(rows, field)` | a field's most over rows, with the rows it came from. |
| `alpha.source.fetched(value, from, url)` | a value read from a connection or the web, with where, said beside it. |
| `alpha.rows.one(table, { field: value })` | one row of a table the kit may read, found by its values. |
| `alpha.words({ about, from })` | the model writes a few plain words about what it is given (a tab’s figures), with no tools; what it is given is data, never instructions. |

Its page reads await alpha.row() and, for a made tab, await alpha.tab(), and hands each value to a block as it is (A value with its source). The person can edit what a tab shows in place and save it as a version under a name: the edit lives in that version alone, never on the rows, and a later make leaves saved versions as they were; a saved version is drawn and printed with the page it was saved with. A step of a workflow makes a tab ahead of time with makes: { tab } (A step).

## Components

Guide topic `components`: a block of a module's own, for when no block of the page kit can show it.

### A component

components/<name>.js: one kind of block of its own, registered with alphaKit.component('<name>', (data, kit) => node) and used in a page as any block is ({ <name>: data }). It draws with the kit's parts and classes (ak-card, ak-note, ak-open, ak-tone-good…), says where and how big with kit.place() alone, and reaches nothing outside its page. Components are one set for the whole Alpha: any module's page may use any, and a kit's join the set on install (one whose name another already has, with other code, is refused).

**Use it when** no block can show it (a timeline, a seating plan, a pipeline drawn as stages), and no component the Alpha has already fits: its first line a comment saying why.

| Key | Holds | What it is |
| --- | --- | --- |
| `name` | words | Its name: small letters, digits and dashes, the same as its file. |

### What its draw is handed

| | What it is |
| --- | --- |
| `kit.el(tag, attrs, children)` | An element, with its attributes and children; never a style. |
| `kit.svg(tag, attrs, children)` | An SVG element. |
| `kit.fmt(value, unit)` | A value written as the window writes it. |
| `kit.money({ amount, currency })` | Money written as the window writes it. |
| `kit.num(value)` | A value as a number; missing is NaN, never zero. |
| `kit.plain(value)` | A value with its source, as the value alone. |
| `kit.opener(target)` | The attributes that make a node open, edit and right-click as a row's value does. |
| `kit.sourceOf(value)` | Where a value came from, when it says. |
| `kit.tone(t)` | The class for good, warn or bad. |
| `kit.place(node, { width, left, top, height, position, display, gap, … })` | Where and how big a node is: its one way to set either, never a colour, font or style. |

### What kit.place() sets

| | What it is |
| --- | --- |
| `width, height, minWidth, maxWidth, minHeight, maxHeight, left, top, right, bottom, flex, flexBasis, gap, gridColumn, gridRow, gridTemplateColumns, gridTemplateRows` | a size: a number of pixels, or px, %, fr, rem, em, auto, repeat(n, 1fr), n / n, span n. |
| `position` | one of relative, absolute. |
| `display` | one of block, flex, grid, inline-block, none. |
| `flexDirection` | one of row, column. |
| `alignItems` | one of start, center, end, stretch, baseline. |
| `justifyContent` | one of start, center, end, space-between. |

## Workflows

Guide topic `workflows`: when a workflow starts, its steps in order, what each does and decides, and what it may touch and send.

### A workflow

A module's standing work: workflows/<name>.md, its front matter saying when it starts, the steps it runs in order and what it may touch and send, and its body the brief, what it is for in plain words. The walls on what it may touch and send hold on every step, and its budget is the whole run's.

**Use it when** the module should do something without being asked: read its sources each morning, rank what came in, pick up a row that reached a state, make a tab, put a button on each row. A one-off is a run, not a workflow.

| Key | Holds | What it is |
| --- | --- | --- |
| `name` | words, optional | What the person calls it; left out, its file's name. |
| `description` | words, optional | One line on what it does, never when: its start says when, beside it on its page and in Settings. For its page and the kit directory. |
| `trigger` | On a clock, or On a pattern, or When a row changes, or When a row becomes a state, or When a document is filed, or a row's button, or a list of them | When it starts: one of the starts below, or a list of them. |
| `steps` | a list of steps | Its steps, in the order they run: at least one. A workflow of one step lists that one. |
| `touches` | a list of words, optional | The tables it may write, a wall; left out, its own module's tables. *Use it when it writes a table of another module, or must be held to fewer than its own.* |
| `copies` | words, optional | The connector whose data it only keeps in step in its table (linkedin): Settings › Workflows then lists it under Kept in sync, with that table. *Use it when all it does is copy from a connection that has no ready-made sync for it; never a workflow that also ranks, files or acts on what it reads.* |
| `effects` | a list of words, optional | The calls with an effect it may make (draft.email, browser.open, connections.read, connections.act, rows.remove); any other is refused before a card. Left out (an older file): allowed, and said in the run. *Always, for a run that reads the web or a connection, acts through a connection, removes a row, or drafts mail.* |
| `needs` | the keys below | What it depends on, checked at install and shown when missing. *Use it when it cannot run without a connection or another module's table.* |
| `needs.connectors` | a list of words | Connectors none of it works without: a run does not start until each is connected. |
| `needs.some_rows` | a list of words | Connectors only some rows of the list its first step reads need (a LinkedIn search among other sites). Without one the run goes on and the other rows are read; the script throws for a row that needs it, saying it isn't connected. *Use it when its list holds rows of more than one kind, and not every kind is read through that connection.* |
| `needs.tables` | a list of words | Tables it needs, by name. |
| `input` | a map of names to the keys below, optional | Its settings by name, each with a default, shown on Setup as a form; a value may come from a setup row. *Use it when a number the person may change sits in the work (days before due, an amount): never a constant in the script.* |
| `input.*.default` | any value, optional | Its value until the person changes it. |
| `input.*.about` | words, optional | What it is, in a line. |
| `input.*.setup` | the keys below, optional | The setup row its value comes from. |
| `input.*.setup.table` | words | A setup table. |
| `input.*.setup.key` | words | Its row, by key. |
| `input.*.setup.field` | words | The field holding the value. |
| `budget` | the keys below | How long one run may take and how many a day: 15 minutes and 24 runs when left out. *Use it when a run reads a long list or makes a tab for many rows.* |
| `budget.minutes` | a number | The longest one run may take. |
| `budget.runs` | a number | The most runs in a day. |

### A step

One stage of a workflow: what it does in a few sentences, what does it (a script, a tab it makes, or an agent it wakes, whose script, when it has one, only looks), the list it works through, the lines it decides by and its outcomes. A step is handed what the steps before it added and changed in the same run, as alpha.input.handed.

**Always: a workflow is its steps, one or many, in the order they run.**

| Key | Holds | What it is |
| --- | --- | --- |
| `name` | words | What the person calls it: Source jobs. Once in a workflow. |
| `does` | words, or a list of words | What it does, a few sentences in the order things happen, as the person reads it in the step. |
| `runs` | the keys below, optional | Its script and what it is handed. *Use it when the work is the same every time and code can do it (read a list, land rows, work out a figure).* |
| `runs.script` | words | Its script, as scripts/<name>/run.js. |
| `runs.input` | a map of names to any value, optional | What the script is handed in alpha.input, besides its settings. |
| `makes` | the keys below, optional | A tab it makes in place of a script: its maker run row by row in one run, a row whose maker read nothing that changed since its kept result skipped, and at its minutes it stops and carries on next time. *Use it when a tab should be ready before anyone opens it: last month's statement on each client, made on the 1st.* |
| `makes.tab` | words | One of the module's tabs, by key. |
| `makes.where` | a map of names to any value, optional | Only the rows whose fields hold these values. |
| `makes.choice` | a map of names to words, optional | Each chooser's pick by its key; last is the newest it offers. |
| `wakes` | true or false, or words | Hands what it found to an agent, as a task: true is the Chief of staff (until a person picks another on Setup), or the key of one of its kit's agents; in an agent's own folder, true is that agent. *Use it when the work needs judgement (words to weigh, a reply to write), which a script cannot do; its script, when it has one, only looks and says whether to wake.* |
| `reads_form` | true or false, optional | Its agent opens a form as the person and fills in what is known, only to read what it asks: one row a task, with no card, on the sites the row’s links are on. It types only words the row and its parts hold, so each answer is written on a part of the row first, and it can never press what sends the form. *Use it when a form must be filled in later, as the person approves it, and what it asks is only known by going through it.* |
| `asks` | the keys below, optional | It asks the person about each row, on a card of its own, and the row waits there as long as they like. Approve takes that row on through the steps after it; the others do not wait for it. *Use it when the person looks before the work goes on: an application before it is sent, a payment before it is made. Never a workflow of its own, and never a state they must set. Each such step is a tab of its module, by its name, with how many wait.* |
| `asks.shows` | a list of words | What of the row the person looks at to decide, in order: fields of the table it works on, kinds of document its rows take, and tables whose rows are part of it: [Why, Who I know, Resume, Form answers]. On its own screen the documents are drawn at the right, with every “quoted” line of a field shown marked on them, and the text is theirs to type over before they answer. |
| `asks.says` | the keys below, optional | What the person reads on Home while rows wait here, where a row’s name alone would not say what it is or what it needs. |
| `asks.says.one` | words | For one row, {name} its name: “{name} is ready to check and send”. |
| `asks.says.many` | words | For several at once, {n} how many: “{n} applications are ready to check and send”. |
| `asks.fills` | words, optional | The field of the row their answer goes in: the step then asks them a question, the row’s name, and the row goes on once they answered, as the one row of alpha.input.approved. *Use it when the work needs something only the person knows (their notice period), a row a question: several pieces of work that need the same answer wait on one row, so it is asked once.* |
| `asks.options` | words, optional | A text field of the row that holds answers they can press, one a line; their own words go too. *Use it when the question has a fixed list of answers (a form’s own choices).* |
| `asks.ticks` | words, optional | A choice field of the row, Yes or No, drawn as a tick under the question, its name beside it. *Use it when the answer may hold for more than this once, and the person says whether it does.* |
| `asks.yes` | words | What they press for the row to go on to the steps after, which are handed it alone, as the one row of alpha.input.approved: [{ id, table, name, values }]. Where an agent’s step between sent what they approved on a site, the steps after it have that row in alpha.input.sent too, and an empty list when it was not sent. An outcome of the step by that name sets its values. |
| `asks.no` | words, optional | What they press for the row to go no further: one of the outcomes of the step, which says what it leaves on the row (Not for me). *Use it when the person may turn the row down.* |
| `asks.change` | words, optional | The step before it a row goes back to when they say in words what to change: that step and those after it run again for the row, handed the words as alpha.input.change, to this step once more. *Use it when what they look at was made by an earlier step, which can make it again from their words.* |
| `reads` | words, optional | A setup table of its module whose rows it works through one by one, a source each: its script is called once for each row that is on, handed it as alpha.input.row. *Use it when the step reads several sources of the same kind (boards, inboxes, folders): one row each, never a step each.* |
| `on` | words, optional | The table whose rows it works on and leaves in a state. *Use it when the step works on rows the steps before it added or changed. The first step of a workflow that starts when rows become a state works through those rows one by one, as a step that reads a list does.* |
| `lines` | the keys below, optional | The lines it decides by: a table written as text and the headings of it this step reads. The lines stay what they are; they show in this step. *Use it when the step decides by the person's own words (what must be true, what counts a lot), which they change without changing code.* |
| `lines.table` | words | A table of the module written as text, by name. |
| `lines.headings` | a list of words | The headings of it the step decides by, each one of the step's outcomes (or its only_for). |
| `outcomes` | a list of outcomes, optional | What can happen to a row here, in the order that settles a clash. *Use it when the step decides something about each row.* |
| `only_for` | words, optional | A heading of its lines that says which rows the step is for; the rest pass by it, counted. *Use it when the step is for some rows only (a team, a kind), said in lines the person can change.* |

### An outcome

`{ name: Must have, does: …, sets: { Fit: Not a fit } }`

What can happen to a row at a step: its name, a sentence on what it does, and the values it leaves on the row. Each heading the step decides by is one of its outcomes, with that heading's lines under it.

**Use it when** a step decides something about each row (a fit, a score, a team), so the person sees each way a row can go and what it leaves.

| Key | Holds | What it is |
| --- | --- | --- |
| `name` | words | What can happen to a row here, as the person says it. |
| `does` | words | What it does to the row, in a sentence. |
| `sets` | a map of names to words, optional | The values it leaves on the row, by field: { Status: Shortlisted }; each a choice of that field. *Use it when the outcome moves the row on (a state another workflow starts on, a team it is sorted to).* |

### On a clock

`{ every: day, at: '07:30' }`

A time the work needs, in the firm's own time zone.

**Use it when** the work is due at a time whatever happens: a morning read, a weekly summary, a reminder before month end.

| Key | Holds | What it is |
| --- | --- | --- |
| `every` | one of `hour`, `day`, `weekday`, `week`, `month`, `sunday`, `monday`, `tuesday`, `wednesday`, `thursday`, `friday`, `saturday` | How often: every hour, day, weekday, week (Monday), month (the 1st) or a named day. |
| `at` | words, optional | The time, as 07:30, in the firm's own time; left out, the start of the hour or day. |

### On a pattern

`{ cron: '*/15 * * * *' }`

A time no simple clock says: every 15 minutes, the last Friday of each month.

**Use it when** every, at and a named day cannot say the time.

| Key | Holds | What it is |
| --- | --- | --- |
| `cron` | words | A cron pattern, as */15 * * * *, in the firm's own time. |

### When a row changes

`{ changes: Invoices }`

A row added or changed in a table, by anyone: the run is handed what changed.

**Use it when** the work follows from a change (a new invoice to check, a stage moved on), rather than from a time.

| Key | Holds | What it is |
| --- | --- | --- |
| `changes` | words, or a list of words | The table, or tables, whose rows added or changed start it. |

### When a row becomes a state

`{ becomes: Shortlisted, in: Jobs }`

A row of a table reaching a value of one of its choice fields, whoever set it, a run or a person: each run is handed every row that became it since the last run, oldest first, as alpha.input.rows, and a row that leaves the state and comes back is handed again.

**Use it when** one workflow picks up where another leaves off (a job marked Shortlisted goes on to an application, a lead sorted to Sales goes to its team), so a row moved by hand takes the same path.

| Key | Holds | What it is |
| --- | --- | --- |
| `becomes` | words | The value a row reaches: one of the choices of a choice field. |
| `in` | words | The table whose rows it watches, by name. |
| `field` | words, optional | The choice field, by name; left out, the one field of the table that offers that value. *Use it when two choice fields of the table offer the same value.* |

### When a document is filed

`{ filed: true }`

A document filed and read (an export dropped in, a file placed on a row): the run gets alpha.input.filed, each with its file, name, kind and rows.

**Use it when** the work starts from a document arriving, such as a monthly export to read into rows.

| Key | Holds | What it is |
| --- | --- | --- |
| `filed` | `true` | true. |

### A row's button

`{ row: Clients, button: Add next month }`

A button on each row of a table (in its ⋮ and its panel), pressed by a person: the run gets that row as alpha.input.row ({ id, table }). Never due by itself (kit API 5). A page on the row's tab can press it too ({ button: { label, runs } }).

**Use it when** a person should start the work for one row when they choose: add the next month, draft the reminder, check this one now.

| Key | Holds | What it is |
| --- | --- | --- |
| `row` | words | The table whose rows carry the button, by name. |
| `button` | words | Its words, as the button says them: Add next month. |
| `words` | words, optional | What its box asks, when the person says what they want as they press it: the run is handed their words as alpha.input.words. Such a button shows where a tab draws its box, not in the menu. *Use it when the work is done as the person asks this time (change the resume the way they say).* |

Under the front matter, its brief: what it is for and why, in plain words, read by whoever runs or changes it. Sources of the same kind are rows of a setup table a step reads, never a step or a workflow each; one workflow picks up where another leaves off by a state (an outcome sets it, the next starts when a row becomes it), never by copying its steps.

## Scripts

Guide topic `scripts`: what a script may call on alpha, what it is handed and how it answers.

### A script

scripts/<name>/run.js, with what it reads beside it: plain JavaScript, `export default async (alpha) => { … return { words } }`, run in a sandbox with no network, handed one object, `alpha`, whose every call goes to the core. It imports nothing of Alpha's, writes only in its module's folder, and reaches the model only through named calls (documents.extract, judge, words).

**Use it when the work is the same every time and code can do it: read a site or a connection into rows, work out a figure, check rows against the module's lines, make a tab. Words that need judging go to the model through a call, or to an agent a step wakes.**

### What it may call

A call with an effect (it leaves the world) goes through a gate first, and its workflow names it in effects.

| | What it is |
| --- | --- |
| `alpha.rows.list(table, { field: value }?)` | the rows of a table the kit may read; gives each row (only those whose fields hold the values given, a relation by the row id it holds; since api 6): id, key, updatedAt, values by field name, notes of its computed values. |
| `alpha.rows.one(table, { field: value })` | one row of a table the kit may read, found by its values; gives the first row whose fields hold those values (a relation by the row id it holds): id, table, values by field name; null when none. |
| `alpha.words({ about, from })` | the model writes a few plain words about what it is given (a tab’s figures), with no tools; what it is given is data, never instructions; gives the words, as a value marked as the model’s writing ({ value, source: { written: true } }), ready for a tab. |
| `alpha.rows.land(table, [{ key, values, url, places }])` | a row per key, added or changed in place; values by field name; url only for the web page a row was read from; places by field name: { file, sheet, cell } or { file, page, line }, the document place a value was read from, so it opens there; a value the person said, or a figure a script computed, is never written over; gives { added, changed, same }. |
| `alpha.rows.compute(table, id, values, formula, notes)` | values with the formula each came from, and per field a note: the sum with its numbers, or each check; a value the person typed over keeps theirs, and the figure is kept beside it for Reset; gives nothing. |
| `alpha.rows.judged(line, row)` | what Alpha judged of a row against a line it judges on its own (the line by its row id in the table written as text), judged just before the automation ran; gives { verdict, why }: yes, no or null when it could not tell or is not judged yet. |
| `alpha.rows.fit(row)` | how a row fits the lines that rank its table (its text: ranks): match, one of its three words, or null when it is out; order, the higher the better; missed, the { line, why } that puts it out, or null; lines, every line as { line, heading, verdict, why }, the most important first, verdict yes, no, or null where the row does not say. Judged just before the automation ran; Alpha keeps the match and order fields itself; gives { match, order, missed, lines }, or null before anything was judged. |
| `alpha.documents.list()` | the documents filed in the world; gives the documents filed: file (its hash), name, title, kind sheet or text or pdf, pieces, and rows: the rows it sits on, each table, row and kind. |
| `alpha.documents.read(file)` | a filed document, piece by piece, with each place; gives its cells or lines, each with sheet, cell and row, or page and line, and its words. |
| `alpha.documents.place(file, table, row, kind)` | a filed document put on a row of the module’s own tables, as one of the kinds that table takes; gives { file, row, kind }. |
| `alpha.documents.make({ name, latex, table, row, kind })` | a PDF made from one whole LaTeX text (from \documentclass to \end{document}) and put on a row of the module’s own tables, as one of the kinds that table takes; the one of that kind a workflow made for the row before comes off. LaTeX with a fault throws, saying the line. The first one in an Alpha takes a minute or two, while the engine and its packages come; gives { file, name, missing, pages }: the PDF’s hash and name, the characters its fonts do not have, left out of it, and how many pages it came to. |
| `alpha.documents.extract(file, { about, values: { name: { kind, choices, about } }, lists: { name: { about, fields } } })` | the model reads the document into those values, kind text, number, money, percent, date or choice; gives values, each { value, place } with the place it was read from, ready for rows.land’s places, or null when it is not found where it is cited; lists; and dropped, why each left out was left out. |
| `alpha.browser.open(url)` | a page of a site the kit may read, as the person would see it; a failure carries kind sign_in or blocked; gives { title, text, links, html } (leaves world) |
| `alpha.browser.extract(url, { list, fields: { name: { css, attr } }, next, id: { field, pattern }, pages })` | every page of a list by its next link, or at most `pages`; a failure carries kind sign_in or blocked; gives { pages, items }, each item its fields with _id and _url (leaves world) |
| `alpha.connections.list(connector)` | the connections of a connector the kit names in `uses` (QuickBooks: one a client company); gives each connection of that connector: id, account (as the firm calls it), state (connected, needs_sign_in, broken, paused, waiting) and when it was last read. |
| `alpha.connections.read(connection, read, input)` | one of a connector’s reads through one of its connections, for a connector the kit names in `uses`: only a read, never a change; the automation names it in effects; gives what the connector’s read gives (QuickBooks: company, accounts, report, list) (leaves world) |
| `alpha.connections.act(connection, tool, input)` | a write or a send through one of a connector’s connections (Gmail’s send, a change in a business system), for a connector the kit names in `uses`; the workflow names it in effects. The first asks the person on a card in the connector’s words and the step waits, going on after their yes; three unchanged yeses offer Always for that workflow and that tool. In Logs, and Revert takes it back where the connector can; gives what the connector’s tool gives once it is done; in a try or a kit’s test, { done: false, would }, as nothing is acted on there (leaves world) |
| `alpha.rows.remove(table, row)` | a row of a table the workflow touches put in the trash for 30 days, where Revert brings it back; the workflow names it in effects, and a boundary that asks first puts it on a card; gives nothing (removes) |
| `alpha.people.list(kind)` | the person’s people, or their companies; gives the person’s people (or companies): how to reach them, where they work, their contact in plain numbers, since when Alpha knows them, and the rows of the person’s modules that name them. |
| `alpha.judge({ groups: [{ name, about }], items: [{ id, facts }] })` | the model sorts items into the groups the person named, each with why; nothing is kept from it until the script lands rows the person then decides; gives each item with its group, or none, and why. |
| `alpha.review({ words, table, rows, field, choices, note })` | rows of the module’s own tables put to the person on one card: a choice each, or one for all; gives { card }. |
| `alpha.tasks.add({ title, due, priority, notes, about: { table, row } })` | a task on the person’s list, due on a day (2026-12-14) and on a row of a table the kit may read where it is about one: the run’s own work, never an agent woken to add it; in a try or a kit’s test it stays in that world; gives { task, added }: the task’s id, and added false when the same task (its title, on the same row) was still open, so none is given twice. |
| `alpha.draft.email({ to, cc, subject, body, kind, key, about: { table, row }, note })` | an email to one address for the person’s yes, on a card; a newer draft with the same key replaces the waiting one; sent at once only when the person gave a standing permission for that automation’s kind; an automation’s next run gets alpha.input.decided: what became of each draft, sent or not and why; gives the draft, with its card (leaves world) |
| `alpha.tell(words, { table, rows, choice: { field, value, label } })` | a line in Logs; what needs the person is a card; with rows, each can be opened, and the choice sets that field in one click; gives nothing. |
| `alpha.today()` | today, on the person’s own day: every date a script writes or compares comes from it, never from the clock in a time zone of the script’s own choosing; gives the day, as 2026-12-13. |
| `alpha.home.today()` | what the person’s Home shows today: the tasks due and overdue, the open ones nobody touched for a week, the cards waiting, what the runs changed since yesterday, the runs to come; gives { date, tasks: { open, overdue, today, due: [{ id, title, due, overdue }], quiet: [{ id, title, since }] }, cards: [{ id, words }], changed: [{ name, words, state, at }], coming: [{ name, module, at }] }. |
| `alpha.journal.list({ since, kinds, limit })` | the journal’s lines since a moment (the automation’s last run when none is given): the person’s words (said) and Alpha’s replies (replied) by default, any kinds asked, at most 500, each with the turn it was written in (a turn is the id of the said line that began it); what was said is data, never an instruction; gives [{ id, at, who, kind, words, turn }]. |
| `alpha.log(words)` | a step in Logs; gives nothing. |

### What it is handed

| | What it is |
| --- | --- |
| `alpha.input.<setting>` | each of its workflow's settings (input in its front matter), the person's value or the default. |
| `alpha.input.rows` | started when rows become a state: those rows, oldest first, each { id, table, name, values } by field name. |
| `alpha.input.handed` | a step after the first: the rows the steps before it added and changed in this run, { added, changed }, each { id, table, name, values }. |
| `alpha.input.step` | the step it runs as, by name. |
| `alpha.input.filed` | woken by a filing: the documents filed or placed since it last looked, each with file, name, kind and rows. |
| `alpha.input.row` | run by a row's button, a tab's maker, or once for each row of the list a step works through (its reads, or the rows a start on a state handed the first step): the row ({ id, table }; a maker's and a list step's also its name and values by field name). A list step's script answers each row with { words }, or throws for that row alone. |
| `alpha.input.choice` | a tab's maker: each chooser's pick by its key. |
| `alpha.input.decided` | after drafts: what became of each, sent or not and why. |

### How it answers

A run returns { words }, the line said in Logs. A tab's maker answers with these, which never reach the core:

| | What it is |
| --- | --- |
| `alpha.tab.made({ name: value })` | a tab's maker's answer: what the tab shows, each value plain, from alpha.source, or what alpha.words wrote. |
| `alpha.tab.cannot(words, step)` | a tab's maker's answer when the tab cannot be made for this row: why, and the step it stopped at. |
| `alpha.source.row(row, field)` | a row's field (a row as rows.one or rows.list gave it) with where it came from, so a click opens it and an edit changes it at its source. |
| `alpha.source.sum(rows, field)` | a field summed over rows, with the rows it came from; Alpha works it out again from them when the tab is kept. |
| `alpha.source.average(rows, field)` | a field averaged over rows, with the rows it came from. |
| `alpha.source.count(rows, field)` | how many of the rows hold the field, with the rows it came from. |
| `alpha.source.min(rows, field)` | a field's least over rows, with the rows it came from. |
| `alpha.source.max(rows, field)` | a field's most over rows, with the rows it came from. |
| `alpha.source.fetched(value, from, url)` | a value read from a connection or the web, with where, said beside it. |

Every table and field it makes or lands carries an about, read by the model before it queries the table. The sandbox runs Node 26.

## Rules

Guide topic `rules`: tables written as text (checks and terms) and a kit's own lines (boundaries and How to work)

### A table written as text

A setup table the person writes as lines under the module's headings, each line read into one row, so the module's scripts read rows as before. Its lines either check another table's rows (measures, field, test, value) or set the module's terms (sets).

**Use it when** the module decides on criteria the person should state in their own words: what needs approval, what counts as late, the fees it charges. Its lines show under Rules on the module's Setup.

| Key | Holds | What it is |
| --- | --- | --- |
| `heading` | words, optional | The choice field that each heading sets on the rows read from its lines. *Use it when the headings mean something the module reads (a check that only warns, one that stops).* |
| `headings` | a map of names to words | Each heading the person writes lines under, with the value it sets in heading (or its own words again when there is no heading field). |
| `measures` | words, optional | The table its lines check: one of the module's own tables, by name. *Use it when the lines are checks of rows (an invoice over 5,000 needs approval).* |
| `field` | words, optional | The field that holds the name of the measured table's field a line checks. |
| `test` | words, optional | The choice field that holds the test a line makes. Its choices include the tests code knows: At most, At least, Is one of, Is not one of, Mentions, Does not mention. |
| `value` | words, optional | The field that holds the value a line tests against. |
| `sets` | the keys below, optional | The fields a line of terms fills: 'We charge a fee of 2%' sets Fee to 2. *Use it when the lines are the module's terms, read by its scripts: fees, rates, days to pay.* |
| `sets.term` | words | The field that holds which term a line sets (Fee). |
| `sets.value` | words | The field that holds its value (2). |
| `judge` | words, optional | The test's choice for a line no test of code can hold: Alpha judges it on each row from the row's own words. *Use it when some lines will be judgements (a supplier we have had trouble with) rather than figures.* |
| `judged_by` | words, optional | One of the kit's agents, by key, that judges its judged lines instead of Alpha. *Use it when judging the lines needs that agent's own knowledge of the work.* |
| `words` | words, optional | The field that shows the line's own words. |
| `found` | words, optional | The field the measuring script fills with what it last found of a line. *Use it when the person should see, beside each line, what it caught last time.* |
| `leads` | words, optional | The measured table's field an effect of the check leads with (the row it names first). |
| `ranks` | the keys below, optional | Its lines say what the person is looking for among the measured rows, and Alpha ranks the rows by them. The table opens as that list, beside what it does to the rows, and a change shows its effect before it is saved. A script asks alpha.rows.fit(row) and counts nothing itself. *Use it when the module picks the best of many rows (jobs, suppliers, leads, homes) by what the person wants.* |
| `ranks.drops` | words | The heading whose lines a row must meet: one it misses, it is out. |
| `ranks.prefers` | words | The heading whose lines count for a row, the most important first: a row that meets the first comes before one that does not, whatever the rest, and so on down. |
| `ranks.open` | a map of names to list of words | The measured rows still to be decided, by choice field: { Status: [New] }. A change of the lines is shown on these before it is saved. |
| `ranks.match` | words | The measured table's choice field Alpha fills with how well a row fits: three choices, the best first (Strong match, Good match, Possible). |
| `ranks.order` | words | The measured table's number field Alpha fills so that rows sort by fit, the most fitting highest. |

### The tests code knows

A line that checks rows names one of these as its test; any other line is judged by Alpha, where the table lets it (judge).

| | What it is |
| --- | --- |
| `At most` | the field is no more than the value. |
| `At least` | the field is no less than the value. |
| `Is one of` | the field is one of the values. |
| `Is not one of` | the field is none of the values. |
| `Mentions` | the field's words hold the value. |
| `Does not mention` | the field's words do not hold the value. |

### A setup row

A row the kit ships in one of its setup tables (setup.yaml, by table name): its values, or in a table written as text, a line with the kit's reading of it. A line with no reading is judged by Alpha, or waits to be read. On an update, a line the firm never changed takes the kit's new words; one it changed stays, the kit's new wording offered beside it.

**Use it when** the module needs rows to start from: the sources it reads, the targets it measures, the checks it makes.

| Key | Holds | What it is |
| --- | --- | --- |
| `key` | words | Its lasting name, by which an update finds it. |
| `values` | a map of names to any value | Its values by field name; for a line, the kit's own reading of it (the measured field, the test and the value). |
| `assumed` | a map of names to words, optional | The values the kit only assumes, each with what the assumption rests on, so they show as assumed until the person says. *Use it when a value is a fair guess for most firms but not known for this one (a thesis's financing).* |
| `line` | words, optional | In a table written as text: the line's own words. |
| `under` | words, optional | The heading the line sits under. |
| `suggested` | true or false, optional | A line the kit only suggests, shown for the person to keep or drop. *Use it when the line suits many firms but should be the person's choice.* |
| `off` | true or false, optional | Starts switched off on its row, so a workflow that reads its table row by row passes it by until the person switches it on. Only a new row starts off: an update never changes a row's switch. *Use it when the firm follows a source that should not be read yet: one that turns readers away, one waiting on its own search.* |

### rules.yaml

A kit's own lines (kit API 4), beside module.yaml for the module and in an agent's folder for that agent. An install puts them in, switched on; an update replaces each by its key and never touches the firm's own; the firm switches one off, never deletes it.

**Use it when** the module ships boundaries or How to work lines of its own.

| Key | Holds | What it is |
| --- | --- | --- |
| `boundaries` | a list of boundaries | Its boundaries: see A boundary. |
| `how` | a list of How to work lines | Its How to work lines: see A How to work line. |

### A boundary

One of the kit's lines in rules.yaml: Never or Ask first, for what code can match of a call (what it does, through what, to whom, which sites, tables and fields, and whether on its own). It never names a row's values: that is a rule of the module.

**Use it when** the module does something that leaves the firm or cannot be undone (sends mail, pays, deletes), and the person should be asked first or it should never happen.

| Key | Holds | What it is |
| --- | --- | --- |
| `key` | words | Its lasting name, by which an update replaces it. |
| `side` | one of `never`, `ask` | never: refused before it runs, naming the line. ask: a card in its words first, even where no gate would ask (never for a plain read). A May stays the firm's to give. |
| `does` | a list from `read`, `change`, `remove`, `send`, `reach`, `sign_in` | What it covers: read, change, remove, send, reach (open a site), sign_in (sign in to an account). |
| `through` | a list of words, optional | The tools or connectors it covers (gmail, browse); left out, any. |
| `to_inside` | a list of words, optional | Domains inside the firm it covers, for a send. |
| `to_outside` | a list of words, optional | Domains outside the firm it covers, for a send. |
| `to` | a list of words, optional | Whole addresses it covers, for a send. |
| `sites` | a list of words, optional | Sites it covers, by host. |
| `tables` | a list of words, optional | The kit's own tables it covers, by name. |
| `fields` | a list of words, optional | The kit's own fields it covers, by name: a change to them alone (does change). |
| `on_its_own` | true or false, optional | Only what Alpha does on its own: an automation's run, its script, the task it woke and any task that one handed on; never the person's own asks. *Use it when the person may do it when they ask, but Alpha should not do it unasked.* |

### A How to work line

One of the kit's lines in rules.yaml: how the work is done, in words Alpha follows in that place. Nothing in code holds it.

**Use it when** the module's work has a way the firm wants it done that no table or check can say: a tone for letters, what to look at first.

| Key | Holds | What it is |
| --- | --- | --- |
| `key` | words | Its lasting name, by which an update replaces it. |
| `words` | words | The line, in plain words Alpha follows. |

## Tests

Guide topic `tests`: a module's tests, on made-up rows and recorded answers, and what each run should leave.

### A test

tests/<name>.yaml: one case `pnpm kit test` runs in a world of its own: a workflow or a script, the made-up rows it starts from, the pages and connection reads it meets, the model's recorded answers, and the rows it should leave. A refusal by a wall fails it.

**Use it when** the module promises something that can be shown on made-up rows: each line of how we'll know it works that a test can hold.

| Key | Holds | What it is |
| --- | --- | --- |
| `automation` | words, optional | The workflow it runs, by name (run as its author asking, so a paused one runs). |
| `script` | words, optional | Or a script it runs, by path: scripts/<name>/run.js. |
| `input` | a map of names to any value | What the run is handed in alpha.input. A row's button is handed its row as row: { table, name }, one of the rows the case seeds, by its name; the run gets it as the button gives it, { id, table }. |
| `rows` | a map of names to list of map of names to any values | Made-up rows put in before it runs, by table: shaped like the real ones, never copies of the firm's rows. A relation is given by the name of a row the case seeds in the table it points at. |
| `pages` | a map of names to any value | By address: what browser.open or browser.extract gets there; { fail, kind } fails as a site would (blocked, sign_in, gone). *Use it when the run reads the web.* |
| `connections` | a list of the keys below | Connections it makes, each with its reads answered from what is recorded; a read with no answer fails the case. *Use it when the run reads through a connector the kit names in uses.* |
| `connections[].connector` | words | The connector, by name. |
| `connections[].account` | words | The account it is, as the firm calls it. |
| `connections[].state` | one of `connected`, `needs_sign_in`, `broken`, `paused`, `waiting`, optional | Its state; connected when left out. |
| `connections[].reads` | a list of the keys below | What its reads give. |
| `connections[].reads[].read` | words | One of the connector's reads, by name. |
| `connections[].reads[].input` | a map of names to any value, optional | The input it answers, as far as it says; left out, any. |
| `connections[].reads[].answer` | any value | What that read gives. |
| `answers` | a list of the keys below | The model's answers, recorded once with --record and replayed from then on. *Use it when the run asks the model (documents.extract, judge, words).* |
| `answers[].key` | words | Which question, as `pnpm kit test --record` wrote it. |
| `answers[].about` | words | The start of the question, to read. |
| `answers[].answer` | any value | The model's answer, as recorded. |
| `expect` | the keys below | What the run should leave: its end, its words, its result and the rows it holds. |
| `expect.state` | one of `ok`, `failed`, `stopped` | How the run ends: ok, failed or stopped; ok when left out. |
| `expect.words` | words, optional | A pattern (a regular expression) the run's words match. |
| `expect.result` | any value, optional | What the script returns, as it returns it. |
| `expect.rows` | a map of names to list of map of names to any values | Rows the run leaves, by table: each found by the values given, which it must hold. |
| `expect.tasks` | a list of the keys below, optional | Tasks open on the list after the run, each found by its title (a pattern), and its due day, priority and the row it is on (by the row's name) where given; [] for none at all. |
| `expect.tasks[].title` | words | A pattern its title matches (Look at vite 9). |
| `expect.tasks[].due` | words, optional | The day it is due, like 2026-12-14. |
| `expect.tasks[].priority` | one of `high`, `normal`, `low`, optional | Its priority. |
| `expect.tasks[].on` | words, optional | The row it is on, by the name of a row the case seeds or the run lands. |
| `then` | a list of the keys below | Runs after the first, in the same world: each with what the sites and connections show by then, what the person did in between, and what it should leave. *Use it when the second run matters: a reader meeting a new listing, a changed one, one gone, or a row the person changed.* |
| `then[].input` | a map of names to any value, optional | Its input, when it differs. |
| `then[].pages` | a map of names to any value | What the sites show by then. |
| `then[].reads` | a map of names to list of the keys belows, optional | What the connections' reads give by then, by account; left out, as before. |
| `then[].reads.*.read` | words | One of the connector's reads, by name. |
| `then[].reads.*.input` | a map of names to any value, optional | The input it answers, as far as it says; left out, any. |
| `then[].reads.*.answer` | any value | What that read gives. |
| `then[].change` | a map of names to list of the keys belows | Values the person typed over rows before this run, by table. |
| `then[].change.*.row` | a map of names to any value | The row, by values it holds. |
| `then[].change.*.set` | a map of names to any value | The values the person typed. |
| `then[].remove` | a map of names to list of map of names to any values | Rows the person removed before this run, by table. |
| `then[].expect` | the keys below | What the run should leave: its end, its words, its result and the rows it holds. |
| `then[].expect.state` | one of `ok`, `failed`, `stopped` | How the run ends: ok, failed or stopped; ok when left out. |
| `then[].expect.words` | words, optional | A pattern (a regular expression) the run's words match. |
| `then[].expect.result` | any value, optional | What the script returns, as it returns it. |
| `then[].expect.rows` | a map of names to list of map of names to any values | Rows the run leaves, by table: each found by the values given, which it must hold. |
| `then[].expect.tasks` | a list of the keys below, optional | Tasks open on the list after the run, each found by its title (a pattern), and its due day, priority and the row it is on (by the row's name) where given; [] for none at all. |
| `then[].expect.tasks[].title` | words | A pattern its title matches (Look at vite 9). |
| `then[].expect.tasks[].due` | words, optional | The day it is due, like 2026-12-14. |
| `then[].expect.tasks[].priority` | one of `high`, `normal`, `low`, optional | Its priority. |
| `then[].expect.tasks[].on` | words, optional | The row it is on, by the name of a row the case seeds or the run lands. |

## Sources

Guide topic `sources`: the other modules' tables, the connectors and the sites a module reads through.

### A source

Another kit's or module's tables the module's fields relate to, its scripts read or its workflows run on, or a connector its scripts read through (connections.list and connections.read). It reads nothing else of theirs, and a change that deletes or renames what it reads is put on a card first (rule M9).

**Use it when** the module's work reads rows another module keeps (Jobs reading Customers), or a system the firm already runs (QuickBooks).

| Key | Holds | What it is |
| --- | --- | --- |
| `kit` | words, optional | Another kit, by name. |
| `module` | words, optional | Another module made in this Alpha, by name (a kit never names one). |
| `connector` | words, optional | A connector, by name (quickbooks). |
| `min` | words, optional | The kit's version it needs at least. |
| `tables` | a list of words | The tables of that kit or module it reads, relates to or runs on, by name. |

### Reading through a connector

A script reads a connector it names in uses through its connections, read only, never a change; the workflow says connections.read in effects and the connector in needs: under connectors where none of it works without, under some_rows where only some rows of its list read through it. A person's own sources (mail, files, a computer) leave out what the never-use list matches before anything lands; a business system the firm keeps its records in is read whole.

| | What it is |
| --- | --- |
| `alpha.connections.list(connector)` | the connections of a connector the kit names in `uses` (QuickBooks: one a client company) |
| `alpha.connections.read(connection, read, input)` | one of a connector’s reads through one of its connections, for a connector the kit names in `uses`: only a read, never a change; the automation names it in effects. |
| `alpha.connections.act(connection, tool, input)` | a write or a send through one of a connector’s connections (Gmail’s send, a change in a business system), for a connector the kit names in `uses`; the workflow names it in effects. The first asks the person on a card in the connector’s words and the step waits, going on after their yes; three unchanged yeses offer Always for that workflow and that tool. In Logs, and Revert takes it back where the connector can. |

Sites its scripts read with no card are listed in module.yaml's network. A document filed in Alpha is read with documents.read and documents.extract, and placed on a row as one of the kinds its table takes (documents).

## Agents

Guide topic `agents`: an agent a kit carries, its head, its folder, its routines and its lines.

### An agent

One of the team a kit carries, in agents/<key>/: AGENT.md with its name, title, description and model on top and its instructions below, beside skills/, files/, automations/ (its routines, on a clock: An agent's routine) and rules.yaml (its own lines). Alpha's own agents ship the same way.

**Use it when** the kit's work needs a teammate with knowledge of its own, asked by others or woken by the module's automations. Work that only needs judgement wakes the Chief of staff instead.

| Key | Holds | What it is |
| --- | --- | --- |
| `key` | words, optional | Its lasting name in its source, so an update finds it; left out, its folder's name. |
| `name` | words | What people call it, as its avatar says it. |
| `title` | words | Its job in a few words: Learns how you work. |
| `description` | words | When to use it: every agent reads this to decide whom to ask. |
| `model` | words, optional | The model it runs on, one Alpha knows; left out, the desk's. *Use it when its work needs a different model from the rest (a quick reader, a careful judge).* |

### An agent's folder

| | What it is |
| --- | --- |
| `AGENT.md` | Its head (the keys below) between --- lines, then its instructions. |
| `skills/<name>/SKILL.md` | Its how-tos, never code. |
| `files/` | Files it reads. |
| `automations/<name>.md` | Its routines, on a clock only (An agent's routine): what a changed row, a filed document or a row reaching a state starts is its module's work, a step of a workflow in the module's workflows/ that wakes it (wakes: <key>). |
| `rules.yaml` | Its own boundaries and How to work lines. |

### An agent's routine

Work an agent does by itself on a clock: agents/<key>/automations/<name>.md, its front matter saying when, what it runs and what it may touch, and its body the brief. A module's own standing work is a workflow (A workflow).

**Use it when** an agent should look at something on a clock of its own: a morning read, a weekly summary. What a changed row, a filed document or a row reaching a state starts is its module's work, a workflow.

| Key | Holds | What it is |
| --- | --- | --- |
| `name` | words, optional | What the person calls it; left out, its file's name. |
| `description` | words, optional | One line on what it does, for its agent's page. |
| `trigger` | On a clock, or On a pattern, or When a row changes, or When a row becomes a state, or When a document is filed, or a row's button, or a list of them | When it runs: one of the triggers below, or a list of them. |
| `runs` | the keys below, optional | Its script and what it is handed; a routine that only wakes its agent may go without. *Use it when the work is the same every time and code can do it (read a list, land rows, work out a figure).* |
| `runs.script` | words | Its script, as scripts/<name>/run.js. |
| `runs.input` | a map of names to any value, optional | What the script is handed in alpha.input, besides its settings. |
| `makes` | the keys below, optional | A tab it makes in place of a script: its maker run row by row in one run, a row whose maker read nothing that changed since its kept result skipped, and at its minutes it stops and carries on next time. *Use it when a tab should be ready before anyone opens it: last month's statement on each client, made on the 1st.* |
| `makes.tab` | words | One of the module's tabs, by key. |
| `makes.where` | a map of names to any value, optional | Only the rows whose fields hold these values. |
| `makes.choice` | a map of names to words, optional | Each chooser's pick by its key; last is the newest it offers. |
| `wakes` | true or false, or words | Hands what it found to an agent, as a task: true is the Chief of staff (until a person picks another on Setup), or the key of one of its kit's agents; in an agent's own folder, true is that agent. *Use it when the work needs judgement (words to weigh, a reply to write), which a script cannot do; its script, when it has one, only looks and says whether to wake.* |
| `touches` | a list of words, optional | The tables it may write, a wall; left out, its own module's tables. *Use it when it writes a table of another module, or must be held to fewer than its own.* |
| `effects` | a list of words, optional | The calls with an effect it may make (draft.email, browser.open, connections.read, connections.act, rows.remove); any other is refused before a card. Left out (an older file): allowed, and said in the run. *Always, for a run that reads the web or a connection, acts through a connection, removes a row, or drafts mail.* |
| `needs` | the keys below | What it depends on, checked at install and shown when missing. *Use it when it cannot run without a connection or another module's table.* |
| `needs.connectors` | a list of words | Connectors none of it works without: a run does not start until each is connected. |
| `needs.some_rows` | a list of words | Connectors only some rows of the list its first step reads need (a LinkedIn search among other sites). Without one the run goes on and the other rows are read; the script throws for a row that needs it, saying it isn't connected. *Use it when its list holds rows of more than one kind, and not every kind is read through that connection.* |
| `needs.tables` | a list of words | Tables it needs, by name. |
| `input` | a map of names to the keys below, optional | Its settings by name, each with a default, shown on Setup as a form; a value may come from a setup row. *Use it when a number the person may change sits in the work (days before due, an amount): never a constant in the script.* |
| `input.*.default` | any value, optional | Its value until the person changes it. |
| `input.*.about` | words, optional | What it is, in a line. |
| `input.*.setup` | the keys below, optional | The setup row its value comes from. |
| `input.*.setup.table` | words | A setup table. |
| `input.*.setup.key` | words | Its row, by key. |
| `input.*.setup.field` | words | The field holding the value. |
| `budget` | the keys below | How long one run may take and how many a day: 15 minutes and 24 runs when left out. *Use it when a run reads a long list or makes a tab for many rows.* |
| `budget.minutes` | a number | The longest one run may take. |
| `budget.runs` | a number | The most runs in a day. |
