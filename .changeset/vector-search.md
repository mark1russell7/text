---
"@mark1russell7/text": patch
---

The new entry `./vector` ranks documents by the cosine of their embedding vectors (`vectorIndex`, `vectorRank`). `fuseRanks` joins a BM25 rank and a vector rank by reciprocal rank fusion. `vectorIndexBytes` and `vectorIndexOf` write and read a binary form of the index.
