# Journey told-to-one-known-by-another: 2026-12-01 12:12

A fact told to the Chief of staff is known by another agent in a new chat, though that agent saved nothing

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 8 s, $0.13.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 0.1 s.

- pass: agents: 1 (saw 1)

## 2. Said “Remember that the broker for the Harbor deal is Priya Shah.”

Reply (4.4 s): I've saved it: Priya Shah is the broker for the Harbor deal. I saved it for the whole firm, so the Sourcer and any other teammate will know it too.

Harbor isn't in Leads yet, and Leads only has Name and Region, so there's no Broker column to put her name in. If you'd like, I can add Harbor as a lead with a Broker column so it shows up there as well.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1187 (cache read 0), out 19; claude-opus-5-5: in 47520 (cache read 41439), out 302; $0.06.

- pass: the owner sees a memory Chief of staff learned matching Priya (saw The broker for the Harbor deal is Priya Shah.)
- pass: errors: 0 (saw 0)

## 3. Said “Who is the broker on the Harbor deal? Answer from what you already know, without asking anyone.”

Reply (3.3 s): The broker on the Harbor deal is Priya Shah. That comes from a note saved earlier for the whole team.

Steps: Looked in its memory.

Spent so far: claude-haiku-5-5: in 2382 (cache read 0), out 36; claude-opus-5-5: in 96228 (cache read 83616), out 507; $0.13.

- pass: the reply matches /Priya/ (saw The broker on the Harbor deal is Priya Shah. That comes from a note saved earlier for the whole team.)
- pass: the owner sees no memory Sourcer learned matching Priya (saw nothing)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 17 lines.

## The world after

Leads: Name (text), Region (text)
