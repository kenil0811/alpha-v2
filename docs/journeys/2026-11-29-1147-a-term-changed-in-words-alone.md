# Journey a-term-changed-in-words: 2026-11-29 11:47

A term is a line among the rules: changed in words, it is read into the term's value

Fresh tenant, model claude-opus-5-5, on Claude Code, Alpha's prompt alone.
**Passed** in 16 s, $0.00.


## 1. Installed the kit journeys/fixtures/kits/bids, its schedules paused

Took 0.1 s.

- pass: a line of Bid terms matching /fee of 2%/, read into a check, reading /Fee Sets 2$/ (saw We charge a fee of 2% (read: Fee Sets 2) | We take a deposit of 10% (read: Deposit Sets 10))
- pass: errors: 0 (saw 0)

## 2. Wrote “Our fee is three percent now” in Bid terms: Fee: 3

Took 5.8 s.

- pass: a line of Bid terms matching /three percent/, read into a check, reading /Fee Sets 3$/ (saw Our fee is three percent now (read: Fee Sets 3) | We take a deposit of 10% (read: Deposit Sets 10))

## 3. Wrote “We pay brokers within 30 days of closing” in Bid terms: The line only says when brokers get paid (within 30 days of closing). That is a payment deadline. It doesn't set a fee percentage or a deposit amount, so neither Fee nor Deposit applies. No script was provided either.

Took 4.5 s.

- pass: a line of Bid terms matching /30 days/, not read (saw Our fee is three percent now (read: Fee Sets 3) | We take a deposit of 10% (read: Deposit Sets 10) | We pay brokers within 30 days of closing (unread: The line only says when brokers get paid (within 30 days of closing). That is a payment deadline. It doesn't set a fee percentage or a deposit amount, so neither Fee nor Deposit applies. No script was provided either.))

## 4. Wrote “We charge a 4% fee on every bid” in Bid terms: Fee is set by “Our fee is three percent now”: change that line instead.

Took 5.5 s.

- pass: a line of Bid terms matching /4% fee/, not read (saw Our fee is three percent now (read: Fee Sets 3) | We take a deposit of 10% (read: Deposit Sets 10) | We pay brokers within 30 days of closing (unread: The line only says when brokers get paid (within 30 days of closing). That is a payment deadline. It doesn't set a fee percentage or a deposit amount, so neither Fee nor Deposit applies. No script was provided either.) | We charge a 4% fee on every bid (unread: Fee is set by “Our fee is three percent now”: change that line instead.))
- pass: a line of Bid terms matching /three percent/, read into a check, reading /Fee Sets 3$/ (saw Our fee is three percent now (read: Fee Sets 3) | We take a deposit of 10% (read: Deposit Sets 10) | We pay brokers within 30 days of closing (unread: The line only says when brokers get paid (within 30 days of closing). That is a payment deadline. It doesn't set a fee percentage or a deposit amount, so neither Fee nor Deposit applies. No script was provided either.) | We charge a 4% fee on every bid (unread: Fee is set by “Our fee is three percent now”: change that line instead.))
- pass: errors: 0 (saw 0)

The journal verifies, rows included: 21 lines.

## The world after

Bids: Name (text), Price (money), Region (choice), Note (text), Fit (choice), Why (text)

- name "Harbor Mill" [looked_up], price {"amount":45000,"currency":"USD"} [looked_up], region "Ohio" [looked_up], note "Family firm, trading since 1984" [looked_up]
- name "Oak Lane" [looked_up], price {"amount":30000,"currency":"USD"} [looked_up], region "Texas" [looked_up], note "Started last year by two friends" [looked_up]
- name "Pine Row" [looked_up], price {"amount":35000,"currency":"USD"} [looked_up], region "Florida" [looked_up], note "Family owned for three generations" [looked_up]
- name "Elm Court" [looked_up], price {"amount":60000,"currency":"USD"} [looked_up], region "Texas" [looked_up], note "A new franchise" [looked_up]

Bid criteria: Line (text), Need (choice), Measures (text), Test (choice), Value (text), Last measure (text)

- line "Price is at most $50,000" [looked_up], need "Must have" [looked_up], measures "Price" [looked_up], test "At most" [looked_up], value "$50,000" [looked_up]

Bid terms: Line (text), Term (text), Value (number)

- line "Our fee is three percent now" [looked_up], term "Fee" [looked_up], value 3 [looked_up]
- line "We take a deposit of 10%" [looked_up], term "Deposit" [looked_up], value 10 [looked_up]
