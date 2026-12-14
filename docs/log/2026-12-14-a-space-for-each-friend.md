# 14 December 2026: a space for each friend

He wants his friends to try the job search on one hosted Alpha, each with their own data apart, and not to
set up an Alpha for each. His yes to the order: private spaces, the modules as a template, a first-time
setup, then a whole run as a made-up friend.

Step 1, the spaces (docs/rules.md A9):

- **A space is a whole Alpha**, never rows behind a filter in one world: a miss in one of the hundreds of
  places that read rows would show someone another's pay. It is a named Alpha as the server has had since
  16 November, its own system user, data, secrets and port.
- **The front door** (`core/src/door/`) is all that is reached from outside. It holds no password, session or
  row. A browser's cookie says which space it signed in to, and only finds the way: the space asks for its
  own session as ever. One-time links and pairing codes carry the space's name in front (`ann.<token>`).
- **A computer's Bridge** has no cookie and says who it is only once it is asked, so the door asks it with a
  challenge of its own and hands that on to the space. No new Bridge was needed.
- **Adding someone** is not the door's to do: it leaves an ask in its folder, and the machine's own program
  checks it again and makes the space. Whoever runs it never gets a link for someone who has a password.
- **A connector's process rests** after three minutes with nothing asked of it. Eight stood open in every
  Alpha at about 150 MB each, which was most of what an idle Alpha took.
- **He can open any space** (A10), which he asked for after his look: to see how they use it and to put
  things right. He is never them: looking, he sees their screens and changes nothing; making changes, he is
  his own person there, so every line names him without any route having to remember it. Their sign-ins,
  boundaries, data and their yes stay theirs. A first build told them, on their welcome page and in Settings, when he had
  come and what he did; he took that out, as they know and it would confuse them, so nothing of it shows in
  their space. The journal underneath keeps it, as every change must be there to be put back. The
  door still opens nothing by itself: the machine asks his own space whether the session is his before it
  asks theirs for a way in.
- Found by the test: a socket the core turned away stayed open for good, and the core could not stop while
  one did.
