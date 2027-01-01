# Changelog of @mark1russell7/text

## 0.3.0

### Minor Changes

- 81b954b: The package repairs the small findings of a review. This is a MINOR version before 1.0.0, because some outputs change and there are new exports.
  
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

## 0.2.1

### Patch Changes

- ace7178: The entry `./chain` has the new function `errorCode(error, names?)`. It gives the first code of a thrown value and of its causes, or `undefined`. Before 1.0.0, a new export is a PATCH.
  
  - It reads the same links as `errorChain`: at most `ERROR_CHAIN_DEPTH` causes, and no cause two times.
  - The table `names` gives a code to an error that has only a name, for example `{ TimeoutError: "TIMEOUT" }`.
  - `errorChain` gives the same texts as before.

## 0.2.0

### Minor Changes

- a2c0a48: The entry `./redact` finds secrets that it left in clear. This is a MINOR version, because some outputs change and there are new exports.
  
  - `SECRET_SHAPES` knows the new installation token of GitHub (`ghs_APPID_JWT`), the prefixes `xapp-`, `xwfp-` and `xoxe.xoxp-` of Slack, and a Bearer value in a URL. A token can start directly after an escape, for example `\n`, `%3D` or a color code.
  - `CONTEXT_SHAPES` knows more names of secrets, for example `DB_PASS`, `GH_PAT`, `JWT`, `deploy_key` and `TOKEN_2`. It reads values in JSON inside JSON, lists, objects and YAML blocks. It has the new shapes `cookie`, `sshpass-password` and `client-password`.
  - `REFUSE_SHAPES` has the same new names, values and shapes. Thus a check that refuses a text can refuse a saved command that passed before, for example one with a `Cookie` header.
  - The full credential of an `Authorization` header goes, also with parameters or an unknown scheme.
  - `contextShapes({ names })` and `isSecretName(name, { names })` take more names of secrets. `LOG_SHAPES` is `SECRET_SHAPES` and `CONTEXT_SHAPES` together.
  - `redactSecrets` also removes the forms of the `href` of a `URL`, of a JSON string and of Base64url, and a secret in the Base64 form of a longer text.
  - `redactValue(value, { mark, shapes, secrets, skipKeys })` gives a copy of a value with no secret in its texts and keys. `Printer.json` uses it, so its output is always JSON.
  - `createPrinter` has the option `shapes`. `Printer.error` also writes the causes of an error and the errors of an `AggregateError`.
  - `errorMessage` gives the name of an error with an empty message.

## 0.1.0

### Minor Changes

- 72078c5: Four functions gave a wrong answer, and each one is now correct.
  
  - `scanHtml` of `./html` skips an element with an element of the same name in it as a whole. Before, it ended at the first end tag. An element with no end tag, for example the first item of `<li>a<li>b</li>`, is now text.
  - `decodeReferences` of `./references` has the option `{ in: "attribute" }` with the rule of the HTML standard for an attribute value: `?a=1&copy=2` stays as it is. The new option `decodeAttribute` of `scanHtml` applies a decoder to each attribute value. The default does not change a value.
  - `searchKey` changes each curly quote to a straight quote, each dash to a hyphen-minus and the fraction slash to `/`, and it removes the characters with no width. Thus `wordSearch("don't")` finds "don’t", and "1/2" finds "½". `passageKey` uses the same fold.
  - `findHomeFolders` and `redactHomeFolders` of `./redact` find `/mnt/c/Users/<name>` of WSL, `/c/Users/<name>` of Git Bash, `/cygdrive/c/Users/<name>` of Cygwin and `/var/home/<name>`.
  
  Make each stored key of `searchKey`, `matchKey`, `searchWords` or `passageKey` again, because a key of a text with these characters is different. The version is a minor version, because a changed key is a breaking change and the package is before 1.0.0.

### Patch Changes

- 72078c5: No function gets slow on a long text. The time of each function in this list now grows in proportion to the length of the text. This change gives the same results as before. The same release also changes the marks of a search key, and a separate note tells how.
  
  - `passageKey` and `findPassage` of `./passage`. The new function `passageFinder(text)` searches many passages of one text and makes the key of the text one time.
  - `redactSecretShapes` of `./redact` with the shape `url-password`.
  - `truncate` of `./length` with the boundary `word`.
  - `textLines` of `./lines`. The message of a line that is too long now has the number of the line.
  - `wordSearch` of `./search`. It makes the key of the text one time for all the words of the query.
  - `textMemo` of `./memo`, when the memo is full.
  - `editDistance` of `./typo` with a limit.
  
  A new gate in CI fits the power of the growth at four sizes for each of them. This change alone is a patch, because the package is before 1.0.0 and the change adds an export and changes no result.

