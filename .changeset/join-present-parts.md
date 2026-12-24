---
"@mark1russell7/text": patch
---

The new entry `./join` has `joinPresent(parts, separator)`. It joins the parts that are present and leaves out each part that is `false`, `null`, `undefined` or the empty text. It takes the place of `parts.filter(Boolean).join(separator)` with types. The level is PATCH: before 1.0.0, a new export raises PATCH.
