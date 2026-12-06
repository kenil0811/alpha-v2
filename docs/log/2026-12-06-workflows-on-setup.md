# 6 Dec 2026: workflows on Setup, a step's panel, each rule said once

Step 2 of the order in Kenil's notes on the 5 Dec proposal (calls 3 to 6): workflows live on
Setup, a summary first and the detail one click away, and each thing is said once.

- The Workflows tab goes. A module's workflows are the first card on its Setup (ui-rules M6, M1,
  M2): each one its name, Paused only while it is, Run now, its switch and ⋮; its sentence; its
  start, its last run and its next in one line; its steps as chips (`ui/chip.tsx`, on #/parts),
  by number and name. A click opens the steps, numbered, each with one line of what it did in the
  run shown; earlier runs live in Logs. The Automations card on Setup is gone with it. (Each chip
  first said what acts in it, Script or AI; Kenil took that off on his look: not the person's
  concern.)
- A step opens beside the page (`#/automation/<id>?step=<n>`, M7): What it does, Reads from (each
  row with how it went last run and its switch), Done by (the agent, for a step that hands a task),
  Rules (each outcome a group: what it does, what it marked last run where it marked some, where
  those rows go, its lines), What it adds or changes, Last run with Run again from this step where the run stopped
  there (`POST /api/automations/:id/again`, the same retry as the card's yes, which it answers),
  and Ask Alpha to change this step (Change this module tagged with the step).
- A line has one home: a heading a step decides by shows in that step's panel alone, and Setup's
  Rules holds the rest (the texts route says which steps decide by each heading). On his look the
  first panel (a tag on every line, an ⓘ on every line, "Caught none last run" under each) was
  "confusing and not intuitive": each heading is now a group (`ui/group.tsx`, on #/parts), its
  effect said once under its name and its lines indented under it; a line is its words, with
  Alpha judges the one tag left; what a line caught is not said, nor any none (L42, M7). Its ⓘ
  ("Read as: Pay, at least 70,000") only said its words again, so how Alpha read a line is said
  once, at the foot when it is kept, with Undo.
- Setup's tables say what each opens on: the person's own view and list, else All.
- The Connections card (call 6's last part) moves to the "say it once" step with call 10, since
  both need the kit's word on why a connection waits.
- A card past half the window measured what it holds after cutting it, so one just past half
  went back and forth until the window stopped (opening a workflow did it): what a card holds no
  longer shrinks to fit. What the person opens shows whole (R1): a workflow's steps opened in its
  card (Show less at its foot), and the cards of a step's panel.
