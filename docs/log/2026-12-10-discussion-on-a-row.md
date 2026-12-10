# 10 Dec 2026: a discussion on every row

The core plan's week 1 starts with the workspace for two, built on discussion (plan doc of 10 Dec,
Kenil's answers at 00:11: anyone may change any line, agents may write too, the workspace lives on
the shared Alpha). Step 1 of 6:

- **World.** `row_says` (migration 23) and `world/discussion.ts`: say, change, remove, bring back,
  each one journal line (`discussed`, `discussion_changed`, `discussion_removed`,
  `discussion_back`; never `said`, which is a chat message) holding the line as it was and is.
  Revert puts it back (`records/revert.ts`), a removed row keeps its discussion in the trash and
  brings it back (`records/trash.ts`), and a row deleted for good takes it.
- **Doors.** `GET/POST /api/rows/:row/discussion`, `POST /api/says/:id`, `/remove`, `/back`; a
  table's view carries each row's count, last speaker and the start of the last line. Logs lists a
  person's lines with Revert; an agent's go with its turn. Agents read the view `row_discussion`
  and say a line with the `say` tool.
- **Window.** `ui/discussion.tsx` (Discussion, SayLine, SaidOn; on #/parts) in a row's panel and
  page right after its fields; the notes field and the discussion share `ui/mention.tsx`. Lists,
  boards and galleries mark each row as open tasks are marked.
- **Rules.** A7 with its test; ui-rules R13; design.md's world section.

A table's "discussion first" from the plan is not a key: the discussion comes right after the
fields everywhere, which is first for the workspace's issues and proposals.

Kenil's look (08:40): "this sort of tagging is not good. looks good otherwise", of a mention showing
as its raw link in the box. `ui/mention.tsx` now has MentionBox: the box shows plain words, each
mention its name on a soft tag drawn under the words, and keeps Markdown links behind; typing inside
a mention turns it into words, a delete that reaches one takes it whole, Enter or Tab picks the
first offer, and the box grows with wrapped lines. The discussion and the notes field both use it,
with its logic tested (`ui/mention.test.ts`).

## Step 2: who can be tagged, and what reaches them

Kenil's note (08:50) and his yes to calls 12 to 17 (08:56):

- **Members as People.** `world/members.ts` and `member_people` (migration 24): a member's People
  entry, found by name or made in People's own Contacts. People never keys the owner's own
  addresses, so the owner is tied by name.
- **For you.** `world/for-you.ts` and `for_you`: a tag in a discussion line or a notes field, a
  person field newly naming a member, a task given them; read from the write's own line and the
  version it kept, by any door (records' watch runs it before People's), never the doer's own.
  `/api/for-you`, `/seen`; seen when the row's discussion is opened; the stream's `forYou` count on
  the rail; the Mac app's notices. Home's For you card (`ForYou.tsx`, ui-rules O6).
- **The @ list.** `/api/mentions`: members, agents, rows by the start of a word of their name (a
  setup table's left out), contacts by theirs; `agent:` links open the agent. `say` is a write in
  the gate's effects, as a task is, so a tagged agent answers without a card.
- **An agent tagged** on a person's line gets a task on the row, given to it, to answer there.
- **Mentioned in** also lists rows whose discussion tags this row.
- `pnpm kit test` hands a row's button its row by name (`input.row: { table, name }`).
- Rule A8 with its test; design.md; ui-rules O6 and R13.

## Step 3: the workspace kit (in progress)

- The kit itself is Kenil's own (alpha-kenil, beside alpha-v2): seven tables, Board/Table/Roadmap,
  Open/Mine/Board/Closed and a Report form for issues, Not moving (a daily script, no model), Tasks
  from meeting notes (the workspace's agent proposes them on a card), Make it a feature (a row's
  button), its agent. Accounting was removed from Kenil's Mac Alpha on his word (an Alpha holds one
  table per name, and both had Clients).
- **Is me** (`me`), a list filter on a person field: the one looking, from `/api/me`'s person (A8's
  member in People). Issues' Mine uses it.
- **A kept field** (`kept: true`): a kit's scripts' own bookkeeping, never served to the window or
  the model's reads, never typed into (`api/kept-fields.test.ts`).
- **A board card** shows the list's first four columns that hold something, in its order, a choice
  as its pill, a count of none left off.
- **A list keeps its own layout** (T1, on Kenil's word, 10 Dec): Features' Board, Table and
  Roadmap and Issues' Report an issue (a form) draw as they were saved; another view picked on a
  saved list is a change Save keeps; All is drawn as the person last drew it (`drawing`). A form
  opens on a new row, as it is for adding. Leaving a
  board, its columns are not left behind as the list's grouping (`switched`). A date
  with no time is all day on the calendar, not 00:00. A board's columns are no "Grouped by" chip
  (T26: the chips hold the list's group), and a card leaves out a count of none.
- The kit is Kenil's, in the private alpha-kenil beside alpha-v2. Its made-up copy is
  `journeys/fixtures/kits/workspace`, with the prototype's sample product (a booking app for small
  studios) in `journeys/fixtures/builds/workspace` for build 1 of the core plan's ten. Journey
  `the-workspace-for-two`: the three workflows come in as written, and a meeting note's tasks wait
  on one card, none made before the yes (passed, 10 Dec 14:36). Its scheduler step took about ten
  minutes in each of three runs, though the card came sooner; why is not looked into yet.
- **A window never left stale** (10 Dec, the shared Alpha in Safari): the server sent every change,
  but Safari's live socket never reached it (Chrome's and WebKit's did, from the same Mac; iCloud
  Private Relay is the suspect). `listen()` now asks again every four seconds while its socket is
  not open, and whenever the tab is shown again; checked with the socket refused in WebKit: a sent
  line showed in 1.3 s and its reply in 4.8 s, no reload.

## Step 5: a script acts, Outlook sends (no daily email, on Kenil's word)

- **A script acts through a connection** (core plan A1, rule L4): `alpha.connections.act(connection,
  tool, input)` for a connector the kit names in `uses`, once the workflow names
  `connections.act` in its effects. A read stays a read. On its own, an act asks on a card in the
  connector's words (`script_act`), the step waits and the run goes again on the yes (K3); three
  unchanged yeses offer Always for that workflow and that tool (`act:<connector>.<tool>`); a Never
  refuses; a May lets it go. Each act is a `call` and a `called` line on the run, with its undo,
  so Revert on the run takes back what the connector can. A try and a kit's test act on nothing
  and say what they would have done. `modules/runs/acts.ts` (the connection calls moved there
  from `api.ts`), `connectors/acts.ts`.
- **`alpha.rows.remove(table, row)`**: a row of a table the workflow touches into the trash, named
  in effects (a new effect class, `removes`); a boundary that asks first puts it on a card.
- **Outlook drafts and sends** (A2): `draft` (a write, Revert deletes it) and `send` (outward,
  final, on a card), through Graph; its sign-in asks for `Mail.ReadWrite` and `Mail.Send`, so a
  connection made before signs in again once.
- Journey `a-workflow-sends-after-a-yes`: Gmail on recorded answers, a made-up kit
  (`journeys/fixtures/kits/order-notes`).
- **The scheduler's double run** (asked 9 Dec, fixed on Kenil's yes): a workflow that goes again
  on a yes is not also judged due by its trigger in the same tick (`resumeRuns` hands back what it
  resumed), and when that run ends well it counts as the trigger's run (`last_run_at`), so a daily
  schedule does not run it again that day. Before, a second card asked at once after the yes.
