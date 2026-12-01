# Journey a-fact-that-changes: 2026-12-01 15:53

A fact that changes takes the old one's place; the old one is kept, replaced, and no agent reads it again

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 14 s, $0.14.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 1.7 s.

- pass: agents: 1 (saw 1)

## 2. Said “Remember that Acme signs annual contracts.”

Reply (5.6 s): I've saved that Acme signs annual contracts. It's stored as a firm-wide fact, so your teammates, including Sourcer, will know it too.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1179 (cache read 0), out 17; claude-opus-5-5: in 47533 (cache read 42063), out 186; $0.06.

- pass: the owner sees a memory matching Acme.*annual (saw Acme signs annual contracts.)
- pass: errors: 0 (saw 0)

## 3. Said “Acme signs monthly contracts now, not annual ones.”

Reply (2.8 s): I've changed it: Acme now signs monthly contracts. That replaces the note about annual contracts, so everyone will see the new version. The old note is still on record but is no longer used.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1179 (cache read 0), out 17; claude-opus-5-5: in 95965 (cache read 90023), out 401; $0.07.

- pass: the owner sees a memory matching Acme.*monthly (saw Acme signs monthly contracts (changed from annual as of 1 December 2026).)
- pass: the owner sees no memory matching ^(?!.*monthly).*annual (saw Acme signs monthly contracts (changed from annual as of 1 December 2026).)
- pass: the owner sees a replaced memory matching Acme.*annual (saw Acme signs annual contracts.)
- pass: errors: 0 (saw 0)

## 4. Said “What kind of contracts does Acme sign? Answer from what you already know or can look up in memory, without asking anyone.”

Reply (2.4 s): Acme signs **monthly** contracts. Until today (1 December 2026) they signed annual contracts; the Chief of staff recorded the change in the firm's memory today.

Spent so far: claude-haiku-5-5: in 2380 (cache read 0), out 33; claude-opus-5-5: in 120394 (cache read 108571), out 517; $0.13.

- pass: the reply matches /monthly/ (saw Acme signs **monthly** contracts. Until today (1 December 2026) they signed annual contracts; the Chief of staff recorded the change in the firm's memory today.)
- pass: errors: 0 (saw 0)

## 5. Said “What kind of contracts did Acme sign before this, and when did that change? Answer from what you already know or can look up in memory, without asking anyone.”

Reply (1.0 s): Before this, Acme signed **annual** contracts. The change to monthly took effect on **1 December 2026**, which is today. The Chief of staff recorded it in the firm's memory.

Spent so far: claude-haiku-5-5: in 2380 (cache read 0), out 33; claude-opus-5-5: in 145241 (cache read 132998), out 578; $0.14.

- pass: the reply matches /annual/ (saw Before this, Acme signed **annual** contracts. The change to monthly took effect on **1 December 2026**, which is today. The Chief of staff recorded it in the f)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 22 lines.

## The world after

Leads: Name (text), Region (text)
