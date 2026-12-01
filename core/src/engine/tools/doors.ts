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

export const DOORS: Record<string, string> = {
  module: `Here, a module is made with its first table (shape make_table, with its business case), and Alpha writes its module.yaml itself, never by hand. Every other file in its folder goes in through keep: give keep the file’s content, or write the file first and keep it with no content. ${KEPT}`,
  tables:
    'Here, tables, fields, choices, relations, summaries, parts and setup tables are made and changed with shape, and their rows with write and change.',
  views: 'Here, a list is saved with shape save_view, by field name.',
  pages: `Here, a page goes in through keep (pages/<name>.html), which refuses one that breaks the look walls; then look at it (look with module and page, and row for a tab's page) before saying it is done. ${KEPT}`,
  tabs: `Here, a tab’s page and its maker go in through keep. Listing a tab on a table (module.yaml’s tabs) is not open to an agent yet: say so to the person rather than writing module.yaml. ${KEPT}`,
  components: `Here, a component goes in through keep (components/<name>.js), which holds it to the page walls. ${KEPT}`,
  automations: `Here, a module’s automation goes in through keep (automations/<name>.md), its script kept first, and is on once kept. Only a kept automation runs or shows its button on a row: keep it, then try it with run before saying it works. ${TRY} ${KEPT}`,
  scripts: `Here, a script goes in through keep (scripts/<name>/run.js, with what it reads beside it); try it with run. ${TRY} ${KEPT}`,
  rules:
    'Here, boundaries and How to work lines go through the rule tool, a boundary on its Save card; the lines of a table written as text change only with rule, kind module_rule. Marking a table as written as text is a kit’s, not yet open to an agent.',
  tests:
    'Here, a module made in Alpha keeps no tests yet: they are a kit’s, run with pnpm kit test.',
  sources:
    'Here, a module reads another module’s tables once shape reads names them (from and tables), which Alpha writes into its uses. Its scripts open a site with no card, unless the owner asks before new sites; then a yes puts the site on its list.',
  agents:
    'Here, the Chief of staff makes or changes an agent with keep (agent and define), and keeps a skill or file in an agent’s folder with keep (agent and path).',
}
