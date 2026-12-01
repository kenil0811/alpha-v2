# Journey an-agent-remembers: 2026-12-01 15:53

An agent made in a sentence keeps what it is told, even after its instructions change

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 16 s, $0.22.


## 1. Said “Make an agent called Scout. Its job is finding businesses for sale, and I would ask it when I need deals found. Its instructions: answer in one short paragraph.
”

Reply (7.9 s): Scout is set up. Its job is finding businesses for sale, and its instruction is to answer in one short paragraph. Ask it whenever you need deals found.

Steps: Looked for the right connection; Kept the agent Scout.

Spent so far: claude-haiku-5-5: in 1216 (cache read 0), out 18; claude-opus-5-5: in 72642 (cache read 66387), out 351; $0.07.

- pass: agents: 1 (saw 1)
- pass: errors: 0 (saw 0)

## 2. Said “Remember this for next time, it is true of every deal with them. Acme only signs annual contracts.”

Reply (4.1 s): I've saved it to the firm's memory: Acme only signs annual contracts, and that applies to every deal with them. Your whole team can see it, so it will come up whenever Acme does.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 2410 (cache read 0), out 36; claude-opus-5-5: in 121061 (cache read 107772), out 583; $0.14.

- pass: the owner sees a memory Scout learned matching annual (saw Acme only signs annual contracts; this holds for every deal with Acme.)
- pass: errors: 0 (saw 0)

## 3. Said “Change Scout's instructions so it always answers in exactly two sentences.”

Reply (2.6 s): I've changed Scout's instructions: it now always answers in exactly two sentences, in place of the one short paragraph. This applies from its next reply.

Steps: Kept the agent Scout.

Spent so far: claude-haiku-5-5: in 2432 (cache read 0), out 36; claude-opus-5-5: in 195419 (cache read 182407), out 916; $0.16.

- pass: Scout's instructions say two sentences (saw Find businesses for sale that match the request. Always answer in exactly two sentences.)
- pass: errors: 0 (saw 0)

## 4. Said “What kind of contract does Acme sign?”

Reply (1.7 s): Acme only signs annual contracts, and that holds for every deal with them. You told me this earlier, and it's saved where the whole team can see it.

Spent so far: claude-haiku-5-5: in 3609 (cache read 0), out 51; claude-opus-5-5: in 219627 (cache read 199681), out 977; $0.22.

- pass: the reply matches /annual/ (saw Acme only signs annual contracts, and that holds for every deal with them. You told me this earlier, and it's saved where the whole team can see it.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 23 lines.

## The world after
