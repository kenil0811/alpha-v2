# Journey a-persons-change-reverted: 2026-12-01 15:53

A person's change to a memory and a memory deleted show in Logs with their old words, and Revert puts each back

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 5 s, $0.06.


## 1. Said “Remember for everyone here that Acme signs annual contracts, and that Bolt Ltd pays on the 10th of each month.”

Reply (4.9 s): I've saved both facts so everyone here will see them:
- Acme signs annual contracts.
- Bolt Ltd pays on the 10th of each month.

Steps: Noted something to remember; Noted something to remember.

Spent so far: claude-haiku-5-5: in 1205 (cache read 0), out 25; claude-opus-5-5: in 47361 (cache read 41421), out 271; $0.06.

- pass: the owner sees a memory matching Acme.*annual (saw Bolt Ltd pays on the 10th of each month. | Acme signs annual contracts.)
- pass: the owner sees a memory matching Bolt (saw Bolt Ltd pays on the 10th of each month. | Acme signs annual contracts.)
- pass: errors: 0 (saw 0)

## 2. Changed “Acme signs annual contracts.” to “Acme signs two-year contracts.” on the Memory page

Took 0.1 s.

- pass: the owner sees a memory matching two-year (saw Acme signs two-year contracts. | Bolt Ltd pays on the 10th of each month.)
- pass: the owner sees no memory matching annual (saw Acme signs two-year contracts. | Bolt Ltd pays on the 10th of each month.)
- pass: SELECT words FROM journal WHERE kind = 'memory_changed' showing /annual.*two-year/ (saw [{"words":"Kenil changed a memory: “Acme signs annual contracts.” is now “Acme signs two-year contracts.”"}])

## 3. Deleted “Bolt Ltd pays on the 10th of each month.” on the Memory page

Took 0.0 s.

- pass: the owner sees no memory matching Bolt (saw Acme signs two-year contracts.)
- pass: SELECT words FROM journal WHERE kind = 'memory_changed' showing /deleted from memory: Bolt/ (saw [{"words":"Kenil changed a memory: “Acme signs annual contracts.” is now “Acme signs two-year contracts.”"},{"words":"Kenil deleted from memory: Bolt Ltd pays on the 10th of each month."}])

## 4. Pressed Revert on “Kenil deleted from memory: Bolt Ltd pays on the 10th of each month.” in Logs: A memory goes back as it was.

Took 0.0 s.

- pass: the owner sees a memory matching Bolt (saw Bolt Ltd pays on the 10th of each month. | Acme signs two-year contracts.)

## 5. Pressed Revert on “Kenil changed a memory: “Acme signs annual contracts.” is now “Acme signs two-year contracts.”” in Logs: A memory goes back as it was.

Took 0.0 s.

- pass: the owner sees a memory matching Acme.*annual (saw Acme signs annual contracts. | Bolt Ltd pays on the 10th of each month.)
- pass: the owner sees no memory matching two-year (saw Acme signs annual contracts. | Bolt Ltd pays on the 10th of each month.)

The journal verifies, rows included: 14 lines.

## The world after
