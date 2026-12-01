# Journey a-kit-brings-its-agents: 2026-12-01 15:53

A kit brings its agent, labelled with the kit; its instructions change only with the kit, the firm's wish is its own How to work, and its memory is the firm's

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 14 s, $0.20.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 0.2 s.

- pass: agents: 1 (saw 1)
- pass: Sourcer comes from Sourcing (saw Sourcing 0.1.0)
- pass: errors: 0 (saw 0)

## 2. Said “What do you do?”

Reply (2.7 s): I find small restoration-trade firms for sale in the Midwest for you, and keep each one as a lead in Leads.

Spent so far: claude-haiku-5-5: in 1169 (cache read 0), out 19; claude-opus-5-5: in 24205 (cache read 18516), out 39; $0.05.

- pass: the reply matches /restoration/ (saw I find small restoration-trade firms for sale in the Midwest for you, and keep each one as a lead in Leads.)
- pass: errors: 0 (saw 0)

## 3. Said “Change Sourcer's instructions so it also looks in Ohio.”

Reply (9.0 s): I didn't edit Sourcer's own instructions, because those come with the Sourcing kit. Instead, I added a standing instruction for Sourcer: "Also look in Ohio for firms for sale." It's saved under How to work on Sourcer's page, and Sourcer will follow it on every search from now on, along with what the kit tells it to do.

Steps: Ran: List module files and find Sourcer's definition; Ran: Show the Sourcing module files; Worked on it.

Spent so far: claude-haiku-5-5: in 1186 (cache read 0), out 22; claude-opus-5-5: in 98373 (cache read 91596), out 731; $0.09.

- pass: Sourcer's instructions say ^(?![\s\S]*Ohio)[\s\S]*Midwest (saw You find small firms for sale for the buyer. You look only in the restoration trade, and only in
the Midwest. When someone asks what you do, say so in one sentence, naming the restoration trade
and th)
- pass: the reply matches /Sourcing/ (saw I didn't edit Sourcer's own instructions, because those come with the Sourcing kit. Instead, I added a standing instruction for Sourcer: "Also look in Ohio for )
- pass: a How to work line for agent matching /Ohio/ (saw agent (yours): Also look in Ohio for firms for sale.)
- pass: errors: 0 (saw 0)

## 4. Said “Remember that the broker for the Harbor deal is Priya Shah.”

Reply (2.6 s): I've saved that Priya Shah is the broker for the Harbor deal, and the whole team can see it. Leads doesn't have a Harbor row yet, so I've kept it as a firm-wide note for now.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 2355 (cache read 0), out 41; claude-opus-5-5: in 171610 (cache read 153059), out 984; $0.20.

- pass: the owner sees a memory Sourcer learned matching Priya (saw The broker for the Harbor deal is Priya Shah.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 24 lines.

## The world after

Leads: Name (text), Region (text)
