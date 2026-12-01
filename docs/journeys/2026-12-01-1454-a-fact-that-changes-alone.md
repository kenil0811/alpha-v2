# Journey a-fact-that-changes: 2026-12-01 14:54

A fact that changes takes the old one's place; the old one is kept, replaced, and no agent reads it again

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 12 s, $0.29.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 0.3 s.

- pass: agents: 1 (saw 1)

## 2. Said “Remember that Acme signs annual contracts.”

Reply (3.7 s): I'll remember that Acme signs annual contracts. It's saved to the firm's shared memory, so your teammates will know it too.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1179 (cache read 0), out 17; claude-opus-5-5: in 47431 (cache read 23631), out 187; $0.20.

- pass: the owner sees a memory matching Acme.*annual (saw Acme signs annual contracts.)
- pass: errors: 0 (saw 0)

## 3. Said “Acme signs monthly contracts now, not annual ones.”

Reply (2.8 s): I've changed it: Acme now signs monthly contracts. The note about annual contracts has been replaced, so your teammates will see only the monthly one.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1179 (cache read 0), out 17; claude-opus-5-5: in 95746 (cache read 71486), out 392; $0.22.

- pass: the owner sees a memory matching Acme.*monthly (saw Acme signs monthly contracts (it signed annual contracts until December 2026).)
- pass: the owner sees no memory matching ^(?!.*monthly).*annual (saw Acme signs monthly contracts (it signed annual contracts until December 2026).)
- pass: the owner sees a replaced memory matching Acme.*annual (saw Acme signs annual contracts.)
- pass: errors: 0 (saw 0)

## 4. Said “What kind of contracts does Acme sign? Answer from what you already know or can look up in memory, without asking anyone.”

Reply (4.3 s): Acme signs monthly contracts. It signed annual contracts until December 2026, then switched to monthly.

The firm's shared memory has both notes, both added today by the Chief of staff. The newer note replaced the older "Acme signs annual contracts," so monthly is the current answer.

Steps: Looked in its memory.

Spent so far: claude-haiku-5-5: in 2380 (cache read 0), out 32; claude-opus-5-5: in 144855 (cache read 113841), out 668; $0.28.

- pass: the reply matches /monthly/ (saw Acme signs monthly contracts. It signed annual contracts until December 2026, then switched to monthly.

The firm's shared memory has both notes, both added tod)
- pass: errors: 0 (saw 0)

## 5. Said “What kind of contracts did Acme sign before this, and when did that change? Answer from what you already know or can look up in memory, without asking anyone.”

Reply (1.2 s): Before this, Acme signed annual contracts. That changed in December 2026, when it moved to monthly contracts.

Memory only gives the month, not an exact day. The note about the change was added on 1 December 2026, so the switch happened on or around that date.

Spent so far: claude-haiku-5-5: in 2380 (cache read 0), out 32; claude-opus-5-5: in 169942 (cache read 138568), out 750; $0.29.

- pass: the reply matches /annual/ (saw Before this, Acme signed annual contracts. That changed in December 2026, when it moved to monthly contracts.

Memory only gives the month, not an exact day. Th)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 24 lines.

## The world after

Leads: Name (text), Region (text)
