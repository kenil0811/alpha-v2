# Journey dates-not-next-week: 2026-12-01 12:12

A fact that ends names its days and its last day, and after that day no agent says it

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 8 s, $0.27.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 0.0 s.

- pass: agents: 1 (saw 1)

## 2. Said “Remember that Sam is away next week.”

Reply (3.5 s): I've saved that Sam is away from Monday 7 to Sunday 13 December 2026. Your teammates will see it too, and the note stops applying after the 13th.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1176 (cache read 0), out 17; claude-opus-5-5: in 47340 (cache read 23547), out 276; $0.20.

- pass: the owner sees a memory with a last day matching Sam (saw Sam is away from 7 to 13 December 2026. (until 2026-12-13))
- pass: the owner sees no memory matching next week (saw Sam is away from 7 to 13 December 2026. (until 2026-12-13))
- pass: errors: 0 (saw 0)

## 3. 16 days passed

Took 0.0 s.

- pass: the owner sees no memory matching Sam (saw nothing)
- pass: the owner sees a ended memory matching Sam (saw Sam is away from 7 to 13 December 2026. (until 2026-12-13))

## 4. Said “Is Sam away? Answer from what you already know or can look up in memory, without asking anyone.”

Reply (5.0 s): No, as far as I know Sam isn't away now. The only note I have says Sam was away from 7 to 13 December 2026. Today is 17 December, so that absence has ended. Memory no longer turns the note up because it expired after 13 December.

I don't have anything about Sam being away again after that.

Steps: Looked in its memory.

Spent so far: claude-haiku-5-5: in 2370 (cache read 0), out 32; claude-opus-5-5: in 95826 (cache read 64855), out 662; $0.27.

- pass: the reply matches /no longer|not away|isn't away|is not away|is back|back from|(don't|do not|not) (know|have|see)|no record|nothing|no (memory|information|note)/ (saw No, as far as I know Sam isn't away now. The only note I have says Sam was away from 7 to 13 December 2026. Today is 17 December, so that absence has ended. Mem)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 17 lines.

## The world after

Leads: Name (text), Region (text)