## 0.0.52

### Patch Changes

- 3c301d6: The new entry `@mark1russell7/text/memo` keeps the values of a function of a text. `textMemo` has a limit of its texts, and the text with the oldest use goes out first. `graphemeCut` is a memo of `truncate` for one length in graphemes.
  
  Two repairs:
  
  - `redactSecretShapes` and `findSecretShapes` find a private key block that comes directly after a letter or a digit. Before, such a block stayed in the text.
  - The scores of `bm25RankTerms` do not change with the order of the texts. Before, a weight for starts of words such as 0.3 changed the last digit of a score.
  
  The level is PATCH: before 1.0.0, a new export raises PATCH.

## 0.0.51

### Patch Changes

- d5ff858: The entry `./redact` has `redactAddressUsers(text, options)`. It puts a mark in place of the user of each address `user@host`. `findSecretShapesInValue` has the option `skipKeys`, the keys that the scan skips at each level. The level is PATCH: before 1.0.0, a new export raises PATCH.
- d5ff858: The new entry `./slug` has `slugOf(title, { max })`, the slug of a title for an address, a file name or an id. The entry `./lines` has `placeAt(text, index)`, the line and the column of an index. The level is PATCH: before 1.0.0, a new export raises PATCH.
- d5ff858: The new entry `./word-pairs` has `wordPairs(texts)`. It tells how much two texts of a set have the same words, with BM25, to find two records that say the same thing. The level is PATCH: before 1.0.0, a new export raises PATCH.

## 0.0.50

### Patch Changes

- 49113eb: The entry `./css` has `cssPropertyName(key)`. It gives the CSS property of a key of a style object, for example `background-color` for `backgroundColor` and `-webkit-line-clamp` for `WebkitLineClamp`. A custom property does not change. The level is PATCH: before 1.0.0, a new export raises PATCH.

## 0.0.49

### Patch Changes

- bc1ab7e: The new entry `./join` has `joinPresent(parts, separator)`. It joins the parts that are present and leaves out each part that is `false`, `null`, `undefined` or the empty text. It takes the place of `parts.filter(Boolean).join(separator)` with types. The level is PATCH: before 1.0.0, a new export raises PATCH.

## 0.0.48

### Patch Changes

- 3594414: `./redact` has a new export `REFUSE_SHAPES`: the shapes of a check that refuses a text with a secret, for example a saved command. They are the shapes of `CONTEXT_SHAPES`, but a value that names a place (`$VAR`, `<token>`, `@file`, a path) passes. Two more shapes find the password of `sshpass -p` and a long opaque string with the form of a token. PATCH: a new export before 1.0.0.

## 0.0.47

### Patch Changes

- 5c3849a: The new entry `./template` has `fillTemplate` and `templateVariables`. `fillTemplate` fills each variable `${name}` or `${name:format}` of a template from a record or a function, in one pass. A variable with no value stays as it is. It replaces the link filler of the views of an OpenTelemetry sink. The level is PATCH: before 1.0.0, a new export raises PATCH.

## 0.0.46

### Patch Changes

- d81f2ae: The fields of `Bm25Index` have a text each. A tool that is made from the types of the package shows these texts to its user. The behaviour does not change.

## 0.0.45

### Patch Changes

- 05541f6: The new entry `@mark1russell7/text/unicode` has `utf8Size`, the count of the bytes of a text in UTF-8. It also has two patterns in the form of JSON Schema: `CLOUDEVENTS_STRING_PATTERN` for a String of CloudEvents 1.0, and `EXACT_TEXT_PATTERN` for such a text that is not empty and has no white space at its ends.

## 0.0.44

### Patch Changes

- 0ac1552: The entry `./bm25` has the new function `bm25RankTerms`. A term of the query can have synonyms with weights, and a document gets the score of its best word. With the option `prefix`, a word also agrees with each longer word that starts with it. `bm25Rank` does not change.

## 0.0.43

### Patch Changes

- ab15a43: The new entry `./css` has `cssColor`, the check of a color for a rule of CSS. It refuses a text that ends the rule, opens a string or a comment, has a bracket with no pair, or loads an address. The level is PATCH: before 1.0.0, a new export raises PATCH.

