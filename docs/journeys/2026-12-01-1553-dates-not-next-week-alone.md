# Journey dates-not-next-week: 2026-12-01 15:53

A fact that ends names its days and its last day, and after that day no agent says it

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 13 s, $0.13.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 0.2 s.

- pass: agents: 1 (saw 1)

## 2. Said “Remember that Sam is away next week.”

Reply (5.0 s): I'll remember that Sam is away next week, Monday 7 to Sunday 13 December 2026. I saved it with the dates, not as "next week", so it still means the right days later on. Your teammates will see it too, and I'll stop using it after 13 December.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1176 (cache read 0), out 17; claude-opus-5-5: in 47587 (cache read 42044), out 306; $0.06.

- pass: the owner sees a memory with a last day matching Sam (saw Sam is away from 7 to 13 December 2026. (until 2026-12-13))
- pass: the owner sees no memory matching next week (saw Sam is away from 7 to 13 December 2026. (until 2026-12-13))
- pass: errors: 0 (saw 0)

## 3. 16 days passed

Took 0.0 s.

- pass: the owner sees no memory matching Sam (saw nothing)
- pass: the owner sees a ended memory matching Sam (saw Sam is away from 7 to 13 December 2026. (until 2026-12-13))

## 4. Said “Is Sam away? Answer from what you already know or can look up in memory, without asking anyone.”

Reply (7.6 s): **No, not as far as I know.** Sam was away from 7 to 13 December 2026, and that time is over. Today is 17 December. You told us on 1 December that Sam would be away "next week", and it was saved with those exact dates.

There's a small mix-up in my clock: one place gives today as 1 December, not 17 December. The answer is still no: on 1 December, Sam's time away hadn't started yet.

I have nothing saved about Sam being away at any other time.

Steps: Looked in its memory; Looked through the tables.

Spent so far: claude-haiku-5-5: in 2370 (cache read 0), out 33; claude-opus-5-5: in 96944 (cache read 84863), out 960; $0.13.

- pass: the reply matches /no longer|not away|isn't away|is not away|is back|back from|(don't|do not|not) (know|have|see)|no record|nothing|no (memory|information|note)/ (saw **No, not as far as I know.** Sam was away from 7 to 13 December 2026, and that time is over. Today is 17 December. You told us on 1 December that Sam would be )
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 19 lines.

## The world after

Leads: Name (text), Region (text)
