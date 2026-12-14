<!-- Made from kit-sdk by pnpm kit-api: never edited by hand. -->
Sources: the other modules' tables, the connectors and the sites a module reads through.

A source: Another kit's or module's tables the module's fields relate to, its scripts read or its workflows run on, or a connector its scripts read through (connections.list and connections.read). It reads nothing else of theirs, and a change that deletes or renames what it reads is put on a card first (rule M9). Use it when the module's work reads rows another module keeps (Jobs reading Customers), or a system the firm already runs (QuickBooks).
- kit (words, optional): Another kit, by name.
- module (words, optional): Another module made in this Alpha, by name (a kit never names one).
- connector (words, optional): A connector, by name (quickbooks).
- min (words, optional): The kit's version it needs at least.
- tables (a list of words): The tables of that kit or module it reads, relates to or runs on, by name.

Reading through a connector: A script reads a connector it names in uses through its connections, read only, never a change; the workflow says connections.read in effects and the connector in needs: under connectors where none of it works without, under some_rows where only some rows of its list read through it. A person's own sources (mail, files, a computer) leave out what the never-use list matches before anything lands; a business system the firm keeps its records in is read whole.
- alpha.connections.list(connector): the connections of a connector the kit names in `uses` (QuickBooks: one a client company)
- alpha.connections.read(connection, read, input): one of a connector’s reads through one of its connections, for a connector the kit names in `uses`: only a read, never a change; the automation names it in effects.
- alpha.connections.act(connection, tool, input): a write or a send through one of a connector’s connections (Gmail’s send, a change in a business system), for a connector the kit names in `uses`; the workflow names it in effects. The first asks the person on a card in the connector’s words and the step waits, going on after their yes; three unchanged yeses offer Always for that workflow and that tool. In Logs, and Revert takes it back where the connector can.

Sites its scripts read with no card are listed in module.yaml's network. A document filed in Alpha is read with documents.read and documents.extract, and placed on a row as one of the kinds its table takes (documents).
