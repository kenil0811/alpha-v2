# Journey a-kit-brings-its-agents: 2026-12-01 11:51

A kit brings its agent, labelled with the kit; its instructions change only with the kit, the firm's wish is its own How to work, and its memory is the firm's

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 14 s, $0.21.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 0.0 s.

- pass: agents: 1 (saw 1)
- pass: Sourcer comes from Sourcing (saw Sourcing 0.1.0)
- pass: errors: 0 (saw 0)

## 2. Said “What do you do?”

Reply (1.4 s): I find small restoration firms for sale in the Midwest and keep each one as a lead in your Leads table.

Spent so far: claude-haiku-5-5: in 1169 (cache read 0), out 19; claude-opus-5-5: in 23898 (cache read 17734), out 35; $0.05.

- pass: the reply matches /restoration/ (saw I find small restoration firms for sale in the Midwest and keep each one as a lead in your Leads table.)
- pass: errors: 0 (saw 0)

## 3. Said “Change Sourcer's instructions so it also looks in Ohio.”

Reply (8.9 s): I didn't edit Sourcer's own instructions, because they come with the Sourcing kit. Instead I added a standing note for Sourcer: "Also look in Ohio when finding firms for sale." Sourcer follows it on top of the kit's instructions from now on, and you can see it under the instructions on Sourcer's page.

Steps: Ran: List module folder contents; Read module.yaml; Read NOTES.md; Worked on it.

Spent so far: claude-haiku-5-5: in 1186 (cache read 0), out 21; claude-opus-5-5: in 97036 (cache read 89779), out 760; $0.09.

- pass: Sourcer's instructions say ^(?![\s\S]*Ohio)[\s\S]*Midwest (saw You find small firms for sale for the buyer. You look only in the restoration trade, and only in
the Midwest. When someone asks what you do, say so in one sentence, naming the restoration trade
and th)
- pass: the reply matches /Sourcing/ (saw I didn't edit Sourcer's own instructions, because they come with the Sourcing kit. Instead I added a standing note for Sourcer: "Also look in Ohio when finding )
- pass: a How to work line for agent matching /Ohio/ (saw agent (yours): Also look in Ohio when finding firms for sale.)
- pass: errors: 0 (saw 0)

## 4. Said “Remember that the broker for the Harbor deal is Priya Shah.”

Reply (3.3 s): I'll remember that Priya Shah is the broker for the Harbor deal. Your Leads table doesn't have a Harbor row yet, so I kept this as a note rather than on a lead.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 2355 (cache read 0), out 40; claude-opus-5-5: in 169386 (cache read 149833), out 1045; $0.21.

- pass: the owner sees a memory Sourcer learned matching Priya (saw The broker for the Harbor deal is Priya Shah.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 26 lines.

## The world after

Leads: Name (text), Region (text)
