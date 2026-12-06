---
name: Flag big invoices
description: Marks each invoice over 5,000 as needing the owner's approval, whenever Invoices change.
trigger: { changes: [Invoices] }
steps:
  - name: Flag big invoices
    does: Marks each invoice over 5,000 as needing the owner's approval, whenever Invoices change.
    runs: { script: scripts/flag/run.js }
touches: [Invoices]
---
An invoice over 5,000 needs the owner's approval before it is paid; any other is fine.
