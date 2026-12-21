---
"@mark1russell7/text": patch
---

`./redact` has a new export `REFUSE_SHAPES`: the shapes of a check that refuses a text with a secret, for example a saved command. They are the shapes of `CONTEXT_SHAPES`, but a value that names a place (`$VAR`, `<token>`, `@file`, a path) passes. Two more shapes find the password of `sshpass -p` and a long opaque string with the form of a token. PATCH: a new export before 1.0.0.
