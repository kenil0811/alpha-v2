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
