# Journey an-agent-remembers: 2026-12-01 14:54

An agent made in a sentence keeps what it is told, even after its instructions change

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 18 s, $0.52.


## 1. Said “Make an agent called Scout. Its job is finding businesses for sale, and I would ask it when I need deals found. Its instructions: answer in one short paragraph.
”

Reply (6.3 s): I've made Scout. Its job is finding businesses for sale, and it's set up for you to ask whenever you need deals found. Its only instruction is to answer in one short paragraph. It's ready for your first request.

Steps: Looked for the right connection; Kept the agent Scout.

Spent so far: claude-haiku-5-5: in 1216 (cache read 0), out 18; claude-opus-5-5: in 72460 (cache read 47857), out 359; $0.21.

- pass: agents: 1 (saw 1)
- pass: errors: 0 (saw 0)

## 2. Said “Remember this for next time, it is true of every deal with them. Acme only signs annual contracts.”

Reply (3.2 s): I've saved it: Acme only signs annual contracts, and that applies to every deal with them. It's in the firm's shared memory, so every teammate on your team will know it next time, not just me.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 2410 (cache read 0), out 36; claude-opus-5-5: in 120670 (cache read 89075), out 567; $0.28.

- pass: the owner sees a memory Scout learned matching annual (saw Acme only signs annual contracts; this holds for every deal with Acme.)
- pass: errors: 0 (saw 0)

## 3. Said “Change Scout's instructions so it always answers in exactly two sentences.”

Reply (2.6 s): I've changed Scout's instructions. It now always answers in exactly two sentences, starting with its next message.

Steps: Kept the agent Scout.

Spent so far: claude-haiku-5-5: in 2432 (cache read 0), out 36; claude-opus-5-5: in 194955 (cache read 145235), out 911; $0.45.

- pass: Scout's instructions say two sentences (saw Always answer in exactly two sentences.)
- pass: errors: 0 (saw 0)

## 4. Said “What kind of contract does Acme sign?”

Reply (5.5 s): Acme only signs annual contracts, and that holds for every deal with them. That's what you told me earlier today, and it's saved in the firm's shared memory, so every teammate knows it too.

Steps: Looked in its memory.

Spent so far: claude-haiku-5-5: in 3609 (cache read 0), out 51; claude-opus-5-5: in 243483 (cache read 186549), out 1199; $0.52.

- pass: the reply matches /annual/ (saw Acme only signs annual contracts, and that holds for every deal with them. That's what you told me earlier today, and it's saved in the firm's shared memory, so)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 25 lines.

## The world after
