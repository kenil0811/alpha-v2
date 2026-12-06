---
name: Prepare an application
trigger: { becomes: Shortlisted, in: Jobs }
steps:
  - name: Open an application
    does: Opens an application for each job that became Shortlisted.
    on: Jobs
    runs: { script: scripts/open.js }
---
Opens an application for each shortlisted job, whoever shortlisted it.
