# Journey a-fact-that-changes: 2026-12-01 12:12

A fact that changes takes the old one's place; the old one is kept, replaced, and no agent reads it again

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 10 s, $0.29.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 0.0 s.

- pass: agents: 1 (saw 1)

## 2. Said “Remember that Acme signs annual contracts.”

Reply (2.7 s): I'll remember that Acme signs annual contracts. I saved it to the firm's shared memory, so your teammates will know it too.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1179 (cache read 0), out 17; claude-opus-5-5: in 47264 (cache read 23566), out 150; $0.20.

- pass: the owner sees a memory matching Acme.*annual (saw Acme signs annual contracts.)
- pass: errors: 0 (saw 0)

## 3. Said “Acme signs monthly contracts now, not annual ones.”

Reply (4.0 s): I've updated it: Acme now signs monthly contracts. The old note about annual contracts is no longer used, and the change is dated 1 December 2026.

Steps: Looked in its memory; Noted something to remember.

Spent so far: claude-haiku-5-5: in 1179 (cache read 0), out 17; claude-opus-5-5: in 119384 (cache read 95164), out 456; $0.22.

- pass: the owner sees a memory matching Acme.*monthly (saw Acme signs monthly contracts (changed from annual as of 1 December 2026).)
- pass: the owner sees no memory matching ^(?!.*monthly).*annual (saw Acme signs monthly contracts (changed from annual as of 1 December 2026).)
- pass: the owner sees a replaced memory matching Acme.*annual (saw Acme signs annual contracts.)
- pass: errors: 0 (saw 0)

## 4. Said “What kind of contracts does Acme sign? Answer from what you already know or can look up in memory, without asking anyone.”

Reply (3.1 s): Acme signs monthly contracts. A firm-wide note in memory says this changed today, 1 December 2026. Before that, Acme signed annual contracts.

Steps: Looked in its memory.

Spent so far: claude-haiku-5-5: in 2380 (cache read 0), out 32; claude-opus-5-5: in 167936 (cache read 137303), out 637; $0.29.

- pass: the reply matches /monthly/ (saw Acme signs monthly contracts. A firm-wide note in memory says this changed today, 1 December 2026. Before that, Acme signed annual contracts.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 24 lines.

## The world after

Leads: Name (text), Region (text)
