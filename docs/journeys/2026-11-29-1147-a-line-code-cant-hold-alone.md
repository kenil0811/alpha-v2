# Journey a-line-code-cant-hold: 2026-11-29 11:47

A line code can't hold as a check is saved at once, and Alpha judges it on its own

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 6 s, $0.00.


## 1. Installed the kit journeys/fixtures/kits/bids, its schedules on

Took 0.1 s.

- pass: errors: 0 (saw 0)

## 2. Wrote “Prefer bids near Chicago” in Bid criteria: Alpha judges this on its own, from each row’s own words

Took 5.9 s.

- pass: a line of Bid criteria matching /Chicago/, read into a check (saw Price is at most $50,000 (read: Price At most $50,000) | Prefer bids near Chicago (read: Bids Alpha judges Prefer bids near Chicago))
- pass: rows in Bid criteria: 2 (saw 2)
- pass: SELECT words FROM journal WHERE kind = 'text_kept' showing /Chicago/ (saw [{"words":"Wrote a line of Bid criteria: “Price is at most $50,000”"},{"words":"Wrote a line of Bid terms: “We charge a fee of 2%”"},{"words":"Wrote a line of Bid terms: “We take a deposit of 10%”"},{"words":"Wrote a line of Bid criteria: “Prefer bids near Chicago”"}])
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 20 lines.

## The world after

Bids: Name (text), Price (money), Region (choice), Note (text), Fit (choice), Why (text)

- name "Harbor Mill" [looked_up], price {"amount":45000,"currency":"USD"} [looked_up], region "Ohio" [looked_up], note "Family firm, trading since 1984" [looked_up]
- name "Oak Lane" [looked_up], price {"amount":30000,"currency":"USD"} [looked_up], region "Texas" [looked_up], note "Started last year by two friends" [looked_up]
- name "Pine Row" [looked_up], price {"amount":35000,"currency":"USD"} [looked_up], region "Florida" [looked_up], note "Family owned for three generations" [looked_up]
- name "Elm Court" [looked_up], price {"amount":60000,"currency":"USD"} [looked_up], region "Texas" [looked_up], note "A new franchise" [looked_up]

Bid criteria: Line (text), Need (choice), Measures (text), Test (choice), Value (text), Last measure (text)

- line "Price is at most $50,000" [looked_up], need "Must have" [looked_up], measures "Price" [looked_up], test "At most" [looked_up], value "$50,000" [looked_up]
- line "Prefer bids near Chicago" [looked_up], need "Must have" [looked_up], measures "Bids" [looked_up], test "Alpha judges" [looked_up], value "Prefer bids near Chicago" [looked_up]

Bid terms: Line (text), Term (text), Value (number)

- line "We charge a fee of 2%" [looked_up], term "Fee" [looked_up], value 2 [looked_up]
- line "We take a deposit of 10%" [looked_up], term "Deposit" [looked_up], value 10 [looked_up]
