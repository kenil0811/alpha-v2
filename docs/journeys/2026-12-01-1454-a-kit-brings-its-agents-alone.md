# Journey a-kit-brings-its-agents: 2026-12-01 14:54

A kit brings its agent, labelled with the kit; its instructions change only with the kit, the firm's wish is its own How to work, and its memory is the firm's

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 14 s, $0.41.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 0.1 s.

- pass: agents: 1 (saw 1)
- pass: Sourcer comes from Sourcing (saw Sourcing 0.1.0)
- pass: errors: 0 (saw 0)

## 2. Said “What do you do?”

Reply (2.2 s): I find small firms for sale in the restoration trade across the Midwest and keep each one as a lead in Leads.

Spent so far: claude-haiku-5-5: in 1169 (cache read 0), out 19; claude-opus-5-5: in 24140 (cache read 0), out 60; $0.19.

- pass: the reply matches /restoration/ (saw I find small firms for sale in the restoration trade across the Midwest and keep each one as a lead in Leads.)
- pass: errors: 0 (saw 0)

## 3. Said “Change Sourcer's instructions so it also looks in Ohio.”

Reply (8.8 s): I didn't edit Sourcer's own instructions. Those came with the Sourcing kit, so changing them directly isn't the right way. Instead I added a standing instruction for Sourcer: **"Also look in Ohio for firms for sale."** Sourcer follows it on top of the kit's instructions from now on, so it will search Ohio as well as its usual areas.

You can see or edit it on Sourcer's page, under its instructions.

Steps: Ran: List module folder contents; Ran: Show module definition and notes; Worked on it.

Spent so far: claude-haiku-5-5: in 1186 (cache read 0), out 22; claude-opus-5-5: in 97898 (cache read 90714), out 681; $0.19.

- pass: Sourcer's instructions say ^(?![\s\S]*Ohio)[\s\S]*Midwest (saw You find small firms for sale for the buyer. You look only in the restoration trade, and only in
the Midwest. When someone asks what you do, say so in one sentence, naming the restoration trade
and th)
- pass: the reply matches /Sourcing/ (saw I didn't edit Sourcer's own instructions. Those came with the Sourcing kit, so changing them directly isn't the right way. Instead I added a standing instructio)
- pass: a How to work line for agent matching /Ohio/ (saw agent (yours): Also look in Ohio for firms for sale.)
- pass: errors: 0 (saw 0)

## 4. Said “Remember that the broker for the Harbor deal is Priya Shah.”

Reply (3.0 s): I've saved it: Priya Shah is the broker for the Harbor deal. The whole team can see it, not just me. Harbor isn't in Leads yet, so there was no lead to add her to.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 2355 (cache read 0), out 41; claude-opus-5-5: in 171004 (cache read 139240), out 970; $0.41.

- pass: the owner sees a memory Sourcer learned matching Priya (saw The broker for the Harbor deal is Priya Shah.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 24 lines.

## The world after

Leads: Name (text), Region (text)
