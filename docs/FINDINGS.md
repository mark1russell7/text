# The 72 findings of the review

A review of the source gave these 72 findings. Each one has a state:

- **Repaired:** this change has the repair. The row names the test, or the document for a fault of a text.
- **Repaired before:** an earlier version has the repair.
- **Refused:** the row gives the reason.
- **Open:** the row names the next step.

| # | Area | Finding | State |
| --- | --- | --- | --- |
| 1 | CI | CI runs only Node.js 26, and `engines` permits 22.12 | Open. It needs a workflow file: `notes/workflows.patch` |
| 2 | Documents | The roadmap and the notes describe work that is done | Repaired: row X24, and one old patch is gone |
| 3 | Documents | The changelog has no section for some versions | Repaired: `entries.test.ts` |
| 4 | Documents | The first paragraph of the README names ten groups of 33 entries | Repaired: a table, `entries.test.ts` |
| 5 | Documents | Examples of the README have errors, and no gate runs them | Repaired: `readme.test.ts` |
| 6 | Documents | The README does not name `boundary: "word"` | Repaired: a rule and an example, `readme.test.ts` |
| 7 | Tests | The speed gate has no case for the growth | Repaired before: `bench/growth-gate.ts` |
| 8 | Documents | The description of the package has 2009 characters | Repaired: `entries.test.ts` |
| 9 | Ranks | Three entries have one score type with three names | Repaired: `RankScore` and `queryWords`, `search.test.ts` |
| 10 | Ranks | `bm25Rank` gives each document, also with the score 0 | Repaired: the options `hits` and `limit`, `bm25.test.ts`. A heap is refused, because a sort of the hits is enough |
| 11 | Ranks | No function reads the `format` of an index | Repaired: `bm25.test.ts`, `vector.test.ts` |
| 12 | Tests | The size gate does not have `./css` and `./vector` | Repaired: `bytes.test.ts` |
| 13 | Errors | `errorChain` drops causes, and it cuts with no sign | Repaired: `error.test.ts` |
| 14 | Word forms | `cssPropertyName("cssFloat")` gives a false name | Repaired: `css.test.ts` |
| 15 | Search | `ENGLISH_STOP_WORDS` does not have all words that its text promises | Repaired: `english-search.test.ts` |
| 16 | Search | `sStem` leaves an apostrophe, and gives an empty text for `s` | Repaired: `english-search.test.ts` |
| 17 | HTML | The scan does not end a comment at `--!>` | Repaired: `html.test.ts`. The fault of a nested template had its repair before |
| 18 | Speed | `truncate` at a word needs quadratic time | Repaired before: the growth gate |
| 19 | Speed | `textLines` needs quadratic time for a long line | Repaired before: the growth gate |
| 20 | Tests | A test of the links measures the clock | Repaired: a case of the growth gate |
| 21 | Links | A link keeps a closing quote or a full stop of Chinese | Repaired: `links.test.ts` |
| 22 | Links | The text about the GFM rules is not correct | Repaired: the four differences, `links.test.ts` |
| 23 | Exports | Four exports have no caller | Refused. Three have callers now. `cssPropertyName` stays, because it writes a safe style name on a server |
| 24 | Speed | A miss of a full `textMemo` is slow | Repaired before: the growth gate |
| 25 | Order | Two packages have a copy of `compareCodeUnits` | Refused. The two copies are gone already |
| 26 | Passages | `splitPassages` has no limit for a text with no spaces | Repaired: `passage.test.ts` |
| 27 | Passages | `splitPassages` throws for a very long paragraph | Repaired: `passage.test.ts` |
| 28 | HTML | `plain-text.ts` folds the white space with its own pattern | Repaired: it uses `foldSpace`, `plain-text.test.ts` |
| 29 | Word forms | `pluralOf` and `countOf` give wrong forms | Repaired: `plural.test.ts` |
| 30 | Printer | A reader that closes the pipe ends the tool with a stack trace | Repaired: `endOnClosedPipe`, `print.test.ts`. Each tool calls it, because only the tool can end its process |
| 31 | Printer | A cell with a line end breaks its row | Repaired: `print.test.ts` |
| 32 | Printer | The table measures its cells before the redaction | Repaired: `print.test.ts` |
| 33 | Printer | A control character of a text goes to the screen | Repaired: `print.test.ts` |
| 34 | Printer | A very long list throws in `printer.json` | Repaired for a value that is a list: `print.test.ts`. The text gives the limit for a list in a field |
| 35 | Tests | Two property tests have no seed | Repaired: `seeds.test.ts` |
| 36 | Tests | 32 planted faults keep all tests green | Repaired: `tables.test.ts` and the tests of each module. A higher mutation limit is open, because it needs a CI run |
| 37 | Redaction | One module has five subjects | Repaired: one module for each subject, `redact.test.ts` |
| 38 | Redaction | `redactSecrets` leaves three forms of a secret | Repaired: `redact.test.ts` |
| 39 | Redaction | A secret with a line end masks nothing | Repaired: `redact.test.ts` |
| 40 | Redaction | Seven token formats have no shape | Repaired: `redact.test.ts` |
| 41 | Redaction | The shapes have no source and no date | Repaired: `secret-shape-sources.json`, `secret-shape-dates.test.ts`. The monthly start is open: `notes/workflows.patch` |
| 42 | Redaction | The context shapes stop too early or too late | Repaired: `redact.test.ts` |
| 43 | Redaction | `url-password` shows a part of some passwords | Repaired: also the shape `url-user`, `redact.test.ts` |
| 44 | Redaction | The scan of a value does not read the name of a field | Repaired: `redact.test.ts` |
| 45 | Redaction | The scan throws for an array with a hole | Repaired: `redact.test.ts` |
| 46 | Redaction | The scan does not read a `Map`, a `Set`, an `Error` or a `URL` | Repaired: `redact.test.ts` |
| 47 | Redaction | A Windows name with a space loses only its first word | Repaired: `redact-home.test.ts`. The text gives the limit for a first word that names no person |
| 48 | Redaction | `redactAddressUsers` leaves the user of five forms | Repaired: `redact-address.test.ts` |
| 49 | Search | `matchKey` turns the trade mark sign into letters | Repaired: `search.test.ts`, `word-index.test.ts` |
| 50 | Speed | `wordSearch` makes one key many times | Repaired before: the growth gate |
| 51 | Vectors | The text says that a cosine is exactly 1 | Repaired: the text gives the error |
| 52 | Shell | No text says that a word with `-` stays an option | Repaired: the text names `--` |
| 53 | Word forms | `slugOf` drops letters such as `ß` | Repaired: `slug.test.ts` |
| 54 | Templates | `fillTemplate` throws for a lone surrogate | Repaired: `template.test.ts` |
| 55 | Speed | `editDistance` with a limit fills the full table | Repaired before: the growth gate |
| 56 | Tests | The test of the vectors has its own random numbers | Repaired: `vector.test.ts` uses the shared package |
| 57 | Vectors | The entry belongs to a different package | Open. The package does not exist yet. Row X31 has the date |
| 58 | Vectors | The numerical claims of the vectors are not true | Repaired: `vector.test.ts` |
| 59 | Vectors | `vectorRank` throws on an empty index | Repaired: `vector.test.ts` |
| 60 | Ranks | `fuseRanks` breaks its tie rule, and counts a document two times | Repaired: `vector.test.ts` |
| 61 | Ranks | `fuseRanks` gives points to documents with no hit | Repaired: the option `hits` of the ranks, `vector.test.ts` |
| 62 | Tests | The default `k` of `fuseRanks` has no test | Repaired: `vector.test.ts` |
| 63 | Ranks | The parameters of BM25 are written two times | Repaired: `BM25_K1` and `BM25_B`, `bm25.test.ts` |
| 64 | Search | Four modules hold a segmenter | Repaired: one module, `segments.ts` |
| 65 | Search | A hit of the option `near` gets no mark | Repaired: `word-index.test.ts` |
| 66 | Search | `snippetOf` can cut an emoji in two parts | Repaired: `word-index.test.ts` |
| 67 | Search | `snippetOf` can give a snippet with no mark | Repaired: `word-index.test.ts` |
| 68 | Search | A weight that is not a number breaks all scores | Repaired: `word-index.test.ts` |
| 69 | Search | The near search compares lengths in code units | Repaired: `word-index.test.ts` |
| 70 | Word pairs | The text about the value `either` is not correct | Repaired: the text gives the rule |
| 71 | Types | Only some options permit an explicit `undefined` | Repaired: each option does, and the API report holds it |
| 72 | Entries | The list of the entries stands in six files | Repaired: `tsdown.config.ts` and the tests read `exports`, `entries.test.ts` |
