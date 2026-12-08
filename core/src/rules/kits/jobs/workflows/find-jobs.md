---
name: Find jobs
description: New jobs from the sources, ranked, with the strongest shortlisted.
trigger: { every: day, at: '07:00' }
steps:
  - name: Source jobs
    does:
      - Reads each source in Sources, one at a time.
      - Adds each job it lists to Jobs once, even when two sources list it.
    reads: Sources
    runs: { script: scripts/source.js }
  - name: Rank jobs
    does: Scores each new job by the lines under Must have and Counts a lot.
    on: Jobs
    runs: { script: scripts/rank.js }
    lines: { table: Search rules, headings: [Must have, Counts a lot] }
    outcomes:
      - { name: Must have, does: A job that misses one scores nothing. }
      - { name: Counts a lot, does: Adds three to the job's score. }
  - name: Shortlist
    does: Marks the new jobs that scored Shortlisted.
    on: Jobs
    runs: { script: scripts/shortlist.js }
    outcomes:
      - name: Shortlist
        does: The job is marked Shortlisted, for whatever picks it up.
        sets: { Status: Shortlisted }
---
Finds new jobs each morning on the sources, ranks them and shortlists the best.
