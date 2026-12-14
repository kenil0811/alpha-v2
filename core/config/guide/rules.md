<!-- Made from kit-sdk by pnpm kit-api: never edited by hand. -->
Rules: tables written as text (checks and terms) and a kit's own lines (boundaries and How to work).

A table written as text: A setup table the person writes as lines under the module's headings, each line read into one row, so the module's scripts read rows as before. Its lines either check another table's rows (measures, field, test, value) or set the module's terms (sets). Use it when the module decides on criteria the person should state in their own words: what needs approval, what counts as late, the fees it charges. Its lines show under Rules on the module's Setup.
- heading (words, optional): The choice field that each heading sets on the rows read from its lines. Use it when the headings mean something the module reads (a check that only warns, one that stops).
- headings (a map of names to words): Each heading the person writes lines under, with the value it sets in heading (or its own words again when there is no heading field).
- measures (words, optional): The table its lines check: one of the module's own tables, by name. Use it when the lines are checks of rows (an invoice over 5,000 needs approval).
- field (words, optional): The field that holds the name of the measured table's field a line checks.
- test (words, optional): The choice field that holds the test a line makes. Its choices include the tests code knows: At most, At least, Is one of, Is not one of, Mentions, Does not mention.
- value (words, optional): The field that holds the value a line tests against.
- sets (the keys below, optional): The fields a line of terms fills: 'We charge a fee of 2%' sets Fee to 2. Use it when the lines are the module's terms, read by its scripts: fees, rates, days to pay.
- sets.term (words): The field that holds which term a line sets (Fee).
- sets.value (words): The field that holds its value (2).
- judge (words, optional): The test's choice for a line no test of code can hold: Alpha judges it on each row from the row's own words. Use it when some lines will be judgements (a supplier we have had trouble with) rather than figures.
- judged_by (words, optional): One of the kit's agents, by key, that judges its judged lines instead of Alpha. Use it when judging the lines needs that agent's own knowledge of the work.
- words (words, optional): The field that shows the line's own words.
- found (words, optional): The field the measuring script fills with what it last found of a line. Use it when the person should see, beside each line, what it caught last time.
- leads (words, optional): The measured table's field an effect of the check leads with (the row it names first).
- ranks (the keys below, optional): Its lines say what the person is looking for among the measured rows, and Alpha ranks the rows by them. The table opens as that list, beside what it does to the rows, and a change shows its effect before it is saved. A script asks alpha.rows.fit(row) and counts nothing itself. Use it when the module picks the best of many rows (jobs, suppliers, leads, homes) by what the person wants.
- ranks.drops (words): The heading whose lines a row must meet: one it misses, it is out.
- ranks.prefers (words): The heading whose lines count for a row, the most important first: a row that meets the first comes before one that does not, whatever the rest, and so on down.
- ranks.open (a map of names to list of words): The measured rows still to be decided, by choice field: { Status: [New] }. A change of the lines is shown on these before it is saved.
- ranks.match (words): The measured table's choice field Alpha fills with how well a row fits: three choices, the best first (Strong match, Good match, Possible).
- ranks.order (words): The measured table's number field Alpha fills so that rows sort by fit, the most fitting highest.

The tests code knows: A line that checks rows names one of these as its test; any other line is judged by Alpha, where the table lets it (judge).
- At most: the field is no more than the value.
- At least: the field is no less than the value.
- Is one of: the field is one of the values.
- Is not one of: the field is none of the values.
- Mentions: the field's words hold the value.
- Does not mention: the field's words do not hold the value.

A setup row: A row the kit ships in one of its setup tables (setup.yaml, by table name): its values, or in a table written as text, a line with the kit's reading of it. A line with no reading is judged by Alpha, or waits to be read. On an update, a line the firm never changed takes the kit's new words; one it changed stays, the kit's new wording offered beside it. Use it when the module needs rows to start from: the sources it reads, the targets it measures, the checks it makes.
- key (words): Its lasting name, by which an update finds it.
- values (a map of names to any value): Its values by field name; for a line, the kit's own reading of it (the measured field, the test and the value).
- assumed (a map of names to words, optional): The values the kit only assumes, each with what the assumption rests on, so they show as assumed until the person says. Use it when a value is a fair guess for most firms but not known for this one (a thesis's financing).
- line (words, optional): In a table written as text: the line's own words.
- under (words, optional): The heading the line sits under.
- suggested (true or false, optional): A line the kit only suggests, shown for the person to keep or drop. Use it when the line suits many firms but should be the person's choice.
- off (true or false, optional): Starts switched off on its row, so a workflow that reads its table row by row passes it by until the person switches it on. Only a new row starts off: an update never changes a row's switch. Use it when the firm follows a source that should not be read yet: one that turns readers away, one waiting on its own search.

rules.yaml: A kit's own lines (kit API 4), beside module.yaml for the module and in an agent's folder for that agent. An install puts them in, switched on; an update replaces each by its key and never touches the firm's own; the firm switches one off, never deletes it. Use it when the module ships boundaries or How to work lines of its own.
- boundaries (a list of boundaries): Its boundaries: see A boundary.
- how (a list of How to work lines): Its How to work lines: see A How to work line.

A boundary: One of the kit's lines in rules.yaml: Never or Ask first, for what code can match of a call (what it does, through what, to whom, which sites, tables and fields, and whether on its own). It never names a row's values: that is a rule of the module. Use it when the module does something that leaves the firm or cannot be undone (sends mail, pays, deletes), and the person should be asked first or it should never happen.
- key (words): Its lasting name, by which an update replaces it.
- side (one of `never`, `ask`): never: refused before it runs, naming the line. ask: a card in its words first, even where no gate would ask (never for a plain read). A May stays the firm's to give.
- does (a list from `read`, `change`, `remove`, `send`, `reach`, `sign_in`): What it covers: read, change, remove, send, reach (open a site), sign_in (sign in to an account).
- through (a list of words, optional): The tools or connectors it covers (gmail, browse); left out, any.
- to_inside (a list of words, optional): Domains inside the firm it covers, for a send.
- to_outside (a list of words, optional): Domains outside the firm it covers, for a send.
- to (a list of words, optional): Whole addresses it covers, for a send.
- sites (a list of words, optional): Sites it covers, by host.
- tables (a list of words, optional): The kit's own tables it covers, by name.
- fields (a list of words, optional): The kit's own fields it covers, by name: a change to them alone (does change).
- on_its_own (true or false, optional): Only what Alpha does on its own: an automation's run, its script, the task it woke and any task that one handed on; never the person's own asks. Use it when the person may do it when they ask, but Alpha should not do it unasked.

A How to work line: One of the kit's lines in rules.yaml: how the work is done, in words Alpha follows in that place. Nothing in code holds it. Use it when the module's work has a way the firm wants it done that no table or check can say: a tone for letters, what to look at first.
- key (words): Its lasting name, by which an update replaces it.
- words (words): The line, in plain words Alpha follows.
