# Roadmap

This file is the plan of text. The Status page of the site reads it, and the tracker of the project mirrors it.

The scope goes by groups of purpose, in this order: the escapes, case conversion, padding and truncation, templates, and English word forms.

| ID | Item | Priority | Status | Summary |
| --- | --- | --- | --- | --- |
| X1 | The escapes | P1 | done | `@mark1russell7/text` 0.0.1 with `escapeHtml`, `escapeAttribute`, `escapeRegExp` and `escapeMarkdown`. The 53 copies of the atlas list are test fixtures, with each difference and its reason. The site has a demo. |
| X2 | The escapes of workflow commands | P2 | done | `@mark1russell7/text` 0.0.2 with `escapeWorkflowData` and `escapeWorkflowProperty`, for the text of a GitHub Actions workflow command. The 5 copies of the atlas list are test fixtures. |
| X3 | The PRs to the copies | P1 | in progress | A pull request to each repository with a copy replaces the copy with an import of `@mark1russell7/text`. 50 of the 58 copies give the output of a home function. The other 8 are other functions and stay. |
| X4 | Case conversion | P2 | done | The entry `@mark1russell7/text/case`: `caseWords` gives the words of a name, and `camelCase`, `pascalCase`, `kebabCase`, `snakeCase`, `titleCase` and `sentenceCase` join them. `upperFirst` and `lowerFirst` change only the first letter. 20 copies from the public repositories are test fixtures. |
| X5 | Padding and truncation | P2 | done | `textLength`, `truncate` and `pad` in 0.0.6, in the entry `@mark1russell7/text/length`. They count code units, code points or graphemes, and a cut keeps each grapheme whole. The 18 copies of a cut in the atlas are test fixtures. The atlas has no copy of a padding function. |
| X6 | Templates | P3 | done | `fillTemplate` and `templateVariables` in 0.0.47, in the entry `@mark1russell7/text/template`. They fill `${name}` and `${name:format}` from a record or a function. The link filler of a views package is the test fixture: 2000 seeded templates give the same text. |
| X7 | English word forms | P3 | done | `countOf` in 0.0.3 gives a count with a noun, and `listOf` in 0.0.11 gives a list with "and". The entry `@mark1russell7/text/plural` has `pluralOf`, the plural form of a noun. 26 copies of a count or a list from the public repositories are test fixtures. |
| X8 | A word search | P3 | done | `wordSearch` and `searchKey` in 0.0.3. The search folds the case with no rules of a locale, and the tests pin the Unicode cases. |
| X9 | The removal of secrets | P2 | in progress | `redactSecrets` in 0.0.4, in the entry `@mark1russell7/text/redact`. It removes the raw, URL and HTTP Basic forms of each secret. The API clients of the market are its first users. |
| X10 | The text of a thrown value | P2 | done | `errorMessage` in 0.0.5 gives the message of an error, also from another realm, and does not throw. |
| X11 | The live demo site | P2 | done | The home page of the site runs seven demos of the package in the browser: the HTML parser reads each escape, a pattern finds the text, the runner reads a warning, cuts and padding by grapheme, a word search, the forms of a secret in a log and the text of each thrown value. |
| X12 | The decode of character references | P2 | done | `decodeReferences` in 0.0.16, in the entry `@mark1russell7/text/references`. It decodes the named and numeric references of HTML content as the standard does, with the 2231 names of its table. Feeds with HTML descriptions are its first users. |
| X13 | The escape of a shell word | P2 | done | `escapeShell` in 0.0.17, in the entry `@mark1russell7/text/shell`. It gives one word that a POSIX shell reads as the text. The tests start `sh -c` on Linux. A generator of setup scripts for servers is its first user. |
| X14 | The passages of a long text | P2 | in progress | `splitPassages` in 0.0.36, in the entry `@mark1russell7/text/passage`. It divides a text into passages of a limit of words, by paragraph, for a search. A workflow that answers from cited sources is its first user. |
| X15 | The check of a color for CSS | P3 | done | `cssColor` in the entry `@mark1russell7/text/css`. It gives a color back when it is safe in a rule of CSS, and throws for each other text. Its first planned user is `@mark1russell7/visuals`, for its still pictures. |
| X16 | The bytes and the characters of a text | P2 | done | `utf8Size`, `CLOUDEVENTS_STRING_PATTERN` and `EXACT_TEXT_PATTERN` in the entry `@mark1russell7/text/unicode`. They are the byte limit and the text rule of an event envelope. An event log is its first user. |
| X17 | The join of the parts that are present | P3 | done | `joinPresent` in the entry `@mark1russell7/text/join`. It leaves out each absent or empty part, and it puts the separator only between two present parts. |
| X18 | The CSS property of a style key | P3 | done | `cssPropertyName` in the entry `@mark1russell7/text/css`. It gives a custom property back with no change and gives a vendor name its first hyphen. Its first user is a server that writes style attributes. |
| X19 | The slug of a title | P3 | done | `slugOf` in the entry `@mark1russell7/text/slug`. It gives small ASCII letters and digits with one hyphen between the words, and it stops at 60 characters by default. |
| X20 | The place of an index | P3 | done | `placeAt` in the entry `@mark1russell7/text/lines`. It gives the line and the column of an index, for a message about a match. |
| X21 | The pairs of texts with the same words | P3 | done | `wordPairs` in the entry `@mark1russell7/text/word-pairs`. It scores two texts of a set by their common words with BM25, to find two records that say the same thing. |
| X22 | The users of addresses | P3 | done | `redactAddressUsers` in the entry `@mark1russell7/text/redact`. It puts a mark in place of the user of `user@host`. The option `skipKeys` of `findSecretShapesInValue` skips a field with bytes. |
