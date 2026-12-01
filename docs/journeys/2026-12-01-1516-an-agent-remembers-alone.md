# Journey an-agent-remembers: 2026-12-01 15:16

An agent made in a sentence keeps what it is told, even after its instructions change

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 16 s, $0.51.


## 1. Said “Make an agent called Scout. Its job is finding businesses for sale, and I would ask it when I need deals found. Its instructions: answer in one short paragraph.
”

Reply (7.8 s): I've made Scout. It finds businesses for sale and answers in one short paragraph. Just ask Scout whenever you need deals found.

Steps: Looked for the right connection; Kept the agent Scout.

Spent so far: claude-haiku-5-5: in 1216 (cache read 0), out 20; claude-opus-5-5: in 72631 (cache read 47965), out 342; $0.21.

- pass: agents: 1 (saw 1)
- pass: errors: 0 (saw 0)

## 2. Said “Remember this for next time, it is true of every deal with them. Acme only signs annual contracts.”

Reply (3.5 s): I've saved it: Acme only signs annual contracts, and that applies to every deal with them. I saved it for the whole team, not just for me, so any teammate working on an Acme deal will see it.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 2410 (cache read 0), out 38; claude-opus-5-5: in 120972 (cache read 89311), out 577; $0.28.

- pass: the owner sees a memory Scout learned matching annual (saw Acme only signs annual contracts; this holds for every deal with Acme.)
- pass: errors: 0 (saw 0)

## 3. Said “Change Scout's instructions so it always answers in exactly two sentences.”

Reply (2.6 s): I've changed Scout's instructions. It now always answers in exactly two sentences instead of one short paragraph, starting with its next message.

Steps: Kept the agent Scout.

Spent so far: claude-haiku-5-5: in 2432 (cache read 0), out 40; claude-opus-5-5: in 195378 (cache read 145550), out 895; $0.45.

- pass: Scout's instructions say two sentences (saw Find businesses for sale that fit the request. Always answer in exactly two sentences.)
- pass: errors: 0 (saw 0)

## 4. Said “What kind of contract does Acme sign?”

Reply (1.6 s): Acme signs only annual contracts, and that goes for every deal with them. You told me this earlier today, and I saved it so everyone on the team can see it.

Spent so far: claude-haiku-5-5: in 3609 (cache read 0), out 55; claude-opus-5-5: in 219582 (cache read 162824), out 945; $0.51.

- pass: the reply matches /annual/ (saw Acme signs only annual contracts, and that goes for every deal with them. You told me this earlier today, and I saved it so everyone on the team can see it.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 23 lines.

## The world after
