# 30 Nov 2026: UI standardisation step 6, 3D charts

Kenil's call on row 36 was "Take, designed properly first". The design (a canvas of five boards)
and a plan of ten calls went to him; he said to start, and the calls went as recommended (3D
points left for later). Building showed that tables have not offered Chart as a layout since
25 Oct, so 3D would have shown on Settings › Usage alone; on his word ("yes, for module pages
too") the page kit draws it as well.

- `window/src/ui/chart-3d.tsx`: `scene()` (no perspective, the floor's size fixed whatever the
  column count, rows by total with the largest at the back, the farthest drawn first) and
  `Columns3D` (drag or Shift and the arrows, a quarter turn either way, tipped 8° to 52°; Reset
  view; arrows between columns, Enter picks; drawn at the card's own width so its words keep
  their size; no box where a value is nothing).
- `ui/chart-card.tsx`: `lookOffer()` puts 3D columns last, under a 3D heading, only where the
  columns have two or more parts; never the first look. The one Select shows an `<optgroup>`
  under its heading.
- The look picked is kept per chart, per person: the layout's `chartLook` (a table's id, or
  `usage`), kept as `chart_look:` preferences and forgotten with its table.
- A saved table Chart view with a group and a date splits the months by the group, and a
  column's part (flat or 3D) shows its rows with a rule for each side.
- The page kit: `core/src/pages/frame/chart3d.js`, loaded after doc.js, gives a bar chart of two
  or more series (no line, no right axis) Flat and 3D beside it, Flat first, scaled to the
  tallest single column.
- Rule L55; tests in `ui/chart-3d.test.ts`; the server test round-trips `chartLook`.
