# 8 Dec 2026: Files from a conversation

Step 3 of the 8 Dec plan (export, voice, files), on Kenil's yes to the proposal (21:35), with the
docx and marked libraries (both MIT).

- **The journey first** (`journeys/a-file-from-a-conversation.yaml`): a made-up business connection,
  Ledger (`journeys/fixtures/connectors/ledger`), holds 12,000 made-up customers and 3,000 invoices
  of two or three lines each. Priya, a member, asks for them as Excel. Its checks
  (`core/src/journeys/export-checks.ts`): the file holds every row (12,000, 3,000 and 7,500, read
  back from its bytes), its About sheet first; the agent never called the read itself; the file
  opens for Priya and for nobody else, the owner included, in the window or through an agent; Logs
  says who and how many rows.
- **One new tool, `export`** (`engine/tools/export.ts`). Its sheets read a connection's reads (by
  the door a module's script reads through, so the never-use list and B1 hold), a query on Alpha's
  tables, or a file the agent wrote in its own folder (as it is, or its Markdown as Word or a PDF).
  Only on the person's own words this turn, quoted; never a teammate's ask, a subagent or an
  automation's work. Rows never go as Word or a PDF.
- **The writer** (`made/`): code puts every row in. An object in a row becomes dotted columns; a
  list in a row its own sheet, each line carrying its row's Id. An About sheet first. CSV when asked,
  or beside the workbook for a list past Excel's limits; several files as one zip. The model gets
  the counts and each sheet's first three rows. It runs beside the conversation: the tool waits as a
  run does (`run_wait_seconds.export`, 90), then the file comes by itself. A making cut short by a
  stop is failed, with Retry; Retry makes it again in code as a new making.
- **Kept for its person** (`files.made_for`, `made_files`, migration 22): every door to a file checks
  it (its bytes, view, pages, pictures, Settings › Files, an import, the file tool, a row). Closing
  these found that `/api/pictures/:hash` served any stored file, and that the file tool and an
  import found files by name for anyone. Rule F1, with its test.
- **Boundaries gain export**, named by the connection it reads (`ledger.export`), else `export`.
- **The window**: the file line (`ui/file-line.tsx`, on #/parts) under the reply once the reply is
  in, counting while it reads and turning into the file, with Retry; its name saves the file (the
  Mac app puts it in Downloads and says so). Opened from Settings › Files, the file lists its
  sheets, their rows and where each was read; Settings › Files says Made for you, with Delete in its
  ⋮ (ui-rules A13). The file's button is now Export, as W2 says. On Kenil's look: the name opened
  the file beside the conversation, and the line came before the reply above it.
- `journeys/checks.ts` passed the 600-line wall: a connection's checks moved to
  `connection-checks.ts`.

The tests found three bugs on the way: the About sheet's date (a date style takes no zone's name),
a list wrapped in an object (`{ QueryResponse: { Invoice: [...] } }`) taken as one row, and the
zip's read-back counting SheetJS's own marker.

Taking the shots found a bug from step 2: in a browser tab (a server Alpha, a member), leaving a
screen with a message box called the Mac app's mic to stop, which threw outside the app and took
the window down to a blank page. A Mac app call outside the app is now refused as a promise, and
the mic only stops itself in the app (`macApp.ts`, `ui/speak.tsx`, with a test).

Kenil's PDF ask found two more: a PDF never printed (Alpha's browser waits for a page to say it
has drawn itself, and the written file's page never said so, so every PDF timed out after 30 s),
and the export's step said "Worked on it" (now "Made the file …"). On his yes (23:41), two walls
moved: a question card he answers in his own conversation counts as asking for a file, its answer
quoted as a message is (never a teammate's turn or an automation's card); and rows go as Word or a
PDF too, the About and each list as a table (`made/tables.ts`), its header on every page, a list of
more than six columns on its side.

The journey passed on the real model in 19 s, $0.37: every row in the file, no read through the
model, the owner's file tool refused (`docs/journeys/2026-12-08-2205-a-file-from-a-conversation-alone.md`).
