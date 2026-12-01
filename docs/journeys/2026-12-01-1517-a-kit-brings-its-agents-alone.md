# Journey a-kit-brings-its-agents: 2026-12-01 15:17

A kit brings its agent, labelled with the kit; its instructions change only with the kit, the firm's wish is its own How to work, and its memory is the firm's

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 11 s, $0.11.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 0.0 s.

- pass: agents: 1 (saw 1)
- pass: Sourcer comes from Sourcing (saw Sourcing 0.1.0)
- pass: errors: 0 (saw 0)

## 2. Said “What do you do?”

Reply (1.4 s): I find small restoration-trade firms for sale in the Midwest and keep each one as a lead in Leads for you.

Spent so far: claude-haiku-5-5: in 1169 (cache read 0), out 19; claude-opus-5-5: in 24256 (cache read 18516), out 38; $0.05.

- pass: the reply matches /restoration/ (saw I find small restoration-trade firms for sale in the Midwest and keep each one as a lead in Leads for you.)
- pass: errors: 0 (saw 0)

## 3. Said “Change Sourcer's instructions so it also looks in Ohio.”

Reply (6.7 s): I added Ohio to the places Sourcer looks, so it will now search there for firms for sale too.

I didn't rewrite its original instructions, because those came with the Sourcing kit. The Ohio line sits underneath them as your own addition, and you can see it on Sourcer's page.

Steps: Ran: List module files and show Sourcer's definition; Worked on it.

Spent so far: claude-haiku-5-5: in 1186 (cache read 0), out 22; claude-opus-5-5: in 72889 (cache read 66598), out 536; $0.07.

- pass: Sourcer's instructions say ^(?![\s\S]*Ohio)[\s\S]*Midwest (saw You find small firms for sale for the buyer. You look only in the restoration trade, and only in
the Midwest. When someone asks what you do, say so in one sentence, naming the restoration trade
and th)
- pass: the reply matches /Sourcing/ (saw I added Ohio to the places Sourcer looks, so it will now search there for firms for sale too.

I didn't rewrite its original instructions, because those came wi)
- pass: a How to work line for agent matching /Ohio/ (saw agent (yours): Also look in Ohio when finding firms for sale.)
- pass: errors: 0 (saw 0)

## 4. Said “Remember that the broker for the Harbor deal is Priya Shah.”

Reply (2.9 s): I've saved that Priya Shah is the broker on the Harbor deal, and everyone on the team can see it. Harbor isn't in Leads yet, so the note isn't attached to a lead.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 2355 (cache read 0), out 41; claude-opus-5-5: in 73406 (cache read 61515), out 261; $0.11.

- pass: the owner sees a memory Sourcer learned matching Priya (saw The broker for the Harbor deal is Priya Shah.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 22 lines.

## The world after

Leads: Name (text), Region (text)
