# Journey an-agent-remembers: 2026-12-01 11:51

An agent made in a sentence keeps what it is told, even after its instructions change

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 14 s, $0.23.


## 1. Said “Make an agent called Scout. Its job is finding businesses for sale, and I would ask it when I need deals found. Its instructions: answer in one short paragraph.
”

Reply (4.9 s): I've made Scout, an agent whose job is finding businesses for sale. Ask it whenever you need deals found, and it will answer in one short paragraph.

Steps: Looked for the right connection; Kept the agent Scout.

Spent so far: claude-haiku-5-5: in 1216 (cache read 0), out 18; claude-opus-5-5: in 71761 (cache read 64976), out 343; $0.07.

- pass: agents: 1 (saw 1)
- pass: errors: 0 (saw 0)

## 2. Said “Remember this for next time, it is true of every deal with them. Acme only signs annual contracts.”

Reply (4.6 s): I've saved that Acme only signs annual contracts, and that this holds for every deal with them. The note is in your memory, which every agent on the team reads, so it will come up whenever Acme does, in future conversations too.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 2410 (cache read 0), out 36; claude-opus-5-5: in 119488 (cache read 105669), out 644; $0.14.

- pass: the owner sees a memory Scout learned matching annual (saw Acme only signs annual contracts; this holds for every deal with them.)
- pass: errors: 0 (saw 0)

## 3. Said “Change Scout's instructions so it always answers in exactly two sentences.”

Reply (2.4 s): I've changed Scout's instructions. It now always answers in exactly two sentences, and that starts with its next message.

Steps: Kept the agent Scout.

Spent so far: claude-haiku-5-5: in 2432 (cache read 0), out 36; claude-opus-5-5: in 193054 (cache read 178989), out 880; $0.17.

- pass: Scout's instructions say two sentences (saw Always answer in exactly two sentences.)
- pass: errors: 0 (saw 0)

## 4. Said “What kind of contract does Acme sign?”

Reply (1.9 s): Acme only signs annual contracts. You told me this applies to every deal with them, and it's saved in memory so the whole team knows it.

Spent so far: claude-haiku-5-5: in 3609 (cache read 0), out 51; claude-opus-5-5: in 216860 (cache read 195945), out 970; $0.23.

- pass: the reply matches /annual/ (saw Acme only signs annual contracts. You told me this applies to every deal with them, and it's saved in memory so the whole team knows it.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 23 lines.

## The world after
