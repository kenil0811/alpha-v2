<!-- Made from kit-sdk by pnpm kit-api: never edited by hand. -->
Lists: a table's saved lists, with their filters, sorts, groups, columns, totals, colours and layouts.

A list: A saved way of looking at a table, shared by everyone: which rows (filters, search), in what order (sorts), which columns, grouped how, with totals and colours, and a layout. A list holds no rows of its own. Use it when people ask the same question of a table again and again (Overdue, This week, By supplier). A list, never a second table: one kind of thing is one table.
- kind (one of `table`, `board`, `list`, `gallery`, `calendar`, `chart`, `form`, `map`, optional): How the table is drawn: one of the layouts below. Each person picks their own; a list a kit or an agent lays out draws it that way first.
- search (words): Words every row it keeps holds somewhere.
- filters (the keys below): Which rows it keeps.
- filters.match (one of `all`, `any`): Whether a row meets every rule (all) or one (any).
- filters.rules (a list of the keys below): Its rules.
- filters.rules[].field (words): The field, by name.
- filters.rules[].op (one of `is`, `is_not`, `contains`, `not_contains`, `starts`, `ends`, `eq`, `ne`, `gt`, `lt`, `between`, `before`, `after`, `today`, `this_week`, `next_days`, `in`, `all_of`, `none_of`, `empty`, `not_empty`, `me`): How it compares: one of the filters below.
- filters.rules[].value (words, or a number, optional): What it compares with.
- filters.rules[].value2 (words, or a number, optional): The other end of a between.
- filters.rules[].values (a list of words, optional): The choices of an in, all_of or none_of.
- sorts (a list of the keys below): How its rows are ordered, the first sort first.
- sorts[].field (words): The field, by name.
- sorts[].dir (one of `asc`, `desc`): Up (asc) or down (desc).
- group (words): The field rows are grouped by: a choice, text or a date; a board's columns, a chart's bars, a map's colours.
- folded (a list of words): The choices whose columns a board folds away at its right, each a line with its count, until a person shows it: stages nobody works from there.
- by (words): The date a calendar or a chart is laid on; a map's latitude, or its field of places ("35.2, -80.8").
- until (words): The date a calendar's item ends, for its week and day; a map's longitude.
- measure (words): The number a chart adds up; left out, it counts rows.
- hidden (a list of words): Fields it does not show.
- rows (a list of words): Exactly these rows, by id; left out, every row its filters keep.
- away (a list of words): Rows taken out of this list, by id.
- order (a list of words): Its columns, in order, by field name.
- widths (a map of names to numbers): Column widths in pixels, by field.
- frozen (a number): How many columns stay at the left as it scrolls across.
- wrap (a list of words): Fields whose words run onto more lines.
- overflow (a list of words): Fields whose long words run on into the empty cells after them; any other is cut at its edge.
- totals (a map of names to one of `sum`, `avg`, `min`, `max`, `count`, `empty`, `filled`, `unique`, `earliest`, `latest`): A total under a column, by field: sum, avg, min, max, count, empty, filled, unique, earliest or latest.
- colours (the keys below): How its rows are coloured.
- colours.tint (words): A choice whose colours tint its rows.
- colours.when (a list of the keys below): Rows coloured where a field compares so: overdue as bad, paid as good.
- colours.when[].field (words): The field.
- colours.when[].op (one of `gt`, `lt`, `eq`, `before`, `after`): How it compares.
- colours.when[].value (words, or a number): What with.
- colours.when[].tone (one of `good`, `warn`, `bad`, `accent`): The colour a row takes.

The layouts:
- table: Rows and columns, to scan, sort and edit. Use it when people compare rows field by field.
- board: A column for each choice of group, a card for each row, moved between columns. Use it when rows move through stages (New, Quoted, Won).
- list: One line a row, its name and a few fields. Use it when rows are read one after another, as a feed.
- gallery: A tile for each row. Use it when each row is best known by a picture or a few lines.
- calendar: Rows on the days of a date (by), across to until when they last. Use it when rows are things that happen on days: visits, deadlines, bookings.
- chart: Bars of rows by group, or by the months of a date (by), adding up measure or counting rows. Use it when the question is how much or how many, by kind or over time.
- form: One row at a time, as a form to fill in. Use it when people add rows one by one, often by hand.
- map: Rows as points on a map, by a field of places or by latitude (by) and longitude (until), coloured by group. Use it when rows are places: sites, jobs, customers by town.

The filters: Each rule of a list compares one field, by its kind.
- is: text: is exactly value.
- is_not: text: is not value.
- contains: text: holds value.
- not_contains: text: does not hold value.
- starts: text: starts with value.
- ends: text: ends with value.
- eq: a number or money: equals value.
- ne: a number or money: does not equal value.
- gt: a number or money: more than value.
- lt: a number or money: less than value.
- between: a number, money or a date: from value to value2.
- before: a date: before value.
- after: a date: after value.
- today: a date: today.
- this_week: a date: this week.
- next_days: a date: within the next value days.
- in: a choice: is any of values; a choice holding several: has any of values.
- all_of: a choice holding several (tags): has every one of values.
- none_of: a choice holding several (tags): has none of values.
- empty: any field: is empty.
- not_empty: any field: is filled.
- me: a person: the one looking at the list, as a list of what is theirs (Mine)
