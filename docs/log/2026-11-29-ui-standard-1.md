# The window's words and looks, held as one

29 Nov. Step 1 of the UI standardisation Kenil answered on 29 Nov: the rows of the review that
change the window alone (2, 3, 5 to 8, 19, 21, 23, 25, 27, 39 to 41, 48), each held where code
can hold it. Nothing a press does changed.

Words. Add with + on every create (New module keeps its name); Automations wherever the window
said schedule; Restore, organization, Sign out, verbs with no "it", Continue then Done on a story's
last step. The window's vocabulary list (`vocabulary.ts`) gained each old word, so look.test fails
on it, and on a straight apostrophe in what the window writes. Five state words for tasks and runs
(In progress, Needs you, Waiting, Done, Failed; a dropped task "Done, dropped"), sent by the core's
word maps (`STATE_WORDS`, the schedules route) so the window says them as sent. One helper writes
every date and time (`dateWords` in `time.ts`, test W5); times are 24-hour everywhere, Home's Next
included.

Looks. The cross is Cancel or Close only (`Cross`): a pop-up holds it at its head, a form after its
worded act. One Delete in ⋮ with the trash (`DeleteItem`); the agent's, the automation's, the
computer's, an account's and a token's Delete buttons moved into ⋮, and short lists (How to work,
an agent's Memory, now one short list) delete from ⋮ and edit with the tick and the cross. A load
that failed says Failed with Retry (`ui/failed.tsx`, `useLoad`, `useFailed`) instead of drawing an
empty place; a page whose thing the core refused says it is not there. The Undo notice waits while
hovered or focused. Settings' side list and New module go by their href as every link does. A card
on a board, a gallery, a list, a calendar or a map gives its row's menu on a right-click
(`table/CardMenu.tsx`). Settings › Automations' table grows with its rows; the rail's names run to
the edge; every control is 24px or more to press; the browser's tab names the page; Back up now
sits on its heading; Connections uses the shared frame; New module's title is serif.

Everyone can work it: menus read as menus and their openers say open or shut, each ⋮ named for its
thing, refusals and replies read aloud, one name per switch, the @ list a combobox, hover-only
controls shown on touch screens, an ⓘ that opens on a tap, `dvh` (S8 on), one focus look.

ui-rules: S3, S8, M2, T3, T5, T6, R8, I1, W2, W5, L13, L33 changed; L46 to L50 new.

Left as they were, on purpose: a table's foot keeps Save and Cancel in words (T3), chips keep
their ✕, the bar over ticked rows keeps its Delete, and small background loads (who is signed in,
the agents' faces, a task count) still keep quiet when they fail.
