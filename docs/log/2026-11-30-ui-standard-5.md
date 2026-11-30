# Needs you as a list, and an app's card on Home

30 Nov. Step 5 of the UI standardisation, from its doc and Kenil's nine calls (all as
recommended), the designs redrawn on his word to the contributor's proposal (rows 32 and 34).

First a journey, as he asked on row 34: a-many-cards-wait makes three cards wait at once (two
decisions and an email to send), each saying its kind, and answers them one by one until none is
left. It passed on its first run, $0.13 (docs/journeys/2026-11-30-0955-a-many-cards-wait-alone.md).

Needs you is a list sized to its rows (O1, U43): each card and sign-in one row, what it says, its
kind as a tag (in place of the proposal's Now, Today and Later, which stay with row 33), and its
answer at the row's end: the tick and the cross for yes or no to one thing, Send for a send (a
draft as drafted), Sign in, or Open for a card with choices of its own, which opens under its row;
then the chat icon. What it says opens the card beside. Past three rows the rest open inside it.
The faces and the page numbers went.

An app's card on Home (O4, V4, M9): a connector's table says what its card holds (TableSpec.home:
Mail in Gmail and Outlook, Events as Calendar, Contacts), and the core offers one for each such
table a connected connector fills (`modules/home-apps.ts`, `/api/home/apps`). Add at Home's top
right puts one on, each person's own; it is square, its number first (rows new since the person
last opened the table, marked when they read it, or today's in their own day), then its drafts
waiting in Needs you and its newest line; a click shows the newest lines inside it, each opening
beside Home, never away from it (Kenil's look: a mail first opened on the Mail page); its ⋮ or a
right-click gives Setup beside (a new kind the one opener opens, `#/module-setup/<id>`), Open and
Hide from Home, with Undo. The
proposal's one tick that sends every draft is left out (call 9, L51). QuickBooks has no table, so
it has no card.

Rules: ui-rules O1 changed, O4 new; a look wall holds Needs you to a list with no pager or faces;
POST /api/home/apps/:table is named as no door (a person's preference).

On Kenil's word while looking (S11, new): a side panel closes on a click outside it, anywhere,
unless the click does something of its own (a link, a button, a field, a row: another opens in its
place) or lands on what floats over the window. The assistant stays open until closed (A5). A form
in a side panel (Add a row, a field's source) closes the same way.

And on his word (O5, new): Home's cards are his to arrange like a canvas. Home is a grid of 48
columns and 8px rows; a card is dragged by the grip at its top and dropped anywhere, snapping to the
grid, and stays where it is put, gaps and all, a card it lands on moving down out of its way
(`arrange` in CardGrid.tsx). Places are kept per person by the core (the layout's cardPlace) beside
the widths, which gain a sixth: an app's card starts a sixth wide. A first try that only reordered
the cards did not do what he meant.

After the push, on his look (30 Nov 11:45): a Needs you card opens beside the page (opened kind `card`, CardPage in the panel titled by its words) and a task on Tasks opens beside too, its list in sight (L14); Tasks' Setup tab stays a screen.
