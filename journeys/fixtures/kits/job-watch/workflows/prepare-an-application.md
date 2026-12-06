---
name: Prepare an application
description: Opens an application for each job that becomes Shortlisted.
trigger: { becomes: Shortlisted, in: Jobs }
steps:
  - name: Open an application
    does: Opens an application for each job that became Shortlisted, whoever shortlisted it.
    on: Jobs
    runs: { script: scripts/open/run.js }
  - name: Write the cover note
    does: Writes the opening line of each new application's cover note.
    on: Applications
    runs: { script: scripts/note/run.js }
---
Opens an application for each shortlisted job and writes its cover note's opening line.
