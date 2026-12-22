---
"@mark1russell7/text": patch
---

The entry `./bm25` has the new function `bm25RankTerms`. A term of the query can have synonyms with weights, and a document gets the score of its best word. With the option `prefix`, a word also agrees with each longer word that starts with it. `bm25Rank` does not change.
