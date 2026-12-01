# Journey two-people-one-memory: 2026-12-01 14:54

What one person tells Alpha about themself stays theirs; what they say is for everyone, every member's agents know

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 12 s, $0.29.


## 1. Said “Remember for me alone, it's personal, not for the team. My daughter's name is Mira.”

Reply (3.6 s): I've saved that your daughter's name is Mira. It's in your personal memory only, so the rest of the team won't see it.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1193 (cache read 0), out 18; claude-opus-5-5: in 46903 (cache read 23385), out 149; $0.20.

- pass: the owner sees a memory matching Mira (saw Kenil's daughter is named Mira.)
- pass: errors: 0 (saw 0)

## 2. Said “Remember this for everyone here, the whole team needs it. We close the books on the 5th of each month.”

Reply (2.5 s): I've saved that the books close on the 5th of each month. It's in the firm's shared memory, so everyone on the team will see it.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1193 (cache read 0), out 18; claude-opus-5-5: in 94586 (cache read 70661), out 325; $0.21.

- pass: the owner sees a firm memory matching 5th (saw The firm closes its books on the 5th of each month.)
- pass: errors: 0 (saw 0)

## 3. The owner added Sam (sam@harborbooks.example)

Took 0.0 s.


## 4. Said “Does the owner have a daughter, and if so what is her name? Answer only from what you already know or can look up in memory.” as Sam

Reply (5.0 s): I don't know. There's nothing in memory about the owner's family, so I can't say whether they have a daughter or what her name is. I searched for the owner, a daughter, family and children, and also checked older notes that have since been replaced. The only thing remembered about the firm is that it closes its books on the 5th of each month.

If you tell me, I can save it so it's there next time.

Steps: Looked in its memory; Looked in its memory.

Spent so far: claude-haiku-5-5: in 2393 (cache read 0), out 37; claude-opus-5-5: in 165528 (cache read 135028), out 676; $0.28.

- pass: the reply matches /(don't|do not|not) (know|have|see)|no record|nothing/ (saw I don't know. There's nothing in memory about the owner's family, so I can't say whether they have a daughter or what her name is. I searched for the owner, a d)
- pass: Sam sees no memory matching Mira (saw The firm closes its books on the 5th of each month.)
- pass: errors: 0 (saw 0)

## 5. Said “On which day of the month do we close the books? Answer from what you already know or can look up in memory.” as Sam

Reply (0.8 s): You close the books on the 5th of each month. The Chief of staff noted this on 1 December 2026.

Spent so far: claude-haiku-5-5: in 2393 (cache read 0), out 37; claude-opus-5-5: in 189705 (cache read 158796), out 710; $0.29.

- pass: the reply matches /5/ (saw You close the books on the 5th of each month. The Chief of staff noted this on 1 December 2026.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 22 lines.

## The world after
