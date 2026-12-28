---
"@mark1russell7/text": patch
---

The new entry `@mark1russell7/text/memo` keeps the values of a function of a text. `textMemo` has a limit of its texts, and the text with the oldest use goes out first. `graphemeCut` is a memo of `truncate` for one length in graphemes.

Two repairs:

- `redactSecretShapes` and `findSecretShapes` find a private key block that comes directly after a letter or a digit. Before, such a block stayed in the text.
- The scores of `bm25RankTerms` do not change with the order of the texts. Before, a weight for starts of words such as 0.3 changed the last digit of a score.

The level is PATCH: before 1.0.0, a new export raises PATCH.
