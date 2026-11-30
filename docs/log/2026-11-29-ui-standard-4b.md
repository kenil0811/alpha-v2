# What Alpha recommends, the decision card, and a page's look as a wall

29 Nov. Step 4b of the UI standardisation, the core's half of step 4, from its doc and Kenil's
calls: 6 and 7 as recommended, 5 No ("change those as well"), 8 kept open ("no restrictions here,
default will be there").

What a card recommends (rules C1, K5). The ask tool takes recommend (one of the card's options)
and why (a line); the core refuses one off the card's answers or with no why. The card keeps both
(two columns, migration 13), and the window shows "Alpha recommends …: why" under what the card
says, making that answer the main button. A card's page is the card, so it leads with it.

The decision card (rules C2, G2). The ask tool takes decision: what, amount, owner (someone who
signs in here, by name) and by (a date); it is answered Yes or No. Its Yes writes one task for the
owner, due that day, as the person's own act, in the answer's own transaction (world.ts's answer
hook), so the window's answer and the desk's answer on the person's words both write it; its No
writes nothing. The card shows the four facts and says the Yes gives the owner the task.

A page's look (rules C3, N3). `pageLookProblems` in the kit SDK: no `<style>`, no `style=` or a
script setting one, no colour written out, no font of its own, and none of Alpha's own words the
window never says (kit, coming soon, log in, Read now; the rest of the window's list holds
business words a page may use). `keep` refuses such a page, whoever keeps it, and `pnpm kit check`
reports one in a kit. Call 5: every page kept today (the interviews plugin's report, Accounting's
report, the report in Kenil's Mac world) already passes, so none needed changing; the 4a card look
reaches them through kit.css. Call 8: the frame stays open to inline styles; the check is the
wall. The Module builder's instructions say a page draws with the kit's blocks alone.

Journey a-decision-becomes-a-task (new, with the card check's decision and recommends and a
task_like check) passed on its first run, $0.22: the desk recommended Yes with its reason, put the
oven as a decision, and the Yes made one task due 15 Dec with the person as its owner
(docs/journeys/2026-11-29-2035-a-decision-becomes-a-task-alone.md).

Rules: docs/rules.md C1 to C3 new, with their tests (core/src/rules/cards.test.ts; the rules
check reads C ids); ui-rules R9 changed. The parts page shows a decision with a recommendation.