## 0.0.42

### Patch Changes

- 3e48d65: The new entry `./base64` is a strict codec of base64 and base64url: `encodeBase64`, `decodeBase64`, `base64Size`, `encodeBase64Url` and `decodeBase64Url`. A decoder gives `undefined` for a text that is not the canonical text of its bytes.

## 0.0.41

### Patch Changes

- 753d8b0: The new entry `./case` has `caseWords`, the words of a name, and `camelCase`, `pascalCase`, `kebabCase`, `snakeCase`, `titleCase` and `sentenceCase`. `upperFirst` and `lowerFirst` change only the first letter of a text. The level is PATCH: before 1.0.0, a new export raises PATCH.
- 753d8b0: The new entry `./plural` has `pluralOf`, the plural form of an English noun, for example `matches`, `queries`, `people` and `URLs`. Give its result to `countOf` as the plural noun. The level is PATCH: before 1.0.0, a new export raises PATCH.

## 0.0.40

### Patch Changes

- 9aab03c: `SecretShape` has a new optional field `anchors`, and each shape of `SECRET_SHAPES` sets it. Each match of a pattern holds one of the anchors of its shape, for example `ghp_`. Thus a filter can skip a text with no anchor before the patterns run. PATCH: a new optional field before 1.0.0.

## 0.0.39

### Patch Changes

- 5018e7f: The new entry `./word-index` has `WordIndex`, a ranked search by words that changes one document at a time, with `wordCounts`, `searchTerms`, `textWords`, `wordAgrees`, `termsIn`, `markRanges` and `snippetOf`. PATCH: new exports before 1.0.0.

## 0.0.38

### Patch Changes

- f2bacde: `findSecretShapes` makes the copies of each pattern one time, and one test of a copy skips each shape with no match. A text with no token makes no pattern and no list of matches. The matches do not change.

## 0.0.37

### Patch Changes

- f8433e1: The entry `./redact` has `redactHomeFolders` and `findHomeFolders`. They find the home folders of a text (Windows, macOS and Linux) and put a mark in place of each name. `ANONYMOUS_HOME_NAMES` has the names that name no person, for example `runner`.

## 0.0.36

### Patch Changes

- 00276fb: The entry `./passage` has `splitPassages`. It divides a long text into passages of a limit of words, by paragraph, for a search. A paragraph longer than the limit becomes windows with an optional overlap.

## 0.0.35

### Patch Changes

- ef26866: The new entry `./links` has `textLinks`. It finds the web links of a plain text, each with its place in the text. The punctuation of a sentence after a link and a closing bracket with no opening bracket are not part of the link.

## 0.0.34

### Patch Changes

- 08937e7: The new entry `./typo` has `editDistance`, `typoEdits` and `typoSearch`: a word search that forgives a typo of one or two edits.

## 0.0.33

### Patch Changes

- ab4abed: The new entry `./class-names` has `classNames`. It joins the class names of an element with one space, in their order. A part that is `false`, `null`, `undefined` or the empty text gives no class. The function removes the HTML white space at the two ends of each part. It replaces the copies in site-pages and lag. The level is PATCH: before 1.0.0, a new export raises PATCH.

## 0.0.32

### Patch Changes

- cf73799: The entry `@mark1russell7/text/english` has `durationOf`. This function gives a duration in words, for example "3 min 12 s" or "2 h 5 min".

## 0.0.31

### Patch Changes

- 99c8c61: The entry `./english` has `agoOf`. It gives the age of a time in words: "just now", "5 min ago", "3 h ago" or "2 days ago".

## 0.0.30

### Patch Changes

- 44a5cfc: The new entry `./vector` ranks documents by the cosine of their embedding vectors (`vectorIndex`, `vectorRank`). `fuseRanks` joins a BM25 rank and a vector rank by reciprocal rank fusion. `vectorIndexBytes` and `vectorIndexOf` write and read a binary form of the index.

## 0.0.29

### Patch Changes

- 78b71b8: PATCH: a new option before 1.0. `foldSpace(text, { controls: true })` also folds each control character (the C0 controls, DEL and the C1 controls) to one space. The default keeps the old result.
  
  - A one-line text of a log or a notice can quote a damaged file (NUL bytes) or a terminal (escape codes). With the option, the result has no control character and no line end.
  - A repository of the owner has two local copies of this fold with a cut. They change to `foldSpace` with `controls` and `truncate` after this release.

