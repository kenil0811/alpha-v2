<!-- Made from kit-sdk by pnpm kit-api: never edited by hand. -->
Pages: what a page is, its head, what its script is handed, the blocks it draws with and the look it keeps.

A page: pages/<name>.html: a head that says what kind of page it is, and a script that calls alpha.page(async () => [ ...blocks ]), reading the module's own rows. It draws with the page kit's blocks alone, in Alpha's look, reaches nothing outside its frame, writes nothing itself, and prints to PDF. Use it when the person needs the whole picture of the module at once (a dashboard, a monthly report), or each row needs a page of its own (a tab). To scan and sort rows, a list of the table instead.
- blocks (a list of any value): The blocks it draws.

Its head:
- <title>: Its name, as the module's menu and its tab say it. Always.
- <meta name="alpha-front">: The module opens on it. Use it when it is the module's front page: what the person should see first.
- <meta name="alpha-record" content="<table>">: It belongs to each row of one of the module's own tables: drawn on that row's page, with alpha.record its row's id. Use it when each row needs it, and it is not a tab of its own (a tab is listed in module.yaml).
- <meta name="alpha-print" content="landscape">: It prints across the paper. Use it when it is wide: a table of many columns, a chart of a year.
- <meta name="alpha-look" content="document">: Drawn as a document: small section labels, soft tiles and bare tables, printed on white. Use it when it is a report or a statement to read and print, rather than a screen to work from.

What its script is handed:
- alpha.page(async () => [ ...blocks ]): Draws the page: the blocks it returns, again whenever the rows change.
- await alpha.rows(table): The module's own rows of a table: each { id, values by field name (a kit's by key), kinds (stated, computed…), at: when it was added }.
- await alpha.history(table, field): Each row's values of that field, oldest first: { row, changes: [{ value, at }] }.
- alpha.input(name, { options, label?, value? }): A chooser above the page (a month, a client): its value now, the first option until the person picks another.
- alpha.open({ table, rows } or { table, row }): Opens rows in the window beside the page.
- alpha.fmt(value, unit): A number, a date or money written as the window writes it.
- alpha.money({ amount, currency }): Money written as the window writes it.
- alpha.record: On a row's page (alpha-record): the row's id; none elsewhere.
- await alpha.row(): On a tab or a row's page: the row, its values by field key, each relation by name, and the rows of any table that link to it.
- await alpha.tab(): On a made tab: what its maker made for the row and the pick shown, each value { value, source, key }, with asOf; null until it is made. Hand the value itself to a block.
- alpha.printing: true while the page is printed or looked at.

A value: What a block draws: a number, words, a date ('2026-10-20', drawn as 20 Oct), money, or a value with its source. Drawn as the window draws it, with its unit. Use it when any block shows a figure, a date or a name.

