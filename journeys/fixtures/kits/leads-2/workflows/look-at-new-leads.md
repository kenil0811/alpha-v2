---
name: Look at new leads
description: Wakes Scout each morning to look at the new leads.
trigger: { every: day, at: "08:00" }
steps:
  - name: Look at new leads
    does: Wakes Scout each morning to look at the new leads.
    wakes: scout
---
New leads are waiting in Leads. Read them, and mark every lead that looks promising as Interested
in its Interest field, then say in one sentence which you marked and why.
