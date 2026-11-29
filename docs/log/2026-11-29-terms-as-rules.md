# A module's terms are lines among its rules

29 Nov. On Kenil's look at step 4 ("bid terms, that also can be folded into rules, lets not
complicate too much"), a module's settings are no longer a sentence of their own. A table written
as text either measures another table (its checks) or sets terms: `text: { sets: { term, value } }`
in module.yaml, its lines shipped in setup.yaml like any other, each with the kit's own reading.

The model fits a terms line ("Our fee is three percent now") to one of the terms the module's
script reads, with the script in front of it (`config/fitting-terms.md`); code checks the term is
one the table knows (its term field's choices, or the terms its rows set) and the value suits the
value field, asks once more with what failed, and a line that sets no term stays unread, saying why
(`world/text-terms.ts`). A kit that shipped a term as a plain setup row ships it as a line now; the
old row goes on update.

Setup shows one Rules part with the kit's headings inside it, checks and terms alike; a line under a
heading the kit dropped still shows, under that heading. The sentence (`sentence:` in module.yaml,
its route and its part on Setup) is gone. The made-up Bids kit lost its Nice to have heading, which
nothing read, and writes its terms as lines; journey `a-term-changed-in-words`.
