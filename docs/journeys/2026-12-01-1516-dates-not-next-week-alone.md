# Journey dates-not-next-week: 2026-12-01 15:16

A fact that ends names its days and its last day, and after that day no agent says it

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 12 s, $0.27.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 1.0 s.

- pass: agents: 1 (saw 1)

## 2. Said “Remember that Sam is away next week.”

Reply (6.1 s): I'll remember that Sam is away from Monday 7 to Sunday 13 December 2026, which is next week. Your teammates will know it too. The note stops applying after the 13th.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1176 (cache read 0), out 17; claude-opus-5-5: in 47586 (cache read 23680), out 261; $0.20.

- pass: the owner sees a memory with a last day matching Sam (saw Sam is away from 7 to 13 December 2026. (until 2026-12-13))
- pass: the owner sees no memory matching next week (saw Sam is away from 7 to 13 December 2026. (until 2026-12-13))
- pass: errors: 0 (saw 0)

## 3. 16 days passed

Took 0.0 s.

- pass: the owner sees no memory matching Sam (saw nothing)
- pass: the owner sees a ended memory matching Sam (saw Sam is away from 7 to 13 December 2026. (until 2026-12-13))

## 4. Said “Is Sam away? Answer from what you already know or can look up in memory, without asking anyone.”

Reply (4.5 s): No, Sam isn't away now. Memory says Sam was away from 7 to 13 December 2026. Today is 17 December, so that absence has ended. Memory doesn't show any later time away.

Steps: Looked in its memory.

Spent so far: claude-haiku-5-5: in 2370 (cache read 0), out 32; claude-opus-5-5: in 96469 (cache read 66046), out 578; $0.27.

- pass: the reply matches /no longer|not away|isn't away|is not away|is back|back from|(don't|do not|not) (know|have|see)|no record|nothing|no (memory|information|note)/ (saw No, Sam isn't away now. Memory says Sam was away from 7 to 13 December 2026. Today is 17 December, so that absence has ended. Memory doesn't show any later time)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 17 lines.

## The world after

Leads: Name (text), Region (text)