## 0.0.28

PATCH: a new entry before 1.0. The new entry `@mark1russell7/text/chain` has `errorChain` and `ERROR_CHAIN_DEPTH`. The other entries do not change.

- `errorChain(error)` gives the text of a thrown value and of each `cause` after it. The function `fetch` of Node.js throws "fetch failed", and only its cause tells the fault.
- Each link gives its message, its code when the message does not hold it, and at most 3 errors of an `AggregateError`.
- The function reads at most `ERROR_CHAIN_DEPTH` (5) causes, stops at a cycle and does not throw.

## 0.0.27

PATCH: a new entry before 1.0. The new entry `@mark1russell7/text/lines` has `textLines`. The other entries do not change.

- `textLines(chunks, options)` gives the lines of a stream of UTF-8 bytes, one line at a time. A caller holds one line, not the whole text.
- A line longer than `maxLineLength` stops the read.

## 0.0.26

PATCH: a new entry before 1.0. The new entry `@mark1russell7/text/english-search` has `ENGLISH_STOP_WORDS` and `sStem`. The other entries do not change.

- `ENGLISH_STOP_WORDS` is a stop list for a search of English questions. Without it, a rank reads the words "what", "do" and "I" of a question.
- `sStem` cuts the plural ending of a word with the S stemmer of Harman (1991), so a plural and its singular have one key.

## 0.0.25

PATCH: a new entry before 1.0. The new entry `@mark1russell7/text/space` has `foldSpace`. The other entries do not change.

- `foldSpace(text)` changes each run of white space to one space, and removes the white space at the two ends. A tab, a line end and a no-break space are white space.
- The function does not change the letters or their Unicode form. To compare texts, use `normalize` before it.
- The entry imports no other entry. Its limit is 150 bytes, predicted before its first measure.
- The repositories of the owner have approximately 50 copies of this fold. They import `foldSpace` after this release.

Runtime dependencies: no change against `0.0.24` (none).

## 0.0.24

PATCH: a new export before 1.0. The entry `./search` has `matchKey`. The root entry does not change, so it stays below its limit of 700 bytes.

- `matchKey(text, separator = " ")` gives the match key of a name: the search key, with the separator between its words.
- A word is a run of letters, marks and digits. Thus punctuation and white space are not significant.
- Two spellings of one name give one key: "ACME, Inc." and "acme inc" give "acme inc".
- With the separator "", "Inc Ransom" and "IncRansom" give "incransom".
- Two alerts sources had their own folds of names for their correlation keys. They import `matchKey` after this release.
Runtime dependencies: no change against `0.0.23` (none).

## 0.0.23

PATCH: a new entry before 1.0. The new entry `@mark1russell7/text/bm25` has the ranked search Okapi BM25. The other entries do not change.

- `bm25Index(corpus, { k1, b })` gives the index of a corpus as plain data: the lengths, the mean length and the postings of each term.
- `bm25Rank(index, query)` gives the score of each document, best first. The weight of a term is the IDF of Lucene, so it is always more than 0.
- A term two times in a query counts one time. A term with the name of a property of an object, for example `__proto__`, is a normal term.
- The entry imports no other entry. Its limit is 700 bytes, predicted before its first measure.
- The first user is the search of the cited units of a guidebook, for the answers of a local language model.

Runtime dependencies: no change against `0.0.21` (none).

## 0.0.21

An automated dependency update changes the shipped files, so this PATCH ships them.

## 0.0.20

PATCH: a new entry and a new export before 1.0. The new entry `@mark1russell7/text/plain-text` has `plainText`. The other entries do not change.

- `plainText(html)` gives the plain text of a part of HTML: `scanHtml`, then `decodeReferences`, with one space for each run of white space.
- `undefined`, and a text with no characters, give `undefined`.
- Three source adapters of alerts had a copy of it. They import it after this release.
- Each tag gives one space, as in `scanHtml`. Thus `<b>3</b>,` gives `3 ,`.
- The function has its own entry. In `./references` it bundled `scanHtml`: 9456 bytes, more than the 9000 bytes of that entry. Thus `./html` and `./references` do not change.

Runtime dependencies: no change against `0.0.19` (none).

## 0.0.19

PATCH: a new export before 1.0. The new entry `@mark1russell7/text/print` has `createPrinter`. The root entry does not change.

