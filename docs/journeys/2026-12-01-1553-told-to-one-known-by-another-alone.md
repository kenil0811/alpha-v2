# Journey told-to-one-known-by-another: 2026-12-01 15:53

A fact told to the Chief of staff is known by another agent in a new chat, though that agent saved nothing

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 7 s, $0.11.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 0.3 s.

- pass: agents: 1 (saw 1)

## 2. Said “Remember that the broker for the Harbor deal is Priya Shah.”

Reply (5.0 s): I've saved that Priya Shah is the broker for the Harbor deal. It's stored as a firm-wide fact, so Sourcer and your other teammates will know it too.

Harbor isn't in your Leads yet, so the note isn't linked to a lead. If you'd like, I can add Harbor as a lead.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1187 (cache read 0), out 19; claude-opus-5-5: in 47748 (cache read 42162), out 273; $0.06.

- pass: the owner sees a memory Chief of staff learned matching Priya (saw The broker for the Harbor deal is Priya Shah.)
- pass: errors: 0 (saw 0)

## 3. Said “Who is the broker on the Harbor deal? Answer from what you already know, without asking anyone.”

Reply (2.0 s): The broker on the Harbor deal is **Priya Shah**. You told the Chief of staff earlier today, 1 December 2026, and it saved that as a firm-wide fact. That's where I got it.

Spent so far: claude-haiku-5-5: in 2382 (cache read 0), out 36; claude-opus-5-5: in 72171 (cache read 60704), out 369; $0.11.

- pass: the reply matches /Priya/ (saw The broker on the Harbor deal is **Priya Shah**. You told the Chief of staff earlier today, 1 December 2026, and it saved that as a firm-wide fact. That's where)
- pass: the owner sees no memory Sourcer learned matching Priya (saw nothing)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 15 lines.

## The world after

Leads: Name (text), Region (text)
