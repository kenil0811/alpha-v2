// How each part of the kit format goes into a module here: the door an agent writes it through.
// A guide topic says what a part is and when to use it, in the kit format's own words (kit-sdk, the
// same for a kit's author); this says how Alpha takes that part in, which only the core knows, and
// leads the topic the guide tool serves. A file written into a module's folder and never kept is
// not taken in at all (1 Dec: a page and a button written with the shell, the button never made).
// A test holds every topic to its door.

const KEPT =
  'A file written into a module’s folder by any other way (Write, the shell) is not taken in: it is not checked, not live and not in its history until it is kept.'

const TRY =
  'A try runs in a world of its own on made-up rows you give, shaped like the person’s, and never writes their rows: never test on their rows, and never tidy after a try.'

const FIGURES =
  'A criterion the person states for what the module decides (which rows need approval, which are late: 30 days past due, over £2,000) is a line of the module’s rules written as text, which they see on Setup and change in their own words; a setting of an automation is for how a run works (its time, how many at once). Never a constant in a script.'

export const DOORS: Record<string, string> = {
  module: `Here, a module is made with its first table (shape make_table, with its business case), and Alpha writes its module.yaml itself, never by hand: the parts the tables do not say (tabs, uses, a table's text and documents) are set with the module tool (set), checked as a kit is; read it whole with module read, and check it with module check. Every other file in its folder goes in through keep: give keep the file’s content, or write the file first and keep it with no content. ${KEPT}`,
  tables:
    'Here, tables, fields, choices, relations, summaries, parts and setup tables are made and changed with shape, and their rows with write and change.',
  views: 'Here, a list is saved with shape save_view, by field name.',
  pages: `Here, a page goes in through keep (pages/<name>.html), which refuses one that breaks the look walls; then look at it (look with module and page, and row for a tab's page) before saying it is done. ${KEPT}`,
  tabs: `Here, a tab’s page and its maker go in through keep, and the tab itself is listed with the module tool (set, part tabs: every tab of the module at once), which checks it and puts it on the rows at once. A tab on another module’s table needs that module in uses (set, part uses) and linked_by. ${KEPT}`,
  components: `Here, a component goes in through keep (components/<name>.js), which holds it to the page walls. ${KEPT}`,
  workflows: `Here, a module’s standing work is a workflow, which goes in through keep (workflows/<name>.md, its steps listed in order), the scripts its steps run kept first. Keep the scripts, try the workflow with run (or one step of it, with step), then keep the workflow: a workflow an agent keeps goes on only once a try of its code has passed since it last changed, waiting paused until then, and the try that passes switches it on; only a kept workflow that is on runs or shows its button on a row. ${TRY} ${FIGURES} ${KEPT}`,
  scripts: `Here, a script goes in through keep (scripts/<name>/run.js, with what it reads beside it); try it with run. ${TRY} ${FIGURES} ${KEPT}`,
  rules: `Here, a setup table is written as text with the module tool (set, part text, table); its lines then go through the rule tool, kind module_rule, each on a card for the person. A line changes nothing until the module’s own script reads the table’s rows and acts on the rows it measures (rows.list of the table, rows.judged for a line Alpha judges), so keep that script and its automation with it; they say what a line under each heading means (rows that meet it, or rows that break it), which is how a line is read. Without one, tell the person the rule is kept but nothing acts on it yet. Boundaries and How to work lines go through the rule tool, a boundary on its Save card. ${FIGURES}`,
  tests: `Here, a module’s test goes in through keep (tests/<name>.yaml), its rows made up, shaped like the person’s and never copies of them, and the module tool runs them (test), each in a world of its own. ${KEPT}`,
  sources:
    'Here, what a module reads through is set with the module tool (set, part uses: other modules by name, a connector by name, each with the tables it reads), or one module with shape reads. Its scripts open a site with no card, unless the owner asks before new sites; then a yes puts the site on its list.',
  agents:
    'Here, the Chief of staff makes or changes an agent with keep (agent and define), and keeps a skill or file in an agent’s folder with keep (agent and path).',
}
