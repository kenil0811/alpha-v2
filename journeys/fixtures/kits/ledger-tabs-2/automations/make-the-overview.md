---
name: Make the overview
description: Makes every client's Overview tab each morning at 05:00.
trigger: { cron: "0 5 * * *" }
makes: { tab: overview, rows: all }
---
Makes the Overview tab for every client, row by row; a client whose months did not change since its
last Overview is skipped.