A value with its source: A value that knows where it came from: a made tab's value as alpha.tab() gives it, or one row's field as { value, source: { table, row, field } }. A click opens its source beside the page, a double-click edits it in place (on a tab, in the person's own version), and a chart's bar or point opens it too. Always, where a value comes from a row or a tab: hand the value itself to the block, never only its number, so the person can see where it came from and edit it.
- value (any value): The value itself.
- source (the keys below, optional): Where it came from: one row's field.
- source.table (words, optional): The table it came from.
- source.row (words, optional): The row.
- source.field (words, optional): The field.
- key (words, optional): A made tab's value's key, as alpha.tab() gives it.

Money: An amount with its currency, as a money field holds it. Use it when the value is money: it is drawn as money ($1.2K) in every block.
- amount (a number): The amount.
- currency (words, optional): Its currency, as GBP or USD.

What a click opens: Rows the window opens beside the page on a click: { table, rows } for a list of them, { table, row } for one, with field when the value drawn is that row's field. A row's value also gives Open and Delete on a right-click. Use it when a figure on the page stands for rows the person may want to see (the jobs behind a total).
- table (words): The table.
- rows (a list of words, optional): Rows to open as a list, by id.
- row (words, optional): One row, by id.
- field (words, optional): Its field: the value then opens that row on a click and edits on a double-click.

A change: How much a figure moved, and against what: drawn as +12% on last month, good or bad by which way is better. Use it when a figure means more beside where it was (on last month, on last year): give a list for several.
- value (a number, or Money): How much it changed: plus or minus.
- unit (words, optional): Its unit.
- label (words, optional): What it is against: on last month.
- better (one of `up`, `down`, optional): Which way is good: up (more sales) or down (fewer late jobs); up when left out.

The heading block, written { heading: 'This week', … }: A title over the blocks after it, kept with the next block on paper; level 1 is the page's own title. Use it when the page has parts: one heading each. A report reads best as sections instead.
- heading (words): The title.
- level (`1`, optional): 1: the page's own title.
- note (words, optional): Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page.
- aside (words, optional): Words at its right: a date, a total.
- asideNote (words, optional): A note under the aside.
- open (What a click opens, optional): What a click on the title opens, when it shows one row.
- asideOpen (What a click opens, optional): What a click on the aside opens.

The text block, written '…' or { text: … }: A paragraph of words; a bare string is one too. Use it when a line of words helps the figures: what changed, what to do next.
- text (a value): The words, or a value with its source.

The stat block, written { stat: { … } }: One figure with its label, as stats draws each. Use it when one figure stands alone; several in a row are stats.
- label (words): What the figure is.
- value (a value): The figure.
- unit (words, optional): Its unit: %, h, mi.
- of (a value, optional): What it is out of: 3 / 5.
- change (a change, or a list of them, optional): How it moved: a change, or a list of them.
- tone (one of `good`, `warn`, `bad`, optional): good, warn or bad.
- note (words, optional): A few words under it.
- open (What a click opens, optional): What a click opens: see What a click opens.

The stats block, written { stats: [ … ] }: A row of figures, each a label, a value, what it is out of, how it moved and a tone: label, value, unit, of, change, tone, note, open. Use it when the page leads with the few numbers that matter most: this month's total, jobs open, late.
- label (words): What the figure is.
- value (a value): The figure.
- unit (words, optional): Its unit: %, h, mi.
- of (a value, optional): What it is out of: 3 / 5.
- change (a change, or a list of them, optional): How it moved: a change, or a list of them.
- tone (one of `good`, `warn`, `bad`, optional): good, warn or bad.
- note (words, optional): A few words under it.
- open (What a click opens, optional): What a click opens: see What a click opens.

The chart block, written { chart: { … } }: Bars, lines or both over the same rows, with Chart or Table beside it; a value with its source opens it from its bar or point, and bars of two or more series also stand in 3D. Use it when five or more values run over time or compare items: costs by month, jobs by plumber.
- title (words, optional): Its title.
- note (words, optional): Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page.
- kind (one of `line`, `bar`): line for a level over time; bar for amounts by period or kind.
- rows (a list of map of names to any values): The rows, one per x: each its x and a value per series.
- x (words): The key of each row along the bottom: a month, a date, a name.
- series (a list of the keys below): What it draws: each a key of the rows, with its label, unit, kind, axis and how.
- series[].field (words): The key of each row holding its values.
- series[].label (words, optional): Its name in the legend.
- series[].unit (words, optional): Its unit: %, h, mi.
- series[].kind (one of `bar`, `line`, optional): bar or line, to mix the two; the chart's kind when left out.
- series[].axis (`right`, optional): right: on an axis of its own, a line over bars.
- series[].how (words, optional): How its values were worked out, in every value's tip.
- target (the keys below, optional): A dashed goal line. Use it when the figure has a target the person watches.
- target.value (a number): The goal.
- target.label (words, optional): Its words.
- current (words, optional): The x whose bars stand out, the rest dimmed: this month.
- stacked (true or false, optional): Bars of several series stacked into one column a row. Use it when the series add up to a whole (costs by kind).
- from (words, optional): Where its values come from, in every value's tip.
- how (words, optional): How they were worked out, in every value's tip.

The table block, written { table: { … } }: Rows and columns of values, numbers to the right, rows past five folded under All N. Use it when several items are compared on a few values each: line items, a ranking, a statement.
- title (words, optional): Its title.
- note (words, optional): Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page.
- columns (a list of the keys below, optional): Its columns; left out, the first row's keys.
- columns[].field (words): The key of each row it shows.
- columns[].label (words, optional): Its heading; the key when left out.
- columns[].unit (words, optional): Its unit: %, h, mi.
- rows (a list of map of names to any values): The rows: each cell a value, or { value, of, tone, open, note }.
- fold (true or false, optional): false shows every row; otherwise rows past five fold under All N. Use it when every row matters at a glance (a short ranking).

The list block, written { list: { … } }: Lines of words, each with a tone and what a click opens. Use it when items are read rather than compared: what is overdue, what to do next.
- title (words, optional): Its title.
- note (words, optional): Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page.
- items (a list of the keys below): Its lines.
- items[].text (words): The line.
- items[].tone (one of `good`, `warn`, `bad`, optional): good, warn or bad.
- items[].open (What a click opens, optional): What a click opens: see What a click opens.
- fold (true or false, optional): false shows every row; otherwise rows past five fold under All N. Use it when every row matters at a glance (a short ranking).

The card block, written { card: { … } }: A few words in a box of their own. Use it when a short message should stand apart from the figures.
- title (words, optional): Its title.
- text (words): Its words.

The section block, written { section: { … } }: One card holding a part of the page: its name in its head, its blocks inside. Use it when a page is a report of several parts: draw each as a section.
- title (words): Its name, in the head of its card.
- note (words, optional): Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page.
- aside (words, optional): Words at the right of its head.
- blocks (a list of any value): The blocks inside it.

The grid block, written { grid: { … } }: Blocks side by side, one under another on a narrow window. Use it when two or more small blocks read best together (two charts to compare).
- columns (a number, optional): How many across, 1 to 4; 2 when left out.
- blocks (a list of any value): The blocks side by side.

The button block, written { button: { … } }: A button that asks Alpha in the person's words (says), or on a row's tab runs the row's own button (runs); drawn on a look, never pressed then, and left off paper. Use it when the person should act from the page. To set a field of the row, a form instead.
- label (words): What it says.
- says (words, optional): Words it sends to Alpha as the person's own, from this page. Use it when the person should be able to ask for work about what the page shows (Draft this month's insights).
- agent (words, optional): One of the module's agents, asked instead of Alpha.
- runs (words, optional): On a row's tab: the row's button of that name, run on this row as the person. Use it when the row's tab should offer the row's own button (Add the next month).

