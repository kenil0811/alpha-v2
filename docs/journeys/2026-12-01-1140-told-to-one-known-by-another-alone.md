# Journey told-to-one-known-by-another: 2026-12-01 11:40

A fact told to the Chief of staff is known by another agent in a new chat, though that agent saved nothing

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 8 s, $0.27.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 0.0 s.

- pass: agents: 1 (saw 1)

## 2. Said “Remember that the broker for the Harbor deal is Priya Shah.”

Reply (4.5 s): I've saved it: Priya Shah is the broker for the Harbor deal. Your Sourcer teammate will see it too.

Harbor isn't in your Leads yet, and that table has no place for a broker. If you add Harbor as a lead, I can add a broker field and put Priya's name on its row.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1187 (cache read 0), out 19; claude-opus-5-5: in 47158 (cache read 23470), out 296; $0.20.

- pass: the owner sees a memory Chief of staff learned matching Priya (saw The broker for the Harbor deal is Priya Shah.)
- pass: errors: 0 (saw 0)

## 3. Said “Who is the broker on the Harbor deal? Answer from what you already know, without asking anyone.”

Reply (3.5 s): The broker on the Harbor deal is Priya Shah. That comes from the firm's saved notes, which a teammate recorded earlier. Harbor isn't in the Leads table yet.

Steps: Looked in its memory.

Spent so far: claude-haiku-5-5: in 2382 (cache read 0), out 36; claude-opus-5-5: in 95474 (cache read 64494), out 497; $0.27.

- pass: the reply matches /Priya/ (saw The broker on the Harbor deal is Priya Shah. That comes from the firm's saved notes, which a teammate recorded earlier. Harbor isn't in the Leads table yet.)
- pass: the owner sees no memory Sourcer learned matching Priya (saw nothing)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 17 lines.

## The world after

Leads: Name (text), Region (text)
