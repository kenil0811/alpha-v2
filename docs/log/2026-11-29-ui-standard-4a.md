# One card, one fold, charts that agree

29 Nov. Step 4a of the UI standardisation, the window's half of step 4, from its doc and Kenil's
calls (calls 1 to 4 and 6 to 8 as recommended; 5 and 8 bear on 4b). Nothing a press does to the
data changed.

One card (L31). `ui/card.tsx` is the one part: a head (its name at 12px, a line under it, its marks
at the right) over a hairline, then fixed places for what it says and its ⓘ, where it comes from,
what it rests on, what can't be undone, its own parts and answers, the chat icon's box and a
refusal. The filing, draft, match and review cards now draw through those places, so they show
"Based on …" too; an answered card's page is the same card. Home's cards wear the same head
(`Group`), as does the chart card, and a module page's cards (`kit.css`) take the window's corner,
16px inside and the head over a hairline. Home's tasks show five, the rest opening inside the card.

One fold (L53, K4): `ui/fold.tsx`, its › after the words turning down as it opens, in place of
seven hand-built ones; the rail's module, a table's group, a Logs line and the interviews plugin
wear its `FoldMark`. One pager (L54, G4): `Pages` moved to `ui/pages.tsx`; a file's pages and a
form's rows step with it. The calendar and the date picker step through time and keep their own.

Charts (L19, G3 to G7). The three option colours that read as a status (the second amber, the
fourth green, the seventh red, in dark mode nearly the status colours themselves) are now indigo,
slate and orchid, for choices and charts alike; a module page's series wear the same eight, never
warn, good or bad. Every value has one tip: the value, where it comes from, how it was worked out,
as of when; on a page, in its chart's own tip. The chart card gains Columns and running total (a
second axis) and Lines, and a table's Chart view is the same card, with Show as. A page's chart
stacks its bars when it says `stacked: true`, and says its `from` and `how` in every tip.

Rules: ui-rules L19 and L31 changed, L53 and L54 new; look.test walls for the fold, the pager,
every card kind drawing through the one card, and a chart's colours and tip.
