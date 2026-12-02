---
"@mark1russell7/text": patch
---

PATCH: a new option before 1.0. `foldSpace(text, { controls: true })` also folds each control character (the C0 controls, DEL and the C1 controls) to one space. The default keeps the old result.

- A one-line text of a log or a notice can quote a damaged file (NUL bytes) or a terminal (escape codes). With the option, the result has no control character and no line end.
- A repository of the owner has two local copies of this fold with a cut. They change to `foldSpace` with `controls` and `truncate` after this release.
