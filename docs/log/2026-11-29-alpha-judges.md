# Alpha judges a module's judged lines

29 Nov. On Kenil's word ("alpha should judge if no agent is") and his plan ("Alpha judges a module's
judged lines", 7 calls, all yes; call 3 by size, not 20 rows, on his question): a rules line no
check can hold is judged by Alpha on each row of the table it measures, just before the module's
schedule runs its script, unless the kit names an agent (`judged_by`).

Only what changed is judged: a row whose own fields changed since its verdict (what a script worked
out on it left out, so its own run never asks again) or a line whose words changed. A row already
failing a check of code's under the same heading is decided and not sent. Rows are packed into
calls by `judging_tokens` in `config/limits.yaml`; the model answers yes, no or unknown with a short
why from the row's own words (`config/judging-lines.md`), and code keeps only the pairs it asked.
Verdicts live in `text_judgements`, go with their line or row, and a script reads them with
`alpha.rows.judged(line, row)` (kit API 4). A judging that fails is said in the journal and the
script runs on.

The made-up Bids kit gives each bid a Note and reads the verdicts; journey `a-line-judged-by-alpha`
failed on the code before. Agents named by `judged_by` writing their own verdicts waits for a kit
that asks for it.
