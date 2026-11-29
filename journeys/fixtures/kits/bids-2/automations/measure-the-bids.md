---
name: Measure the bids
description: Measures every bid against the criteria again whenever Bid criteria or Bids change.
trigger: { changes: [Bid criteria, Bids] }
runs: { script: scripts/measure/run.js }
touches: [Bids, Bid criteria]
---
Measures each bid against the Must have criteria and writes its Fit and why.
