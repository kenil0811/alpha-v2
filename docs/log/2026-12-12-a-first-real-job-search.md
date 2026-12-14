# 12 December 2026: what a first real job search showed

Kenil's own build, on his server's Alpha, its first run on the real sites.

- **A workflow waited whole for a connection only some of its sources need.** LinkedIn was not
  connected at Turn it on, so Find jobs never started, and Y Combinator's page went unread too. A
  workflow's needs now say it: `connectors` for what none of it works without, `some_rows` for what
  only some rows of its list read through; those rows fail, saying so, and the rest are read. The
  builder is told which is which, and the journey `a-job-search-from-the-names-of-its-sites` holds it.
- **LinkedIn's results page is not a list of links**, as the read expected: of two searches it read one
  job and none. Two mistakes made that look like an answer. "1,240 results" was read as "0 results",
  so a search with many was said to have none; and the page's one link took the whole page for its
  card, so a job's company was "0 notifications". A read that finds far fewer jobs than LinkedIn says
  there are now fails and says so, and a card is never more than a card (`CARD_MOST` in the browser).
