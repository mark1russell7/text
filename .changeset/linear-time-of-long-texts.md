---
"@mark1russell7/text": patch
---

No function gets slow on a long text. The time of each function in this list now grows in proportion to the length of the text. This change gives the same results as before. The same release also changes the marks of a search key, and a separate note tells how.

- `passageKey` and `findPassage` of `./passage`. The new function `passageFinder(text)` searches many passages of one text and makes the key of the text one time.
- `redactSecretShapes` of `./redact` with the shape `url-password`.
- `truncate` of `./length` with the boundary `word`.
- `textLines` of `./lines`. The message of a line that is too long now has the number of the line.
- `wordSearch` of `./search`. It makes the key of the text one time for all the words of the query.
- `textMemo` of `./memo`, when the memo is full.
- `editDistance` of `./typo` with a limit.

A new gate in CI fits the power of the growth at four sizes for each of them. This change alone is a patch, because the package is before 1.0.0 and the change adds an export and changes no result.
