<!-- Made from kit-sdk by pnpm kit-api: never edited by hand. -->
Sources: the other modules' tables, the connectors and the sites a module reads through.

A source: Another kit's or module's tables the module's fields relate to, its scripts read or its automations run on, or a connector its scripts read through (connections.list and connections.read). It reads nothing else of theirs, and a change that deletes or renames what it reads is put on a card first (rule M9). Use it when the module's work reads rows another module keeps (Jobs reading Customers), or a system the firm already runs (QuickBooks).
- kit (words, optional): Another kit, by name.
- module (words, optional): Another module made in this Alpha, by name (a kit never names one).
- connector (words, optional): A connector, by name (quickbooks).
- min (words, optional): The kit's version it needs at least.
- tables (a list of words): The tables of that kit or module it reads, relates to or runs on, by name.

Reading through a connector: A script reads a connector it names in uses through its connections, read only, never a change; the automation says connections.read in effects and the connector in needs. A person's own sources (mail, files, a computer) leave out what the never-use list matches before anything lands; a business system the firm keeps its records in is read whole.
- alpha.connections.list(connector): the connections of a connector the kit names in `uses` (QuickBooks: one a client company)
- alpha.connections.read(connection, read, input): one of a connector’s reads through one of its connections, for a connector the kit names in `uses`: only a read, never a change; the automation names it in effects.

Sites its scripts read with no card are listed in module.yaml's network. A document filed in Alpha is read with documents.read and documents.extract, and placed on a row as one of the kinds its table takes (documents).
