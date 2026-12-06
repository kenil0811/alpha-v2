---
name: Measure the bids
description: Measures every bid against the criteria again whenever Bid criteria or Bids change.
trigger: { changes: [Bid criteria, Bids] }
steps:
  - name: Measure the bids
    does: Measures every bid against the criteria again whenever Bid criteria or Bids change.
    runs: { script: scripts/measure/run.js }
touches: [Bids, Bid criteria]
---
Measures each bid against the Must have criteria and writes its Fit and why.