- `createPrinter({ out, err?, secrets? })` gives a printer of the output of a command-line tool: `line`, `table`, `status`, `warn`, `error` and `json`.
- The streams are parameters, so the entry imports no `node:` module, and a test gives a buffer.
- Before each write, the printer removes each known secret and each shape of a token.
- A table measures each cell in graphemes, and a line has no spaces at its end.
- The printer is for the output of a CLI. A diagnostic of a library or a service goes to a log record with its trace context, not to the printer.
- The limit of `./print` is 3800 bytes, predicted before its first measure.

Runtime dependencies: no change against `0.0.18` (none).

## 0.0.18

PATCH: a new entry before 1.0. The new entry `@mark1russell7/text/passage` has `passageKey` and `findPassage`. The other entries do not change.

- `findPassage(text, passage)` gives the span of a passage in a text, for example of a quote in its source.
- `passageKey(text)` gives the key that the search compares.

## 0.0.17

PATCH: a new export before 1.0. The new entry `@mark1russell7/text/shell` has `escapeShell`. The root entry does not change.

- `escapeShell(text)` gives one word that a POSIX shell reads as the text, with no expansion and no split into words.
- A text of safe characters only stays as it is. Each other text goes in single quotes, and each `'` becomes `'\''`. The empty text becomes `''`.
- A text with NUL gives a `RangeError`, because a shell word cannot hold NUL.
- On Linux, the tests start `sh -c` with `printf` and compare the words that the shell read, on 26 hard cases and 1000 seeded strings.
- The first version put `escapeShell` in the root entry. The root entry had 784 bytes in CI, more than its limit of 700 bytes. So `escapeShell` is in its own entry, `./shell`, with a limit of 250 bytes.
- The first user is a generator of setup scripts for servers.

Runtime dependencies: no change against `0.0.16` (none).

## 0.0.16

PATCH: a new export before 1.0. The new entry `@mark1russell7/text/references` has `decodeReferences`. The root entry and the entry `./html` do not change.

- `decodeReferences(text)` decodes the character references of HTML content, as the tokenizer of the HTML Living Standard does.
- The named references come from the table of the standard, with its 2231 names. The longest name wins, and the 106 legacy names are also correct with no semicolon.
- A decimal or hexadecimal reference gives its code point. The value 0, a surrogate and a value above `0x10FFFF` give U+FFFD, and `0x80` to `0x9F` give the characters of windows-1252.
- An ampersand with no reference stays as text. The function does not throw, and it is linear in the length of the text.
- The script `scripts/html-references.ts` makes the table module `src/html-references.ts` from `entities.json` of the standard (CC BY 4.0).
- The first prediction put the decoder in `./html`, with a limit of 9000 bytes. The entry had 9425 bytes in CI. So the decoder is in its own entry, `./references`, with a limit of 9000 bytes. The limit of `./html` stays at 1100 bytes.
- The first users are the alert sources with HTML descriptions in a feed. News feeds need the same function.

Runtime dependencies: no change against `0.0.15` (none).

## 0.0.15

PATCH: a new export before 1.0. The entry `@mark1russell7/text/search` has `rankerOf`.

- `rankerOf(corpus, form)` computes the IDF and the vector of each document one time. It gives a function `(query) => DocumentScore[]`.
- For each query, the ranker gives the same scores as `rankDocuments(corpus, query, form)`. A property test on 500 seeded corpora holds this.
- `rankDocuments` uses `rankerOf`, so the two functions share one path. Its results do not change.

## 0.0.14

PATCH: new exports before 1.0. The new entry `@mark1russell7/text/search` has a ranked search with TF-IDF. The root entry does not change.

- `searchWords(text, options)` gives the search keys of the words of a text. The options are stop words, a test of a word and a stem.
- `inverseDocumentFrequency(documents, form)` gives the IDF of each term, in the form `plain` (the default) or `smooth`.
- `termVector(words, idf)` and `cosineSimilarity(a, b)` give the TF-IDF vector of a text and the similarity of two vectors.
- `rankDocuments(corpus, query, form)` ranks the documents of a corpus for a query.
- Property tests on seeded corpora: the order of the documents does not change a weight or a score. A term in each document has the plain weight 0.

## 0.0.13

PATCH: a new value of an option before 1.0. `truncate` and `pad` of the entry `./length` have the boundary `word`.

