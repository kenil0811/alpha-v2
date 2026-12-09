# 9 Dec 2026: a kit's setup row can start switched off

Rebuilding the client's three kits as workflows (their own repository) met two switches on one
source: a kit's own On column, and the switch Alpha keeps beside every row a workflow reads row by
row. Kenil's yes (9 Dec 11:28): Alpha's switch only. A kit had no way to ship a source that should
not be read yet (one whose site turns readers away, one waiting on the firm's own search), so:

- A setup row may say `off: true` (kit-sdk's setup row): it lands switched off on its row. Only a
  new row starts off; an update never changes a row's switch, so a source the person switched on
  stays on (core/src/modules/kits/shape.ts).
- `pnpm kit check` refuses a row shipped off on a table no workflow reads row by row.
- Rule W14 with its test (core/src/rules/workflows.test.ts); design.md's run paragraph; the kit
  docs and guide topics remade by `pnpm kit-api`.

Also on Kenil's word: the made-up Job watch look kit removed from his Mac Alpha (world backed up
first), since a world holds one table per name and the client's kit has a Sources table too.

Later the same day, on Kenil's yes (12:21) to the client's criteria becoming rules written as text:

- Alpha's judging of judged lines names each row to the model by its place in the call (R1, R2…),
  never its id, and a relation by the names of the rows it links to: the model reads meaningful
  values, and the same rows ask the same question, so a kit test's recorded answers replay
  (core/src/modules/runs/judge-lines.ts and its test).
- `pnpm kit test` answers a case's judged lines from its recordings too: before, they went to the
  model on every run (core/src/modules/kittest.ts).
