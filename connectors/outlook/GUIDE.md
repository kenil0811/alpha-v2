# Outlook

The person's Microsoft 365 mail, signed in as them with their organisation's own sign-in app:
Alpha reaches only their own mailbox. Search Outlook itself for a message, and read its text only
when it is needed, by its Message ID. Their calendar and contacts are read as they are now too
(`events` between two days, `find`).

Kept in Alpha when they ask for it: the Mail table (view `mail`) holds Inbox and Sent Items of the
last 90 days, beside any Gmail account's: who it was from, to whom, the subject, the date, the
folder (Labels) and the conversation (Thread), with each row pointing at its message. For anything
older, or in another folder, search Outlook. Events and Contacts are kept the same way.

Outlook reads, saves a draft in Drafts (draft), and sends (send). A send always waits for the person's yes on a card; a draft can be taken back with Revert.
