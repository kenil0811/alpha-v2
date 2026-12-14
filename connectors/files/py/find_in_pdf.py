"""Find sentences in a PDF with pdfium (which Docling brings), so they can be marked on its page.
Reads the sentences as a JSON list from standard input, and prints for each one found its page and
the box of each of its lines, in points counted up from the page's foot. Spaces, hyphens and
ligatures are no difference: a sentence runs on over the lines as the page breaks them."""

import json
import sys
import unicodedata

import pypdfium2 as pdfium
import pypdfium2.raw as raw


def plain(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKC", s).lower() if c.isalnum())


def letters(page) -> tuple[str, list[int]]:
    text, at = [], []
    for i in range(page.count_chars()):
        for c in plain(chr(raw.FPDFText_GetUnicode(page, i))):
            text.append(c)
            at.append(i)
    return "".join(text), at


def lines(page, chars: list[int]) -> list[list[float]]:
    out: list[list[float]] = []
    for i in chars:
        left, bottom, right, top = page.get_charbox(i)
        last = out[-1] if out else None
        # on the same line while it stands beside what came before
        if last and min(last[1], top) - max(last[3], bottom) > 0 and left >= last[0]:
            out[-1] = [min(last[0], left), max(last[1], top), max(last[2], right), min(last[3], bottom)]
        else:
            out.append([left, top, right, bottom])
    return out


def main(path: str) -> None:
    wanted = json.load(sys.stdin)
    pages = [p.get_textpage() for p in pdfium.PdfDocument(path)]
    read = [letters(p) for p in pages]
    found = []
    for words in wanted:
        want = plain(words)
        for n, (text, at) in enumerate(read):
            k = text.find(want) if len(want) > 8 else -1
            if k >= 0:
                found.append(
                    {"words": words, "page": n + 1, "boxes": lines(pages[n], at[k : k + len(want)])}
                )
                break
    print(json.dumps(found))


if __name__ == "__main__":
    main(sys.argv[1])
