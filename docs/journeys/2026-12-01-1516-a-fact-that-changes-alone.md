# Journey a-fact-that-changes: 2026-12-01 15:16

A fact that changes takes the old one's place; the old one is kept, replaced, and no agent reads it again

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 9 s, $0.33.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 0.2 s.

- pass: agents: 1 (saw 1)

## 2. Said “Remember that Acme signs annual contracts.”

Reply (3.7 s): I'll remember that Acme signs annual contracts. It's saved as a firm-wide fact, so your teammates will know it too.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1179 (cache read 0), out 17; claude-opus-5-5: in 47541 (cache read 23691), out 177; $0.20.

- pass: the owner sees a memory matching Acme.*annual (saw Acme signs annual contracts.)
- pass: errors: 0 (saw 0)

## 3. Said “Acme signs monthly contracts now, not annual ones.”

Reply (3.0 s): I've changed my note: Acme now signs monthly contracts instead of annual ones. Your teammates will see the change too. I've kept the old note in case you want to see what it said before.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1179 (cache read 0), out 17; claude-opus-5-5: in 95962 (cache read 71648), out 392; $0.22.

- pass: the owner sees a memory matching Acme.*monthly (saw Acme signs monthly contracts (changed from annual on 1 December 2026).)
- pass: the owner sees no memory matching ^(?!.*monthly).*annual (saw Acme signs monthly contracts (changed from annual on 1 December 2026).)
- pass: the owner sees a replaced memory matching Acme.*annual (saw Acme signs annual contracts.)
- pass: errors: 0 (saw 0)

## 4. Said “What kind of contracts does Acme sign? Answer from what you already know or can look up in memory, without asking anyone.”

Reply (1.7 s): Acme signs monthly contracts. That's what's kept in memory. It was changed from annual today, 1 December 2026, and the Chief of staff noted the change.

Spent so far: claude-haiku-5-5: in 2380 (cache read 0), out 33; claude-opus-5-5: in 120392 (cache read 89700), out 446; $0.27.

- pass: the reply matches /monthly/ (saw Acme signs monthly contracts. That's what's kept in memory. It was changed from annual today, 1 December 2026, and the Chief of staff noted the change.)
- pass: errors: 0 (saw 0)

## 5. Said “What kind of contracts did Acme sign before this, and when did that change? Answer from what you already know or can look up in memory, without asking anyone.”

Reply (0.8 s): Before this, Acme signed annual contracts. That changed to monthly today, 1 December 2026, according to the note the Chief of staff saved in memory.

Spent so far: claude-haiku-5-5: in 2380 (cache read 0), out 33; claude-opus-5-5: in 145175 (cache read 108248), out 497; $0.33.

- pass: the reply matches /annual/ (saw Before this, Acme signed annual contracts. That changed to monthly today, 1 December 2026, according to the note the Chief of staff saved in memory.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 22 lines.

## The world after

Leads: Name (text), Region (text)
