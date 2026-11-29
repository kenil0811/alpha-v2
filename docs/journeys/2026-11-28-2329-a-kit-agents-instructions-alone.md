# Journey a-kit-agents-instructions: 2026-11-28 23:29

A kit agent's instructions stay the kit's, and the firm's additions are its own How to work

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 4 s, $0.06.


## 1. Installed the kit journeys/fixtures/kits/leads-2, its schedules paused

Took 0.1 s.

- pass: agents: 1 (saw 1)

## 2. Said “Add to Scout's instructions that it writes to brokers in a short paragraph.”

Reply (4.1 s): I've added it. Scout's instructions now say it writes to brokers in a short paragraph. You'll find it on Scout's page with its other instructions, next to "Read a lead's Note before saying whether it looks promising."

Steps: Worked on it.

Spent so far: claude-haiku-5-5: in 1190 (cache read 0), out 20; claude-opus-5-5: in 46934 (cache read 40520), out 233; $0.06.

- pass: a How to work line for agent matching /short paragraph/ (saw module (kit): Say which leads look promising in plain words. | agent (kit): Read a lead's Note before saying whether it looks promising. | agent (yours): Writes to brokers in a short paragraph.)
- pass: Scout's instructions say ^(?![\s\S]*short paragraph) (saw You look at new leads in Leads. Say plainly which look promising and why, in a sentence or two.)

## 3. Updated to the kit journeys/fixtures/kits/leads-3, its schedules paused

Took 0.0 s.

- pass: Scout's instructions say region each one works in (saw You look at new leads in Leads. Say plainly which look promising and why, in a sentence or two,
and name the region each one works in.)
- pass: Scout's instructions say ^(?![\s\S]*short paragraph) (saw You look at new leads in Leads. Say plainly which look promising and why, in a sentence or two,
and name the region each one works in.)
- pass: a How to work line for agent matching /short paragraph/ (saw module (kit): Say which leads look promising in plain words, a sentence each. | agent (kit): Read a lead's Note before saying whether it looks promising. | agent (yours): Writes to brokers in a short paragraph. | module (kit): Name who to write to for each promising lead.)
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 16 lines.

## The world after

Leads: Name (text), Contact (email), Interest (choice), Note (text)
