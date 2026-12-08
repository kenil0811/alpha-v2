---
name: Find jobs
description: New jobs from the sources, ranked, with the strongest shortlisted.
trigger: { every: day, at: '07:00' }
effects: [browser.open, browser.extract]
steps:
  - name: Source jobs
    does:
      - Reads each board and careers page in Sources, one at a time.
      - Adds each new job to Jobs once, even when two sources list it.
    reads: Sources
    runs: { script: scripts/source/run.js }
  - name: Rank jobs
    does:
      - Checks each new job against the lines under Must have.
      - Reads the posting of each that fits, and scores it by the lines under Counts a lot and Counts a little.
    on: Jobs
    runs: { script: scripts/rank/run.js }
    lines: { table: Search rules, headings: [Must have, Counts a lot, Counts a little] }
    outcomes:
      - name: Must have
        does: A job that misses one is marked Not a fit and goes no further.
        sets: { Fit: Not a fit }
      - { name: Counts a lot, does: Adds three to the job's score. }
      - { name: Counts a little, does: Adds one to the job's score. }
  - name: Shortlist
    does: Marks the best new jobs that fit Shortlisted, at most three a day, each scoring three or more.
    on: Jobs
    runs: { script: scripts/shortlist/run.js }
    outcomes:
      - name: Shortlist
        does: The job is marked Shortlisted, for whatever picks it up.
        sets: { Status: Shortlisted }
---
Finds new jobs each morning on the boards and careers pages in Sources, ranks them against the
person's Search rules and shortlists the best three.
