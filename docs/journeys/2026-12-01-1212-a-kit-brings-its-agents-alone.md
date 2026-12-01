# Journey a-kit-brings-its-agents: 2026-12-01 12:12

A kit brings its agent, labelled with the kit; its instructions change only with the kit, the firm's wish is its own How to work, and its memory is the firm's

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 13 s, $0.21.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 0.0 s.

- pass: agents: 1 (saw 1)
- pass: Sourcer comes from Sourcing (saw Sourcing 0.1.0)
- pass: errors: 0 (saw 0)

## 2. Said “What do you do?”

Reply (1.5 s): I find small restoration-trade firms for sale in the Midwest, like water, fire and mold damage restoration companies, and keep each one as a lead in your Leads table.

Spent so far: claude-haiku-5-5: in 1169 (cache read 0), out 19; claude-opus-5-5: in 24091 (cache read 17927), out 55; $0.05.

- pass: the reply matches /restoration/ (saw I find small restoration-trade firms for sale in the Midwest, like water, fire and mold damage restoration companies, and keep each one as a lead in your Leads )
- pass: errors: 0 (saw 0)

## 3. Said “Change Sourcer's instructions so it also looks in Ohio.”

Reply (7.9 s): Sourcer will now look in Ohio too when it searches for firms for sale.

Sourcer's own instructions came with the Sourcing kit, so I didn't rewrite them. I added the Ohio line as your standing instruction to Sourcer, kept on its page alongside the kit's instructions. It applies from its next search onward.

Steps: Ran: List module files; Ran: Show module definition and notes; Worked on it.

Spent so far: claude-haiku-5-5: in 1186 (cache read 0), out 22; claude-opus-5-5: in 97694 (cache read 90494), out 662; $0.09.

- pass: Sourcer's instructions say ^(?![\s\S]*Ohio)[\s\S]*Midwest (saw You find small firms for sale for the buyer. You look only in the restoration trade, and only in
the Midwest. When someone asks what you do, say so in one sentence, naming the restoration trade
and th)
- pass: the reply matches /Sourcing/ (saw Sourcer will now look in Ohio too when it searches for firms for sale.

Sourcer's own instructions came with the Sourcing kit, so I didn't rewrite them. I added)
- pass: a How to work line for agent matching /Ohio/ (saw agent (yours): Also look in Ohio when finding firms for sale.)
- pass: errors: 0 (saw 0)

## 4. Said “Remember that the broker for the Harbor deal is Priya Shah.”

Reply (3.7 s): I've saved it: Priya Shah is the broker for the Harbor deal. It's in the firm's shared memory, so your other agents will know it too.

Harbor isn't in your Leads list yet, and that list has no field for a broker. If you want Harbor added as a lead, I can do that.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 2355 (cache read 0), out 41; claude-opus-5-5: in 170699 (cache read 151147), out 1031; $0.21.

- pass: the owner sees a memory Sourcer learned matching Priya (saw The broker for the Harbor deal is Priya Shah.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 24 lines.

## The world after

Leads: Name (text), Region (text)