- A cut with the boundary `word` keeps each word whole. The white space and the punctuation before the mark go out. When no word fits, the cut keeps the graphemes that fit.
- `pad` with the boundary `word` adds only whole words of the fill.

## 0.0.12

PATCH: new exports before 1.0. The entry `@mark1russell7/text/redact` finds a secret by its context.

- `CONTEXT_SHAPES` finds the value of a secret by the text around it: a parameter, a variable or a field with the name of a secret (`secret-parameter`), a flag (`secret-flag`), the password of a URL (`url-password`), an `Authorization` header (`authorization`) and the user option of curl (`user-password`). A match is the value only, so the name stays.
- `isSecretName(name)` tells if a name is the name of a secret, by the same rule.
- A shape can give the span of a part of its match, with a group with the name `secret`. The shapes of `SECRET_SHAPES` have no such group, so their matches do not change.
- The default shapes of `findSecretShapes` and `redactSecretShapes` do not change. A caller adds `CONTEXT_SHAPES` to its list.
- headroom redacts the command lines in its logs with these shapes after this version is on npm.
- The limit of the entry `./redact` is 2400 bytes, predicted before the code. The measure is 2275 bytes.

Runtime dependencies: no change against `0.0.11` (none).

## 0.0.11

PATCH: a new export before 1.0. The new entry `@mark1russell7/text/english` has `countOf` and the new `listOf`.

- `listOf(parts, options?)` joins the parts into an English list: "a", "a and b" or "a, b and c". No part gives an empty text.
- The option `conjunction` sets the word before the last part, and its default is "and". The option `serialComma` adds a comma before the conjunction in a list of three parts or more.
- The list join comes from `listText` of `@mark1russell7/site-pages`. After this version is on npm, site-pages uses `listOf`, `countOf` and `escapeAttribute` in place of its three copies.
- The root entry does not change, because it has 663 of its 700 bytes. A test holds the entry `./english` at 300 bytes or fewer, a limit predicted before its first measure.

Runtime dependencies: no change against `0.0.10` (none).

## 0.0.10

PATCH: new exports before 1.0. The new entry `@mark1russell7/text/html` has `scanHtml`, its types and `HTML_SKIP`.

- `scanHtml` scans HTML for its text and its start tags in one linear pass, with no DOM. Each start tag gives its name and its attributes.
- The content of each element of the option `skip` gives no text and no element. The default is `script`, `style` and `template`.
- The content of a script, a style, a title or a text area has no tags.
- The scan comes from `noScriptText` of `@mark1russell7/site-pages`. After this version is on npm, site-pages keeps only its floor of text, and its check of the icon link uses the same scan.
- A test holds the entry `./html` at 1100 bytes or fewer, a limit predicted before its first measure. The root entry does not change.

Runtime dependencies: no change against `0.0.9` (none).

## 0.0.9

PATCH: new exports before 1.0. The new entry `@mark1russell7/text/order` has two orders of texts: `compareCodeUnits` and `compareCodePoints`.

- `compareCodeUnits` compares the UTF-16 code units, as the operator `<` and the default sort do.
- `compareCodePoints` compares the Unicode code points. A surrogate pair is one code point, and a lone surrogate is its own code point.
- The two orders are different only in one case. At the first code point that is different, one text has a code point above U+FFFF. The other text has a lone surrogate or a code unit from U+E000 to U+FFFF.
- A test compares `compareCodePoints` with a reference order for each two texts of 3 code units or fewer, with each pair and each lone surrogate. The same test holds the rule of the case where the two orders are different.
- The six copies of the order of the code units in `mark1russell7/alerts` move to `compareCodeUnits` after this version is on npm.
- The orders are in their own entry, so the root entry does not change. With the orders, the root entry had 867 bytes after `esbuild` and `gzip` at level 9, above its limit of 700 bytes. A test holds the entry `./order` at 400 bytes or fewer.

Runtime dependencies: no change against `0.0.8` (none).

## 0.0.8

PATCH: new exports before 1.0. The entry `@mark1russell7/text/redact` finds the tokens of known services by their shape.

- `findSecretShapes` finds each token of a known shape in a text: GitHub, npm, Anthropic, AWS, Slack, Bearer values and private key blocks. Each match gives the name of its shape and its span, not the token.
- `redactSecretShapes` puts a mark in place of each match.
- `findSecretShapesInValue` examines each string of a value, for example a JSON document, and gives the path to each match.
- `SECRET_SHAPES` is the catalog. Each function also takes its own list of shapes.
- The entry `./redact` is 1692 bytes after `esbuild` and `gzip` at level 9, and a test holds it at 1900 bytes or fewer. The root entry does not change.

