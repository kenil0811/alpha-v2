# Journey a-turn-taken-back: 2026-12-01 15:53

Reverting the turn that changed a memory forgets what it noted and brings back what it replaced

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 6 s, $0.07.


## 1. Said “Remember that Acme signs annual contracts.”

Reply (3.7 s): I've saved that Acme signs annual contracts. It's saved for the whole firm, so it'll come up in future conversations.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1179 (cache read 0), out 17; claude-opus-5-5: in 46940 (cache read 41781), out 148; $0.05.

- pass: the owner sees a memory matching Acme.*annual (saw Acme signs annual contracts.)
- pass: errors: 0 (saw 0)

## 2. Said “Acme signs monthly contracts now, not annual ones.”

Reply (2.7 s): I've changed the note: Acme now signs monthly contracts. The old note about annual contracts is kept on file, but it won't be used from now on.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1179 (cache read 0), out 17; claude-opus-5-5: in 94726 (cache read 89106), out 353; $0.07.

- pass: the owner sees a memory matching Acme.*monthly (saw Acme signs monthly contracts (changed from annual as of 1 December 2026).)
- pass: the owner sees a replaced memory matching Acme.*annual (saw Acme signs annual contracts.)
- pass: errors: 0 (saw 0)

## 3. Reverted the last turn: A memory is forgotten and a memory goes back as it was.

Took 0.0 s.

- pass: the owner sees no memory matching monthly (saw Acme signs annual contracts.)
- pass: the owner sees a memory matching Acme.*annual (saw Acme signs annual contracts.)

The journal verifies, rows included: 13 lines.

## The world after
