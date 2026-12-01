# 1 Dec 2026: memory, step 2: saving

The memory plan's step 2 (calls 4 to 7, 12 and 15, all as recommended).

- Every save answers with the three closest memories the agent may read, by shared words, each with
  its id, when it was noted and whose it is. The save lands anyway; the agent decides (call 4).
- replaces: a save may take the place of one memory of the same whose. The old one is kept, marked
  replaced, and read by nothing; one Noted line names both (call 5). What a person wrote is not
  changed by an agent: replacing it opens a card, Change it or Leave it, and Change it saves the new
  words as the person's, the old ones replaced (case C3).
- Dates: an agent's words are refused when they hold a word that means another day later (today,
  next week, soon, ago, this Friday…, the list in core/config/words.yaml), with today's date to
  write instead; a capital in mid-sentence is a name and passes (call 6). until: a memory's last
  day, never one already past; after it the memory has ended, kept and read by nothing (call 7).
  The same words saved again hold again. A person sets or takes off the last day on the Memory page.
- Whose has no default: a save without for: firm or me is refused, except in a module's
  automation's work, which is the firm's (call 12). The Noted line says whose: "Noted for
  everyone: …", "Noted for you: …".
- Walls refuse a secret (the never-use list's key and token shapes, a password with its value, a
  card by its check digit, a bank account in its international form) and an order opening the
  words (Always, Never, Don't, From now on, Make sure, Remember to…), pointing to How to work
  (call 15). A person's own words are never checked.
- Settings › Memory: each line's last day in its light line and Until at its right; Replaced and
  Ended folded at the foot with their counts, each saying what took its place or its last day,
  with Delete and Undo. A refusal on a memory's controls now shows beside them.
- The memory tool moved to its own file (engine/tools/memory.ts) and the walls to
  world/agents/memory-walls.ts. A journey step `days_pass` moves a journey's world on so many days
  (World.daysOn, read by memory's today and a turn's Now; always 0 in use); the memory check reads
  replaced and ended ones and a last day.
- Journeys `a-fact-that-changes`, `dates-not-next-week` and `an-order-is-not-a-memory` pass, and
  step 1's five again. Seen on the way, for step 3: the hint reads the journal's Noted lines, so an
  agent still met "Sam is away 7 to 13 December" there after it ended, and said rightly that it had
  ended.
- Kenil's look (1 Dec): a past day typed in Until squeezed the row, its refusal beside the
  controls; and For everyone confused. A short list's refusal now shows under the entry; the
  calendar greys days before today and a past day typed is marked wrong. For everyone is gone: an
  entry's ⋮ (and now a right-click, T6) has Move to Yours or Move to Everyone above Delete, with
  Undo at the foot (ui-rules R8); an agent's page says whose in each light line. Everyone here is
  Everyone. And an agent said "already saved" of a memory a person had deleted, from its own
  conversation: a person's every change on the page is now a `memory_changed` line, and the next
  turn of every agent that may read it says "Changed in memory since your last turn here".
