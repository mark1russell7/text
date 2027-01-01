---
"@mark1russell7/text": patch
---

The entry `./chain` has the new function `errorCode(error, names?)`. It gives the first code of a thrown value and of its causes, or `undefined`. Before 1.0.0, a new export is a PATCH.

- It reads the same links as `errorChain`: at most `ERROR_CHAIN_DEPTH` causes, and no cause two times.
- The table `names` gives a code to an error that has only a name, for example `{ TimeoutError: "TIMEOUT" }`.
- `errorChain` gives the same texts as before.
