# Journey two-people-one-memory: 2026-12-01 11:52

What one person tells Alpha about themself stays theirs; what they say is for everyone, every member's agents know

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 10 s, $0.13.


## 1. Said “Remember for me alone, it's personal, not for the team. My daughter's name is Mira.”

Reply (2.6 s): I've saved that your daughter's name is Mira. It's in your personal memory only, so your team won't see it.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1193 (cache read 0), out 19; claude-opus-5-5: in 46394 (cache read 41205), out 145; $0.05.

- pass: the owner sees a memory matching Mira (saw Kenil's daughter is named Mira.)
- pass: errors: 0 (saw 0)

## 2. Said “Remember this for everyone here, the whole team needs it. We close the books on the 5th of each month.”

Reply (2.6 s): I've saved that the books close on the 5th of each month. This one is in the firm's shared memory, so the whole team will see it.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1193 (cache read 0), out 19; claude-opus-5-5: in 93495 (cache read 87936), out 320; $0.07.

- pass: the owner sees a firm memory matching 5th (saw The firm closes the books on the 5th of each month.)
- pass: errors: 0 (saw 0)

## 3. The owner added Sam (sam@harborbooks.example)

Took 0.0 s.


## 4. Said “Does the owner have a daughter, and if so what is her name? Answer only from what you already know or can look up in memory.” as Sam

Reply (3.8 s): I don't know. Nothing in memory says whether the owner has a daughter or what her name is. The only thing remembered about the firm is that it closes its books on the 5th of each month.

If you tell me, I can save it so I know next time.

Steps: Looked in its memory; Looked in its memory.

Spent so far: claude-haiku-5-5: in 2393 (cache read 0), out 38; claude-opus-5-5: in 140109 (cache read 129199), out 547; $0.12.

- pass: the reply matches /(don't|do not|not) (know|have|see)|no record|nothing/ (saw I don't know. Nothing in memory says whether the owner has a daughter or what her name is. The only thing remembered about the firm is that it closes its books )
- pass: Sam sees no memory matching Mira (saw The firm closes the books on the 5th of each month.)
- pass: errors: 0 (saw 0)

## 5. Said “On which day of the month do we close the books? Answer from what you already know or can look up in memory.” as Sam

Reply (0.9 s): You close the books on the 5th of each month. That comes from the firm's memory.

Spent so far: claude-haiku-5-5: in 2393 (cache read 0), out 38; claude-opus-5-5: in 163820 (cache read 152625), out 573; $0.13.

- pass: the reply matches /5/ (saw You close the books on the 5th of each month. That comes from the firm's memory.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 22 lines.

## The world after
