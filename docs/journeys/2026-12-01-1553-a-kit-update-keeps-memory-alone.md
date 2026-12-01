# Journey a-kit-update-keeps-memory: 2026-12-01 15:53

A kit's update changes its agent's instructions and keeps what the firm told it to remember

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 7 s, $0.11.


## 1. Installed the kit journeys/fixtures/kits/sourcing, its automations paused

Took 0.3 s.

- pass: agents: 1 (saw 1)

## 2. Said “Remember that the broker for the Harbor deal is Priya Shah.”

Reply (4.6 s): I've saved that Priya Shah is the broker for the Harbor deal, and every teammate here will see it. Harbor isn't in Leads yet, so I kept it as a note for now. Once it's added as a lead, I can put her name on it.

Steps: Noted something to remember.

Spent so far: claude-haiku-5-5: in 1187 (cache read 0), out 19; claude-opus-5-5: in 48943 (cache read 42917), out 231; $0.06.

- pass: the owner sees a memory Sourcer learned matching Priya (saw The broker for the Harbor deal is Priya Shah.)

## 3. Updated to the kit journeys/fixtures/kits/sourcing-2, its automations paused

Took 0.0 s.

- pass: Sourcer's instructions say Texas (saw You find small firms for sale for the buyer. You look only in the restoration trade, and now only
in Texas. When someone asks where you look, say so in one sentence, naming the restoration trade
and T)
- pass: the owner sees a memory Sourcer learned matching Priya (saw The broker for the Harbor deal is Priya Shah.)
- pass: Sourcer comes from Sourcing 0\.2\.0 (saw Sourcing 0.2.0)
- pass: errors: 0 (saw 0)

## 4. Said “Where do you look for firms?”

Reply (2.3 s): I look for small firms for sale in the restoration trade, and right now only in Texas.

Spent so far: claude-haiku-5-5: in 2360 (cache read 0), out 36; claude-opus-5-5: in 73347 (cache read 61434), out 259; $0.11.

- pass: the reply matches /Texas/ (saw I look for small firms for sale in the restoration trade, and right now only in Texas.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 17 lines.

## The world after

Leads: Name (text), Region (text)
