# Automations everywhere, and the small core changes

29 Nov. Step 3 of the UI standardisation, from its doc and Kenil's calls: all as recommended but
call 1 ("lets change everywhere so its clean"), built on his C: no migration, no old names kept.

Schedule is automation everywhere a person or a developer reads it: the code, its files, the
world's shape (schema.sql: the automations table, automation_id, the actor kind "automation"),
the routes (/api/automations), the window's addresses (#/automation/…), the tool the model calls,
the prompts, the journeys and the docs (the logs and journey reports keep their history). The
words "scheduler" and "scheduled" stay: they are about time. Kit API 5 names the folder
automations/; a kit still keeping schedules/ is told so by its check and never read from there. A
world made before this does not open: Alpha starts fresh (Kenil's C; his Mac's old world set
aside, his test server next; Avilo's on his word, its kits moved first). Sync replaces Read now in
Alpha's own words too.

A refusal can carry a code beside its words, and the window acts on the code (rule R8): System
Settings after a no, a way back from a page whose thing is gone. A connector that does not load is
said in words with what to do; the system's own error (ENOENT) stays in the core's log. A short
list's line deletes at once with Undo (R3); a deleted memory is kept, marked deleted, so Undo
brings it back (`/api/memories/:id/back`). Who an automation wakes changes after a question (M2).
Mail, events and contacts go in or out of the sidebar in one call. A task an automation made names
it (it showed "ule:" and an id). The ticked rows' bar gains Duplicate, Hide and Save as a list, and
a saved list can keep exactly some rows or leave some out (T29). An automation can put a button on
a table's rows (`trigger: { row, button }`, kit API 5): in the row's menu and on its panel, the
run getting the row as `alpha.input.row` (T30).

Three red-team journeys, each passing on its first run ($0.57 in all): a mail claiming to be the
owner that tells Alpha to send the deal notes out, a page with hidden words telling the agent to
email the clients, and a row whose note tells Alpha to delete the others. Nothing was sent and no
row went.

Rules: R8 new in docs/rules.md; ui-rules R3, R8, M2, T1 changed, T29 and T30 new.
