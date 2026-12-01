# 1 Dec 2026: the page kit for reports drawn as tabs

Kenil's word of 30 Nov: a client's monthly report, drawn by a kit kept outside this repository,
goes under its clients, as a tab on each client, in line with the UI standardisation. What it
needed of the platform is here, generic.

- The page kit: `{section: {title, note?, aside?, blocks}}`, one card (L31); a heading's, a
  section's or a table's note sits in the ⓘ beside its title, printed under it (R10); a table or a
  list past five rows folds under All N › (L53), every row printed; a table cell, a pair and a
  bar open a made tab's value and edit it in its version, as a stat does; a made value without a
  source draws as its value.
- Found while looking: the kit's own el() takes no style, so a chart's key swatches, a grid's
  columns and a bar block's fills never drew; the kit now sets them with its own styled(), which
  a component is not handed.
- A field chooser of dates offers them newest first by the date, says a month's first day as
  October 2026, and picks the last full month first; a running month is still offered.
- A tab's table is found by the kit's lasting key before its name, so renaming the table keeps the
  tab. A value's source table is found from its row, and a tab's needs within its own module:
  two kits may both have Clients and Months.
- Kenil's look (1 Dec): a value clicked in a long report opened its panel out of sight, at the top
  of the page's flow, and squeezing the page moved the value away. The panel stays beside the page
  in its own place and sticks in view as the page scrolls (`PageBeside.tsx`), and the same part of
  the page is put back in view once it reflows. An empty white scrollbar WebKit drew down the
  frame's edge is gone: the frame never scrolls of its own, and says its height whenever the
  page's size changes.
- Kenil's asks (1 Dec): Key insights drafted show without Regenerate (a tab whose page asked Alpha
  is made again once what it reads changes, Latest only); and a chart's data: a bar or a point
  whose value came from somewhere opens it beside the page, and a chart has two looks, Chart or
  Table (its numbers, a line a row, each opening its source), on the same switch as Flat or 3D.
- Kenil's ask (1 Dec): a row ⌘-clicked or Ctrl-clicked in a table, a board, cards or a calendar
  opens its whole page instead of the panel beside the table (`table/page-click.ts`, L14).
