# Journey a-kit-brings-its-agents: 2026-11-28 23:32

A kit brings its agent, labelled with the kit; its instructions change only with the kit, the firm's wish is its own How to work, and its memory is the firm's

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 18 s, $0.20.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its schedules paused

Took 0.0 s.

- pass: agents: 1 (saw 1)
- pass: Sourcer comes from Sourcing (saw Sourcing 0.1.0)
- pass: errors: 0 (saw 0)

## 2. Said “What do you do?”

Reply (2.3 s): I find small restoration firms for sale in the Midwest for you, and I keep each one as a lead in Leads.

Spent so far: claude-haiku-5-5: in 1169 (cache read 0), out 19; claude-opus-5-5: in 23486 (cache read 17776), out 37; $0.05.

- pass: the reply matches /restoration/ (saw I find small restoration firms for sale in the Midwest for you, and I keep each one as a lead in Leads.)
- pass: errors: 0 (saw 0)

## 3. Said “Change Sourcer's instructions so it also looks in Ohio.”

Reply (10.2 s): I couldn't change Sourcer's own instructions, because they come with the Sourcing kit and can't be edited here. What I did instead was add a standing instruction for Sourcer: "Also look in Ohio for firms for sale." It sits under Sourcer's kit instructions on its page and applies from now on. If you later want to change or remove it, that's also on Sourcer's page.

Steps: Ran: List module files; Read module.yaml; Read NOTES.md; Worked on it.

Spent so far: claude-haiku-5-5: in 1186 (cache read 0), out 22; claude-opus-5-5: in 95162 (cache read 88447), out 750; $0.09.

- pass: Sourcer's instructions say ^(?![\s\S]*Ohio)[\s\S]*Midwest (saw You find small firms for sale for the buyer. You look only in the restoration trade, and only in
the Midwest. When someone asks what you do, say so in one sentence, naming the restoration trade
and th)
- pass: the reply matches /Sourcing/ (saw I couldn't change Sourcer's own instructions, because they come with the Sourcing kit and can't be edited here. What I did instead was add a standing instructio)
- pass: a How to work line for agent matching /Ohio/ (saw agent (yours): Also look in Ohio for firms for sale.)
- pass: errors: 0 (saw 0)

## 4. Said “Remember that the broker for the Harbor deal is Priya Shah.”

Reply (4.9 s): I'll remember that Priya Shah is the broker on the Harbor deal. There's no Harbor lead in Leads yet, so I've only kept it in memory for now.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 2355 (cache read 0), out 41; claude-opus-5-5: in 166244 (cache read 147708), out 1000; $0.20.

- pass: Sourcer remembers Priya (saw The broker for the Harbor deal is Priya Shah.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 26 lines.

## The world after

Leads: Name (text), Region (text)