The form block, written { form: { … } }: On a row's tab: boxes for some of the row's fields, set as the person on Save through the window's own door (a choice picked from its choices); with adds, a new row of a table that links to it. Use it when the person should change the row, or add to it, without leaving its tab.
- fields (a list of words): The fields, by name.
- label (words, optional): What its button says; Save when left out.
- adds (words, optional): A table that links to this row: the form adds a row of it each time, linked to this row. Use it when the person keeps adding to the row from its tab: notes, payments, visits.

The pairs block, written { pairs: { … } }: Rows of a label and its value, as a statement reads. Use it when a few values each need their name beside them: a summary, a statement's totals.
- title (words, optional): Its title.
- note (words, optional): Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page.
- items (a list of the keys below): Its rows.
- items[].label (words): What it is.
- items[].value (a value): Its value.
- items[].unit (words, optional): Its unit: %, h, mi.
- items[].note (words, optional): A few words after it.
- items[].tone (one of `good`, `warn`, `bad`, optional): good, warn or bad.
- items[].change (a change, or a list of them, optional): How it moved: a change, or a list of them.
- items[].open (What a click opens, optional): What a click opens: see What a click opens.

The bars block, written { bars: { … } }: A few items side by side, each a bar as tall as its share of the largest. Use it when up to eight items are compared on one value: spend by supplier.
- title (words, optional): Its title.
- note (words, optional): Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page.
- items (a list of the keys below): Its items: the first eight are drawn.
- items[].label (words): What it is.
- items[].value (a value): Its value.
- items[].unit (words, optional): Its unit: %, h, mi.
- items[].note (words, optional): A few words under it.
- items[].change (a change, or a list of them, optional): How it moved: a change, or a list of them.
- items[].open (What a click opens, optional): What a click opens: see What a click opens.

The callout block, written { callout: { … } }: A paragraph or a few, set apart with a rule at their left. Use it when a finding or a caution should be read before the figures.
- title (words, optional): Its title.
- text (words, or a list of them): A paragraph, or a list of them.
- note (words, optional): A note under it.

The flow block, written { flow: { … } }: The steps of a piece of work in order, each a tile marked as following the last. Use it when the page shows where something stands in a process: a job from quote to paid.
- title (words, optional): Its title.
- note (words, optional): Help for its title, in the ⓘ beside it (printed under it): never a sentence on the page.
- steps (a list of the keys below): Its steps, in order.
- steps[].label (words): The step.
- steps[].note (words, optional): A few words on it.
- steps[].tone (one of `good`, `warn`, `bad`, optional): good, warn or bad.
- steps[].open (What a click opens, optional): What a click opens: see What a click opens.

What a page never has: The look walls (rule C3): a page that has one is refused when kept, whoever keeps it.
- a <style> of its own: never: a page draws with the page kit's look alone, and is refused when kept with one.
- a style= on an element: never: a page draws with the page kit's look alone, and is refused when kept with one.
- a script setting a style: never: a page draws with the page kit's look alone, and is refused when kept with one.
- a colour written out: never: a page draws with the page kit's look alone, and is refused when kept with one.
- a font of its own: never: a page draws with the page kit's look alone, and is refused when kept with one.
- “kit”: never said of Alpha on a page: Alpha says module.
- “coming soon”: never said of Alpha on a page: Alpha says nothing until it can.
- “log in, log out”: never said of Alpha on a page: Alpha says Sign out, Sign in.
- “Read now”: never said of Alpha on a page: Alpha says Sync.
