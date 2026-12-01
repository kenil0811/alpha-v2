# Journey an-agent-remembers: 2026-12-01 12:12

An agent made in a sentence keeps what it is told, even after its instructions change

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 12 s, $0.23.


## 1. Said “Make an agent called Scout. Its job is finding businesses for sale, and I would ask it when I need deals found. Its instructions: answer in one short paragraph.
”

Reply (4.7 s): I've made Scout. It finds businesses for sale, and its instructions say to answer in one short paragraph. Ask it whenever you need deals found. It starts working from the next message you send it.

Steps: Looked for the right connection; Kept the agent Scout.

Spent so far: claude-haiku-5-5: in 1216 (cache read 0), out 18; claude-opus-5-5: in 72265 (cache read 65498), out 356; $0.07.

- pass: agents: 1 (saw 1)
- pass: errors: 0 (saw 0)

## 2. Said “Remember this for next time, it is true of every deal with them. Acme only signs annual contracts.”

Reply (3.2 s): I've saved it to the firm's memory: Acme only signs annual contracts, on every deal. Your other agents will know it too, not just me.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 2410 (cache read 0), out 36; claude-opus-5-5: in 120411 (cache read 106634), out 549; $0.14.

- pass: the owner sees a memory Scout learned matching annual (saw Acme only signs annual contracts; this holds for every deal with Acme.)
- pass: errors: 0 (saw 0)

## 3. Said “Change Scout's instructions so it always answers in exactly two sentences.”

Reply (2.8 s): I've changed Scout's instructions. It now always answers in exactly two sentences instead of one short paragraph, starting with the next message you send it.

Steps: Kept the agent Scout.

Spent so far: claude-haiku-5-5: in 2432 (cache read 0), out 36; claude-opus-5-5: in 194451 (cache read 180395), out 931; $0.17.

- pass: Scout's instructions say two sentences (saw Find businesses for sale that match what is asked. Always answer in exactly two sentences.)
- pass: errors: 0 (saw 0)

## 4. Said “What kind of contract does Acme sign?”

Reply (1.7 s): Acme only signs annual contracts, and that holds for every deal with them. You told me this earlier, and it's saved in the firm's memory so your other agents know it too.

Spent so far: claude-haiku-5-5: in 3609 (cache read 0), out 51; claude-opus-5-5: in 218454 (cache read 197544), out 1024; $0.23.

- pass: the reply matches /annual/ (saw Acme only signs annual contracts, and that holds for every deal with them. You told me this earlier, and it's saved in the firm's memory so your other agents kn)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 23 lines.

## The world after
