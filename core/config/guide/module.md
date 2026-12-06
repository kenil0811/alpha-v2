<!-- Made from kit-sdk by pnpm kit-api: never edited by hand. -->
A module: module.yaml and a module's folder, and where each part lives.

A module's folder:
- module.yaml: What the module is, its tables, tabs and sources (A module).
- setup.yaml: Rows the kit ships in its setup tables, by table (A setup row).
- rules.yaml: The kit's own boundaries and How to work lines (rules.yaml).
- NOTES.md: What the module is for, what it does and what the next person changing it should know.
- pages/<name>.html: Its pages, tabs and record pages (A page).
- components/<name>.js: Blocks of its own, where no block fits (A component).
- scripts/<name>/run.js: Its code, with what it reads beside it (A script).
- skills/<name>/SKILL.md: How-tos for whoever works in the module: name and description on top, steps below, never code.
- workflows/<name>.md: Its standing work, each with its steps and its brief (A workflow).
- agents/<key>/: An agent it carries (An agent).
- tests/<name>.yaml: Its tests (A test).
- files/: Files its scripts read: a list, a template.

module.yaml: A module's heart: its name and version, what it is for, its tables, its tabs, the sites its scripts read and what it reads of other modules. A kit is a module with no person's rows; a module made in Alpha has one too, written by the core. Always: a module is a folder with module.yaml in it.
- name (words): The kit's lasting name, by which updates and other kits find it.
- version (words): Its version, as 1.2.3: an update installs only a newer one.
- api (a number, optional): The kit API it was written for; this core says which it serves.
- uses (a list of sources): What it reads through: see A source. Use it when the module's work reads rows another module keeps, or a system the firm already runs.
- maintainer (the keys below, optional): Whose kit it is to keep; left out, the firm's own. Use it when someone outside the firm keeps the kit and should hear of the firm's changes to it.
- maintainer.name (words): Who keeps it.
- maintainer.address (words): Where changes the firm makes are reported.
- managed (true or false, optional): Changed only by a newer pack signed by Kenil's key (rule M1); counts only from a signed pack. Use it when the firm relies on it working exactly as shipped and should not change it.
- core (true or false, optional): Alpha's own kit: installed and kept up to date by the core, never uninstalled; its workflows can still be paused. Use it when it is Alpha's own kit, shipped in core/kits/.
- people (true or false, optional): The module People and Organizations live in, as its tabs. Use it when it is the one kit that is the firm's People.
- hidden (true or false, optional): Kept off the rail for everyone; it opens from its link and from search (⌘K). Use it when the module only serves others (a list another module reads) and nobody works in it directly.
- title (words, optional): The module's name as the person sees it, when it differs from the kit's lasting name. Use it when the name the firm reads should not be the kit's key.
- history (the keys below, optional): What changed between versions, so an update renames in place and leaves a removal removed. Use it when a newer version renames or stops using a field.
- history.renamed (a list of the keys below): Fields renamed, so an update renames in place and keeps their rows.
- history.renamed[].from (words): The field's key before.
- history.renamed[].to (words): Its name now.
- history.renamed[].in (words): The version that renamed it.
- history.renamed[].table (words, optional): Its table; left out, any of the kit's.
- history.removed (a list of the keys below): Fields the kit no longer uses: hidden on update, their rows kept.
- history.removed[].key (words): The field's key.
- history.removed[].in (words): The version that stopped using it.
- history.removed[].table (words, optional): Its table.
- description (words, optional): One line on the kit, for the kit directory.
- business_case (the keys below, optional): What the module is for: who it is for, what it keeps track of, and the decisions it serves. Read by Alpha before anything in it, shown at the top of Setup. Always: Alpha writes one before a module's first table.
- business_case.for (words): Who it is for.
- business_case.keeps (words): What it keeps track of.
- business_case.decides (words): The decisions it serves.
- within (words, optional): The module it sits inside, by name, in the rail. Use it when it is one part of a larger piece of work the firm keeps as one module.
- tables (a list of tables): Its tables: see A table.
- network (a list of words): The sites its scripts may read with no card, by host (example.com covers its subdomains). Use it when its scripts read known sites: a supplier portal, a public register.
- tabs (a list of tabs): Tabs on its tables' rows (kit API 6): see A tab. Listed here, beside the tables, which the core writes back on every change. Use it when a row needs a page of its own beside its fields.
