# Journey told-to-one-known-by-another: 2026-12-01 15:16

A fact told to the Chief of staff is known by another agent in a new chat, though that agent saved nothing

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 7 s, $0.12.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 0.3 s.

- pass: agents: 1 (saw 1)

## 2. Said “Remember that the broker for the Harbor deal is Priya Shah.”

Reply (4.8 s): I've saved it: Priya Shah is the broker on the Harbor deal. It's stored as a firm fact, so Sourcer will know it too.

Harbor isn't in Leads yet, so for now the note isn't attached to any lead. If you add Harbor as a lead, I can put Priya there as its broker.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1187 (cache read 0), out 19; claude-opus-5-5: in 47747 (cache read 41680), out 271; $0.06.

- pass: the owner sees a memory Chief of staff learned matching Priya (saw The broker for the Harbor deal is Priya Shah.)
- pass: errors: 0 (saw 0)

## 3. Said “Who is the broker on the Harbor deal? Answer from what you already know, without asking anyone.”

Reply (2.1 s): The broker on the Harbor deal is **Priya Shah**. I took this from the firm's shared memory, where the Chief of staff saved it today (1 December) after you told them.

Spent so far: claude-haiku-5-5: in 2382 (cache read 0), out 38; claude-opus-5-5: in 72190 (cache read 59732), out 348; $0.12.

- pass: the reply matches /Priya/ (saw The broker on the Harbor deal is **Priya Shah**. I took this from the firm's shared memory, where the Chief of staff saved it today (1 December) after you told )
- pass: the owner sees no memory Sourcer learned matching Priya (saw nothing)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 15 lines.

## The world after

Leads: Name (text), Region (text)
