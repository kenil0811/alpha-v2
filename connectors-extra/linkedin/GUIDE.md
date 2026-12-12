# LinkedIn

LinkedIn read as the person: they signed in themselves in Google Chrome (on a server's Alpha, on
their own computer through Alpha Bridge, so it reads only while that computer is on), and Alpha
reads the way they would, slowly. One check page stops it until the next day.

What is below only reads. Anything else on LinkedIn (a message, an invitation, an application, a
search of its people or companies) is an agent's, working on the site as the person with browse,
which asks them before it types, posts or sends.

Their connections, read once a day, the newest first, are kept in LinkedIn connections (view
`linkedin_connections`): name, profile link, headline, position and company when the headline says
them, and when they connected. Each connection is one of the person's people (view `people`).

Two reads for a module's workflow (`alpha.connections.read`), which keep nothing themselves:

- `jobs`, given `{ search, known }`: the jobs one of the person's own searches shows, the newest
  first. `search` is the address of a search they made on LinkedIn's Jobs with their own filters,
  kept as a row they can change. `known` is the addresses of the jobs already kept: the read stops
  there and gives only what is new. Gives `{ jobs, seen, ended }`, each job with `id`, `address`,
  `title`, `company`, `place`, `pay`, `posted`, `promoted` and `easy_apply`, null where LinkedIn says
  nothing. At most 50 jobs of a search in a day.
- `posting`, given `{ job }`: one job's own page, by its address: `title`, `company`, `place`,
  `posted`, `pay`, `workplace`, `open` and its `description`. At most 100 in a day across all
  searches; after that it gives `{ later }`, which says why, and the job waits for the next day.

Read each search once a day, and open a posting only for a job whose title and place already fit. A
search that fails says why (the computer is off, LinkedIn asked for a check): say it on that
search's own row, and go on with the rest.
