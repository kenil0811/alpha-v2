# 1 Dec 2026: Module builder redesign, step 2: a door for every part

The plan's step 2 (calls 6, 14 and 15): one checked door writes the parts of module.yaml the core
does not work out from the tables, so a module made in Alpha can hold what a kit can.

- The module tool (`engine/tools/module.ts`, `modules/parts.ts`): read gives the module whole in
  the kit format (its module.yaml, its files, whose it is, what it reads and what reads it); set
  writes one part, the whole part at once: tabs (a tab on another module's table among them), uses
  (other modules by name, a connector), a setup table's rules written as text, the kinds of
  document a table takes. A part is checked by kit-sdk's schema, then the module as it would be is
  staged with the modules it reads and put through `pnpm kit check`; a problem puts the module back
  and says every one. Kept, it is journaled, committed and read in at once (tabs onto the rows). A
  managed module refuses (M2); a kit someone else keeps asks first (M4, a `setPart` redo on its
  card). check gives every problem at once, with what it could say better (now also a table written
  as text that no script reads); test runs the module's own tests, each in a world of its own,
  recording the model's answers a case lacks with the core's model and keeping them in the case.
- keep takes `tests/<name>.yaml`, held to the kit format's test case.
- The guide's doors say where each part goes now: a tab is listed with module set, rules as text
  with module set and then the rule tool, and a rule changes nothing until the module's own script
  reads it and acts.
- Found on the way: the page kit wrote every amount with a $ (£6,200 showed as $6.2K); money now
  takes its own currency's sign, on a chart's axis too.
- Journey `a-tab-and-a-rule-in-a-module-made-here` (checks `module_tabs` by module and `text_line`
  on any table written as text): passed 2 of 2 (round 2026-12-01-2234, $1.30), once reading the
  £5,000 line backwards (at most) with no script acting on it; after the rule's door, again
  ($1.15), building the check's script and automation, trying them in their own world, the line
  read as at least £5,000.
- A harder journey, `jobs-and-billing-by-chat` (Kenil: "a more complex test case"; kept as my
  regression, never his look, which stays held out): Jobs and Billing made in the chat, a
  Statement tab on each customer for a chosen month reading the other module, two rules in the
  person's words, the kinds of document an invoice takes, a test the module keeps (a new
  `module_state` check reads it all from the world). Its first run failed on three things, each
  fixed: a tab's maker named by its folder crashed the tab (a folder now means its run.js, and the
  check says so); two modules that read each other could not be made in a test's world (a try's
  and a test's world now make the staged modules together, `buildTogether`, every table before any
  relation); "30 days past due" became a constant in a script (the guide now says a criterion the
  person states is a line of the module's rules).
- Kenil's held-out look (a lettings agency) found a reminder automation kept on before it was
  tried: it ran its untried script on his rent rows at once, failed twice and left a card on Home.
  His yes (1 Dec) to rule D15: an automation an agent keeps goes on only once a try of its code
  (its script's folder, by hash, noted as a `tried` line when a try passes) has passed since it last
  changed; until then it waits paused, keep says so, and keeping it again after the try switches it
  on (`modules/tried.ts`). The guide's order is now: keep the script, try it, keep the automation.
- On D15 (round 2026-12-01-2303, $4.15): jobs-and-billing-by-chat, a-try-leaves-no-trace,
  a-reader-for-a-list, a-page-and-a-button-beside-a-module and
  a-tab-and-a-rule-in-a-module-made-here all pass.
- His Lettings 3b showed the gap in D15 as first built: the agent kept the script, then the
  automation, then tried it, and never kept the automation again, so it stayed paused while its
  reply and keep's words said it was on. A try that passes now switches on an automation the wall
  paused for that code (`releaseTried`, `switched_on` in the try's answer), and keep says "paused
  until a try of it passes" in place of "is on" while it waits.

