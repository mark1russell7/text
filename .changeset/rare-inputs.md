---
"@mark1russell7/text": minor
---

The package repairs the small findings of a review. This is a MINOR version before 1.0.0, because some outputs change and there are new exports.

The redaction (`./redact`):

- `SECRET_SHAPES` finds the tokens of more services and each JWT. `test/secret-shape-sources.json` has the source of each shape. One pass over the text finds the shapes that it can have, so the new shapes do not make the redaction slower.
- `redactSecrets` removes a secret with a percent escape in small letters, with white space at its ends, and as the user of a Basic pair. A secret that is not a text gives an error that names its place.
- The context shapes read a password with `@`, `/` or a space, and a token in the user part of a URL. A value on the next line is a match only when it stands alone there, after an indentation.
- `findSecretShapesInValue` reads the names of the fields, a `Map`, a `Set`, an `Error` with its causes and a `URL`.
- `findHomeFolders` reads a Windows name with spaces. Periods after a name of no person do not make it a person.
- `redactAddressUsers` reads more characters of a user, a host in brackets and the form `user%40host`.

The output of a tool (`./print`, `./chain`):

- `createPrinter` writes a control character as its escape, and it indents each line after the first of a message. The option `colors` keeps the colors of the caller. A very long list goes as JSON in groups.
- `endOnClosedPipe(out, end)` is new. It ends a tool with no stack trace when the reader closes the pipe.
- `errorChain` gives the code and the causes of each error of an `AggregateError`, and it tells how much it leaves out.

The search and the ranks (`./search`, `./bm25`, `./vector`, `./word-index`, `./typo`, `./english-search`, `./passage`):

- `bm25Rank` and `bm25RankTerms` have the options `hits` and `limit`. `BM25_K1`, `BM25_B` and the type `RankScore` are new exports, and `queryWords` gives the words of a search.
- An index of a different format gives a `RangeError`. `fuseRanks` gives the same score for the same places in each order of the ranks, and counts a document one time in each rank.
- `unitVector` keeps the direction of a very large and of a very small vector. `vectorRank` gives no score outside -1 to 1, and no document for an empty index.
- `markRanges`, `termsIn` and `snippetOf` have the option `near`. A snippet keeps each grapheme whole and has the first mark in it.
- `splitPassages` divides Chinese, Japanese, Thai, Lao, Khmer and Burmese at their words.
- `matchKey` does not read ™ and ℠ as letters. `ENGLISH_STOP_WORDS` has more function words, and it does not have "can" and "mine". `sStem` cuts the end of a possessive.

Make each stored key of `matchKey`, and each index of words with the stop list or the stemmer, again.

The other entries:

- `textLinks` ends a link at the punctuation of Chinese and Japanese, and leaves a typographic quote and an ellipsis at the end out.
- `slugOf` gives the ASCII letters of `ß`, `ø`, `ł` and seven other letters. `pluralOf` knows the last part of a word, for example `policemen`. `countOf` takes the singular for a count that shows as 1.
- `scanHtml` ends a comment at `--!>`, as a browser does. The format `percentencode` of `fillTemplate` does not throw for a lone surrogate. `cssPropertyName("cssFloat")` gives `float`.
- Each optional field of the options accepts `undefined`.
