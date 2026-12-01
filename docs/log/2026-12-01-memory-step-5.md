# 1 Dec 2026: memory, step 5: history

The memory plan's step 5 (calls 10 and 16, as recommended): the last step.

- Every change to a memory is kept as it was and as it is (`MemoryChange`, in
  `world/agents/memory-history.ts`): the memory store records what each save, edit, delete or Undo
  changed, and the line that says it carries it (`data.memories`): an agent's Noted and Forgot
  lines, a person's Change it on a card, a person's change on a page (one `memory_changed` line per
  change, saying the old words).
- Logs lists a person's change to a memory with Revert (a `memory` entry), and a turn that noted a
  memory as a turn, its Noted lines as its steps; only the firm's and the person's own, never
  another member's.
- Revert (records/revert.ts) puts memories back with rows, newest change first and only where the
  memory is still as the change left it: one the change made is forgotten, one it changed, replaced
  or forgot goes back as it was; one changed since, or whose words are there again, stays, and the
  words say so. The revert's own changes are on its line, so it can be reverted too. Agents hear a
  revert of memories on their next turn.
- A journey step `memory_page` changes or deletes a memory, or presses Revert in Logs on a change,
  through the window's routes; `revert: last_turn` takes a turn that only noted a memory.
- Journeys `a-persons-change-reverted` and `a-turn-taken-back` pass, and the other nine memory
  journeys again.