Runtime dependencies: no change against `0.0.7` (none).

## 0.0.7

PATCH: a new export before 1.0. The new entry `@mark1russell7/text/parts` has `partsAt` and `partsOf`, and their type `TextPart`.

- `partsAt` divides a text into parts at ranges of code units. It sorts the ranges, joins the ranges that overlap and clamps each range to the text.
- `partsOf` divides a text into parts at each copy of a text, from the start, with no overlap.
- The two functions come from `@mark1russell7/site-pages`, which drops its copies in a later version.
- The entry `./parts` is 326 bytes after `esbuild` and `gzip` at level 9, and a test holds it at 450 bytes or fewer. The root entry does not change.

Runtime dependencies: no change against `0.0.6` (none).

## 0.0.6

PATCH: a new export before 1.0. The new entry `@mark1russell7/text/length` has `textLength`, `truncate` and `pad`, and their types `TextUnit`, `TextBoundary`, `TruncateOptions` and `PadOptions`.

- Each function counts in UTF-16 code units, in code points or in graphemes. The graphemes come from `Intl.Segmenter`.
- `truncate` cuts a text to `max` units or fewer, with the mark "…" at the end. The cut keeps each grapheme whole by default, and it never splits a surrogate pair.
- `pad` adds a fill at the start, at the end or at the two sides, to a width. It does not add a part of a grapheme of the fill.
- The 18 copies of a cut in the atlas list are test fixtures. `test/cut-differences.ts` gives each difference and its reason.
- The entry `./length` is 721 bytes after `esbuild` and `gzip` at level 9, and a test holds it at 850 bytes or fewer. The root entry does not change.

Runtime dependencies: no change against `0.0.5` (none).

## 0.0.5

PATCH: a new export before 1.0. The root entry has `errorMessage`, the text of a thrown value.

- `errorMessage` gives the message of an error. It reads the field `message`, so an `Error` from another realm also gives its message.
- The function does not throw. A value that makes `String` throw gives the tag of `Object.prototype.toString`, and a revoked `Proxy` gives `[object]`.

Runtime dependencies: no change against `0.0.4` (none).

## 0.0.4

PATCH: a new export before 1.0. The new entry `@mark1russell7/text/redact` has `redactSecrets` and its types `Secret` and `RedactOptions`.

- `redactSecrets` puts a mark in place of each secret in a text: the raw form, the forms of `encodeURIComponent` and `URLSearchParams`, and the Base64 form of an HTTP Basic pair.
- The function is in its own entry, so the root entry stays at 531 bytes. The entry `./redact` is 705 bytes after `esbuild` and `gzip` at level 9, and a test holds it at 800 bytes or fewer.

Runtime dependencies: no change against `0.0.3` (none).

## 0.0.3

PATCH: new exports before 1.0. The root entry has `countOf`, `wordSearch` and `searchKey`.

- `countOf` gives a count with a noun, for example "1 site" and "1,024 sites".
- `wordSearch` gives the test of a search: a text agrees when it has each word, in any order and in any case.
- `searchKey` gives the folded form that the test compares, with no rules of a locale.

## 0.0.2

PATCH: new exports before 1.0. The escapes of a GitHub Actions workflow command: `escapeWorkflowData` and `escapeWorkflowProperty`.

- `escapeWorkflowData` changes `%`, CR and LF to `%25`, `%0D` and `%0A`. `escapeWorkflowProperty` also changes `:` and `,` to `%3A` and `%2C`.
- The 5 copies of the atlas list with these escapes are test fixtures. Each gives the output of its home function, with no difference.
- The root entry is 321 bytes after `esbuild` and `gzip` at level 9, in place of 250. The limit of the test stays at 700 bytes.

Runtime dependencies: no change against `0.0.1` (none). The new dev dependency `@vitest/coverage-v8` gives the coverage of the shared CI.

## 0.0.1

The first version. It has the escapes: `escapeHtml`, `escapeAttribute`, `escapeRegExp` and `escapeMarkdown`.

- The tests run 53 copies of these functions from other repositories as fixtures. `test/differences.ts` gives each difference and its reason.
- The root entry is 250 bytes after `esbuild` and `gzip` at level 9. A test holds it at 700 bytes or fewer.

Runtime dependencies: none.
