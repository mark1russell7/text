# @mark1russell7/text

Plain text helpers with no dependency. Each entry is a small ES module of its own, so a bundle gets only the code that it uses.

| Entry | Contents |
| --- | --- |
| [`.`](#mark1russell7text) | The escapes of five targets, a count with a noun, a word search and the text of a thrown value |
| [`./redact`](#the-removal-of-secrets) | The removal of secrets, of the names in home folders and of the users of addresses |
| [`./length`](#lengths-truncation-and-padding) | Lengths in three units, a cut with a mark, and padding |
| [`./parts`](#marked-parts) | The marked parts of a text |
| [`./order`](#the-order-of-texts) | The orders of texts by code units and by code points |
| [`./html`](#a-scan-of-html) | A scan of HTML for its text and its start tags |
| [`./references`](#the-decode-of-character-references) | The decode of the character references of HTML |
| [`./plain-text`](#the-plain-text-of-html) | The plain text of HTML |
| [`./english`](#english-word-forms) | A count, a list, an age and a duration in words |
| [`./passage`](#a-passage-in-a-text) | A passage in a text, and the passages of a long text |
| [`./search`](#a-ranked-search) | The search keys of a text, and a ranked search with TF-IDF |
| [`./typo`](#a-search-that-forgives-a-typo) | A word search that forgives a typo |
| [`./english-search`](#a-ranked-search) | A stop list and a stemmer for English |
| [`./bm25`](#a-ranked-search-with-bm25) | A ranked search with BM25 |
| [`./word-index`](#a-word-index-that-changes-one-document-at-a-time) | A word index that changes one document at a time, with marks and snippets |
| [`./word-pairs`](#the-pairs-of-texts-with-the-same-words) | The pairs of texts with the same words |
| [`./vector`](#a-ranked-search-by-meaning) | A rank of embedding vectors, and the fusion of ranks |
| [`./shell`](#one-word-of-a-posix-shell) | One word of a POSIX shell |
| [`./space`](#white-space) | The fold of white space |
| [`./class-names`](#class-names) | The join of the class names of an element |
| [`./join`](#the-parts-that-are-present) | The join of the parts that are present |
| [`./css`](#a-color-in-a-rule-of-css) | A safe color and the property of a style key |
| [`./links`](#the-web-links-of-a-plain-text) | The web links of a plain text |
| [`./base64`](#bytes-as-base64) | A strict codec of base64 and base64url |
| [`./template`](#the-variables-of-a-template) | The variables of a template |
| [`./lines`](#lines-of-a-stream-of-bytes) | The lines of a stream of bytes, and the place of an index |
| [`./chain`](#the-text-of-a-thrown-value) | The text of a thrown value and of its causes |
| [`./print`](#the-output-of-a-command-line-tool) | The output of a command-line tool |
| [`./case`](#the-case-of-a-name) | The case of a name |
| [`./slug`](#the-slug-of-a-title) | The slug of a title |
| [`./memo`](#a-memory-of-the-values-of-a-text) | A memory of the values of a text |
| [`./plural`](#english-word-forms) | The plural form of a noun |
| [`./unicode`](#the-bytes-and-the-characters-of-a-text) | The bytes of a text in UTF-8, and two patterns |

```sh
pnpm add @mark1russell7/text
```

A test runs each example of this page and compares each value with its comment.

## The escapes

| Function | Target | Changes |
| --- | --- | --- |
| `escapeHtml` | The content of an HTML element | `&`, `<` and `>`, to `&amp;`, `&lt;` and `&gt;` |
| `escapeAttribute` | An HTML attribute value in double or single quotes | `&`, `<`, `>`, `"` and `'`, to `&amp;`, `&lt;`, `&gt;`, `&quot;` and `&#39;` |
| `escapeRegExp` | A pattern of `new RegExp`, outside a character class | A backslash before each syntax character: `^ $ \ . * + ? ( ) [ ] { } \|` |
| `escapeMarkdown` | One line of CommonMark or GitHub Markdown | A backslash before each ASCII punctuation character, and a space for each line end |
| `escapeWorkflowData` | The data of a GitHub Actions workflow command | `%`, CR and LF, to `%25`, `%0D` and `%0A` |
| `escapeWorkflowProperty` | A property value of a workflow command | The characters of `escapeWorkflowData`, and `:` and `,` to `%3A` and `%2C` |

```ts
import { escapeAttribute, escapeHtml, escapeMarkdown, escapeRegExp, escapeWorkflowData, escapeWorkflowProperty } from "@mark1russell7/text";

escapeHtml("a < b & c"); // "a &lt; b &amp; c"
escapeAttribute(`say "hi"`); // "say &quot;hi&quot;"
new RegExp(`^${escapeRegExp("1+1=2?")}$`, "u").test("1+1=2?"); // true
console.log(`::warning title=${escapeWorkflowProperty("a: b")}::${escapeWorkflowData("50%\nnext")}`); // "::warning title=a%3A b::50%25%0Anext"
escapeMarkdown("a | b *c*"); // "a \\| b \\*c\\*"
```

### One word of a POSIX shell

`escapeShell(text)` gives one word that a POSIX shell reads as the text, with no expansion and no split into words. A text of safe characters only (letters, digits and `_ @ % + = : , . / -`) stays as it is. Each other text goes in single quotes, and each `'` becomes `'\''`. The empty text becomes `''`.

A word that starts with `-`, for example `-rf`, is still an option of the command. Put `--` before a word from outside: `rm -- <word>`.

The entry `@mark1russell7/text/shell` has `escapeShell`. The root entry does not have it, to keep its size.

```ts
import { escapeShell } from "@mark1russell7/text/shell";

escapeShell("notes.txt"); // "notes.txt"
escapeShell("my file's name"); // "'my file'\\''s name'"
escapeShell("$HOME"); // "'$HOME'"
```

### A color in a rule of CSS

`cssColor(value)` gives a color back with no change when it is safe in a rule of CSS. Use it for a color from outside in the style element of HTML or SVG. It throws a `RangeError` for each other text.

- A safe text does not end the rule or the style element.
- It opens no string and no comment, and each round bracket has its pair. Thus the next rule stays.
- It does not load an address: `url()` is refused.

The function does not check that the text is a color. A browser ignores a declaration with a wrong color.

The entry `@mark1russell7/text/css` has `cssColor` and `cssPropertyName`. The root entry does not have them, to keep its size.

```ts
import { cssColor } from "@mark1russell7/text/css";

cssColor("oklch(0.7 0.1 200)"); // "oklch(0.7 0.1 200)"
cssColor("red;} .b { fill: blue"); // throws a RangeError
cssColor("red/*"); // throws a RangeError
```

### The CSS property of a style key

`cssPropertyName(key)` gives the CSS property of a key of a style object. A custom property keeps its case. A vendor name gets its first hyphen, which `kebabCase` does not give. The function does not check that a key from outside is safe in a rule.

```ts
import { cssPropertyName } from "@mark1russell7/text/css";

cssPropertyName("backgroundColor"); // "background-color"
cssPropertyName("WebkitLineClamp"); // "-webkit-line-clamp"
cssPropertyName("--pressColor"); // "--pressColor"
```

## White space

`foldSpace(text)` changes each run of white space to one space, and removes the white space at the two ends. Use it for a title, a tag, a key or a one-line preview. A tab, a line end and a no-break space are white space. A text of white space only becomes the empty text.

With `foldSpace(text, { controls: true })`, each control character is white space too: the C0 controls, DEL and the C1 controls. Use it for one line of a log or a notice that quotes a damaged file or a terminal. The result has no control character and no line end. To cut the line to a length, give the result to `truncate`.

The entry `@mark1russell7/text/space` has `foldSpace`. The root entry does not have it, to keep its size.

```ts
import { foldSpace } from "@mark1russell7/text/space";

foldSpace("  two   words  "); // "two words"
foldSpace("line one\nline two"); // "line one line two"
```

## Class names

`classNames(...parts)` joins the class names of an element with one space, in their order. Use it for the `class` attribute of HTML or the `className` of React. A part that is `false`, `null`, `undefined` or the empty text gives no class. Thus a part can be a condition, for example `isOpen && "open"`.

The function removes the HTML white space at the two ends of each part: space, tab, line feed, form feed and carriage return. A part of white space only gives no class. The function keeps the white space inside a part.

The entry `@mark1russell7/text/class-names` has `classNames`. The root entry does not have it, to keep its size.

```ts
import { classNames } from "@mark1russell7/text/class-names";

classNames("a", undefined, false, "", "b"); // "a b"
const isOpen: boolean = true;
classNames("menu", isOpen && "open"); // "menu open"
classNames(" card ", "\twide\n"); // "card wide"
```

### The parts that are present

The entry `@mark1russell7/text/join` has `joinPresent`.

`joinPresent(parts, separator)` joins the parts that are present, in their order, with the separator between them. A part that is `false`, `null`, `undefined` or the empty text is absent, and it gives no separator. Thus a part can be a condition. The function does not change a part, and a part of white space only is present.

```ts
import { joinPresent } from "@mark1russell7/text/join";

joinPresent(["3 files", undefined, "", "2 h ago"], " · "); // "3 files · 2 h ago"
const isOpen: boolean = false;
joinPresent([isOpen && "open", "new"], ", "); // "new"
```

### The web links of a plain text

The entry `@mark1russell7/text/links` has `textLinks`. Since 0.0.35.

`textLinks(text)` finds each URL that starts with `http://` or `https://`, with its place in the text. A page that shows a message makes a link of each one, and the text between them stays text.

- A link ends at white space, `<`, `>`, `"` or a backtick.
- It also ends at the punctuation of Chinese and Japanese, because these languages write no space after it.
- The punctuation of a sentence after a link is not part of it. The characters are `.,:;!?'*_~…` and the typographic quotes.
- A closing bracket at the end is part of the link only when the link has its opening bracket.

The rules start from the extended autolinks of GitHub Flavored Markdown. The doc comment of the function has the differences. One of them is that a link with no scheme, for example `www.example.com`, is not a link.

```ts
import { textLinks } from "@mark1russell7/text/links";

textLinks("Open https://example.com/a, then (https://example.com/b).");
// [{ url: "https://example.com/a", start: 5, end: 26 }, { url: "https://example.com/b", start: 34, end: 55 }]
```

### Bytes as base64

The entry `@mark1russell7/text/base64` is a strict codec of base64 and base64url (RFC 4648).

| Function | Result |
| --- | --- |
| `encodeBase64(bytes)` | The base64 text, with padding |
| `decodeBase64(text)` | The bytes, or `undefined` |
| `base64Size(text)` | The number of bytes of a canonical base64 text, with no decode |
| `encodeBase64Url(bytes)` | The base64url text, with no padding |
| `decodeBase64Url(text)` | The bytes, or `undefined` |

A decoder accepts only the canonical text of its bytes. White space, wrong padding, the other alphabet and last bits that are not zero give `undefined`. Thus no two texts give the same bytes, and a text can be a key or part of a signed document.

```ts
import { decodeBase64, encodeBase64, encodeBase64Url } from "@mark1russell7/text/base64";

encodeBase64(new Uint8Array([251, 255])); // "+/8="
encodeBase64Url(new Uint8Array([251, 255])); // "-_8"
decodeBase64("QQ=="); // new Uint8Array([65])
decodeBase64("QR=="); // undefined: `atob` reads it as the byte 65
```

### The variables of a template

The entry `@mark1russell7/text/template` has `fillTemplate` and `templateVariables`. Since 0.0.47.

`fillTemplate(template, values)` fills each variable of a template in one pass. A variable is `${name}` or `${name:format}`. A name starts with a letter or `_`, and then has letters, digits, `_`, `.` and `-`. The format is the text after the first `:`.

- The values are a record of texts or a function. The function gets the name, the format, the text and the place of each variable.
- With a record, the format `raw` gives the value as it is, and `percentencode` gives it with `encodeURIComponent`.
- A variable with no value, an unknown name or an unknown format stays as it is. Thus a mistake shows in the result.
- The function does not fill a value again. A value that contains `${name}` stays as it is.

`templateVariables(template)` gives each variable of a template with its place. Use it to examine the names of a template before the fill.

```ts
import { fillTemplate, templateVariables } from "@mark1russell7/text/template";

fillTemplate("/search?q=${q:percentencode}&tab=${tab}", { q: "a b", tab: "logs" }); // "/search?q=a%20b&tab=logs"
fillTemplate("${a} ${b}", { a: "1" }); // "1 ${b}"
fillTemplate("from ${start:date}", ({ name, format }) =>
  name === "start" && format === "date" ? new Date(0).toISOString() : undefined,
); // "from 1970-01-01T00:00:00.000Z"
templateVariables("${a} ${b:raw}").map((v) => v.name); // ["a", "b"]
```

## The case of a name

The entry `@mark1russell7/text/case` changes the case of a name, for example the name of a field, a file or a flag. The root entry does not have these functions, to keep its size.

| Function | `HTMLParser_v2` | `release-notes` |
| --- | --- | --- |
| `camelCase` | `htmlParserV2` | `releaseNotes` |
| `pascalCase` | `HtmlParserV2` | `ReleaseNotes` |
| `kebabCase` | `html-parser-v2` | `release-notes` |
| `snakeCase` | `html_parser_v2` | `release_notes` |
| `titleCase` | `HTML Parser V2` | `Release Notes` |
| `sentenceCase` | `HTML parser v2` | `Release notes` |

`caseWords(name)` gives the words that each of these functions uses. A word is a run of letters, marks and digits, and each other character is a separator. A new word also starts at two places:

- At a capital letter after a small letter or a digit: `fooBar` gives `foo` and `Bar`.
- At the last capital letter of a run, before a small letter: `HTMLParser` gives `HTML` and `Parser`.

`upperFirst(text)` gives a text with a capital first letter, for the start of a sentence. `lowerFirst(text)` gives a text with a small first letter. It does not change a text that starts with two capital letters, for example `HTML text`. The two functions keep the rest of the text.

```ts
import { camelCase, caseWords, kebabCase, sentenceCase, upperFirst } from "@mark1russell7/text/case";

caseWords("userID_of"); // ["user", "ID", "of"]
camelCase("max-body-bytes"); // "maxBodyBytes"
kebabCase("maxBodyBytes"); // "max-body-bytes"
sentenceCase("getting-started"); // "Getting started"
upperFirst("the walls overlap."); // "The walls overlap."
```

### The slug of a title

The entry `@mark1russell7/text/slug` has `slugOf(title, { max })`. It gives the text of a title for an address, a file name or an id. Since 0.0.50.

- The slug has small ASCII letters and digits, with one hyphen between the words. A letter loses its accents.
- A Latin letter with no accent to remove gives its ASCII letters: `Straße` gives `strasse`, and `Øl` gives `ol`.
- A slug stops at `max` characters, 60 by default. It has no hyphen at its start or its end.
- A title with no ASCII letter and no digit gives an empty text. Give it a different id.

`kebabCase` is for the name of a field or a file. It starts a new word at a capital letter: `GitHub` gives `git-hub`. `slugOf` gives `github`.

```ts
import { slugOf } from "@mark1russell7/text/slug";

slugOf("Crème brûlée, part 2"); // "creme-brulee-part-2"
slugOf("GitHub Actions: a guide", { max: 14 }); // "github-actions"
```

## A memory of the values of a text

The entry `@mark1russell7/text/memo` keeps the values of a slow function of a text. Since 0.0.52.

- `textMemo(make, { max })` gives `make` with a memory by text. Give a pure function, so the memo gives the same value as `make`.
- The memo keeps `max` texts, 20,000 by default. When it is full, the text with the oldest use goes out first.
- The limit counts texts, not bytes. Give a smaller limit for long texts.
- `graphemeCut(length, { max })` gives a memo of `truncate` for one length in graphemes. A short text does not go into the memo.

```ts
import { graphemeCut, textMemo } from "@mark1russell7/text/memo";
import { searchWords } from "@mark1russell7/text/search";

const wordsOf = textMemo((text) => searchWords(text), { max: 1000 });
wordsOf("The walls overlap"); // ["the", "walls", "overlap"]
wordsOf("The walls overlap") === wordsOf("The walls overlap"); // true: the memo gives the same list

const cut = graphemeCut(12);
cut("a title with many words"); // "a title wit…"
```

## Lines of a stream of bytes

`textLines(chunks, options)` gives the lines of a stream of UTF-8 bytes, one line at a time. Use it for a large file, for example a CSV file in an archive. The memory is the memory of the longest line, not of the whole text.

- A line ends at `\n` or at `\r\n`, and the line has no line end.
- The function removes a byte order mark at the start. A final line end gives no empty last line.
- A line longer than `maxLineLength` (1,048,576 code units by default) stops the read with a `RangeError`. The message has the number of the line.
- With `fatal: true`, bytes that are not UTF-8 stop the read with a `TypeError`. Otherwise U+FFFD replaces them.

The entry `@mark1russell7/text/lines` has `textLines`. The root entry does not have it, to keep its size.

```ts
import { textLines } from "@mark1russell7/text/lines";

const chunks = ["one\ntw", "o\n"].map((part) => new TextEncoder().encode(part));
const lines: string[] = [];
for await (const line of textLines(chunks)) lines.push(line);
lines; // ["one", "two"]
```

### The line and the column of an index

`placeAt(text, index)` gives the line and the column of an index in a text. Use it for a message about a match. The first line and the first column are 1, and a column counts UTF-16 code units. An index outside the text throws a `RangeError`. Since 0.0.50.

```ts
import { placeAt } from "@mark1russell7/text/lines";

placeAt("one\ntwo three", 8); // { line: 2, column: 5 }
```

## The output of a command-line tool

`createPrinter({ out, err?, secrets?, shapes? })` gives a printer of the output of a command-line tool, for a person. `out` and `err` are streams with `write(text)`, for example `process.stdout` and `process.stderr`. The default of `err` is `out`. The entry imports no `node:` module, so a test can give a buffer in place of a stream.

- `line(text?)` writes a line to `out`.
- `table(rows, { head?, align?, gap? })` writes a table to `out`. It measures each cell in graphemes, and a line has no spaces at its end. The align `end` puts a column at the right, for numbers.
- `status(state, text)` writes `OK`, `INFO`, `WARN` or `FAIL` and the text. The state `fail` goes to `err`, and the other states go to `out`.
- `warn(text)` writes `warning: ` and the text to `err`.
- `error(thrown, context?)` writes the text of a thrown value, of its causes and of the errors of an `AggregateError` (`errorChain`) to `err`. A context comes before the text. It does not throw.
- `json(value)` writes the value as JSON with two spaces, to `out`. A long list goes in groups of 1000 items. It removes the secrets from each text and each key before it makes the JSON (`redactValue`). Thus the output is always JSON.

Before each write, the printer puts `[secret]` in place of each known secret of `secrets` (`redactSecrets`) and each shape of a token (`redactSecretShapes`). The option `shapes` gives other shapes. With `LOG_SHAPES` of `./redact`, a password in a URL and a value with the name of a secret go too.

A text from outside cannot change the terminal or make a line of its own:

- A control character goes as its escape, for example `\x1b`. A tab and a line end stay. With `colors: true`, the color and style sequences of a caller stay too.
- Each line after the first of a message starts with two spaces. A cell of a table has one line.

A reader can close the pipe before the tool ends, as `tool | head -1` does. The next write then gives the error `EPIPE`, and Node.js ends the tool with a stack trace. Call `endOnClosedPipe(process.stdout, () => process.exit(0))` one time at the start of the tool, and the tool ends with no trace.

```ts
import { createPrinter } from "@mark1russell7/text/print";

const print = createPrinter({ out: process.stdout, err: process.stderr });
print.table([["alerts", 82], ["fleet", 121]], { head: ["repository", "calls"], align: ["start", "end"] });
print.status("fail", "test: 2 errors");
```

The printer is for output that a person reads. A diagnostic of a library or a service (a warning, a debug line, a caught error) is not output. Send it to a log record with its trace context, through the logger of OpenTelemetry.

## English word forms

`countOf(count, noun, plural?)` gives a count with a noun. Only a count that shows as 1 takes the singular noun. The default plural noun is the singular noun with "s" at the end.

```ts
import { countOf } from "@mark1russell7/text";

countOf(1, "site"); // "1 site"
countOf(1024, "site"); // "1,024 sites"
countOf(3, "match", "matches"); // "3 matches"
```

`listOf(parts, options?)` joins the parts into an English list. A comma goes between the parts, and the conjunction goes before the last part. The option `conjunction` sets the word, and its default is "and". With the option `serialComma`, a comma also goes before the conjunction in a list of three parts or more.

The entry `@mark1russell7/text/english` has `listOf`, `countOf`, `agoOf` and `durationOf`. The root entry has only `countOf`, to keep its size.

```ts
import { listOf } from "@mark1russell7/text/english";

listOf([]); // ""
listOf(["a", "b"]); // "a and b"
listOf(["a", "b", "c"]); // "a, b and c"
listOf(["a", "b", "c"], { conjunction: "or", serialComma: true }); // "a, b, or c"
```

`pluralOf(noun)` gives the plural form of a noun, for the third argument of `countOf`. The rule of the ending gives the form of most nouns, and a short list gives the common irregular nouns. Only the last word of the noun changes, and a word as `policeman` gives `policemen`. The case of the letters stays, and an acronym gets a small "s".

The entry `@mark1russell7/text/plural` has `pluralOf`. The other entries do not have it, to keep their size.

```ts
import { countOf } from "@mark1russell7/text";
import { pluralOf } from "@mark1russell7/text/plural";

pluralOf("match"); // "matches"
pluralOf("data entry"); // "data entries"
pluralOf("Person"); // "People"
pluralOf("URL"); // "URLs"
countOf(3, "query", pluralOf("query")); // "3 queries"
```

`agoOf(then, now)` gives the age of a time in words. It counts whole minutes. Up to 47 hours, it gives hours, and after that it gives days. A time after `now` is "just now", and a time that is not a finite number gives an empty text.

```ts
import { agoOf } from "@mark1russell7/text/english";

const now = Date.now();
agoOf(now - 30_000, now); // "just now"
agoOf(now - 5 * 60_000, now); // "5 min ago"
agoOf(now - 3 * 3_600_000, now); // "3 h ago"
agoOf(now - 50 * 3_600_000, now); // "2 days ago"
```

`durationOf(ms)` gives a duration in words. It counts whole seconds. It gives the largest unit and the next unit, and it drops a next unit of 0. Up to 47 hours, it gives hours, as `agoOf` does. A negative duration is "0 s", and a duration that is not a finite number gives an empty text.

```ts
import { durationOf } from "@mark1russell7/text/english";

durationOf(45_000); // "45 s"
durationOf(192_000); // "3 min 12 s"
durationOf(7_500_000); // "2 h 5 min"
durationOf(50 * 3_600_000); // "2 days 2 h"
```

## A word search

`wordSearch(query)` gives a test of a text. A text agrees when it has each word of the search, in any order and in any case. A word can be a part of a longer word.

`searchKey(text)` gives the form that the test compares. It applies NFKC and removes the characters with no width. Then it changes each curly quote to a straight quote, each dash to a hyphen-minus and the fraction slash to `/`. Then it applies the lower case, the upper case and the lower case again. Then it changes the final sigma "ς" to "σ". It uses no rules of a locale.

```ts
import { searchKey, wordSearch } from "@mark1russell7/text";

wordSearch("news WORLD")("World News Today"); // true
wordSearch("strasse")("Hauptstraße 1"); // true
wordSearch("istanbul")("İSTANBUL"); // false: "İ" keeps its dot as U+0307
wordSearch("don't 1/2")("Don’t add ½ cup"); // true
searchKey("ﬁle"); // "file"
```

### A ranked search

The entry `@mark1russell7/text/search` also ranks the documents of a corpus for a query with TF-IDF and the cosine similarity. Each function is pure and has no I/O.

- `searchWords(text, options)` gives the search keys of the words of a text (Unicode Standard Annex 29). The options remove stop words, refuse words and change words.
- `ENGLISH_STOP_WORDS` is a stop list for a search of English questions. `sStem` cuts the plural ending of an English word with the S stemmer of Harman (1991). They are in the entry `./english-search`. Give them as `{ stop: ENGLISH_STOP_WORDS, stem: sStem }` for the text and for the query. Since 0.0.26.
- `inverseDocumentFrequency(documents, form)` gives the IDF of each term. The form `plain` is ln(N / df), so a term in each document has the weight 0. The form `smooth` is ln((N + 1) / (df + 1)) + 1.
- `termVector(words, idf)` gives the weights (1 + ln(tf)) × idf with a length of 1. `cosineSimilarity(a, b)` compares two vectors.
- `rankDocuments(corpus, query, form)` gives the score of each document, best first. A tie keeps the order of the corpus.
- `rankerOf(corpus, form)` computes the IDF and the vectors of a corpus one time. It gives a function of a query with the same scores as `rankDocuments`.

```ts
import { rankDocuments, searchWords } from "@mark1russell7/text/search";

const corpus = ["The release gate", "The topic graph of the site", "A graph page"].map((text) => searchWords(text));
rankDocuments(corpus, searchWords("topic graph")).map(({ index }) => index); // [1, 2, 0]
```

### A ranked search with BM25

The entry `@mark1russell7/text/bm25` ranks the documents of a corpus for a query with Okapi BM25. Since 0.0.23.

- `bm25Index(corpus, { k1, b })` makes the index. The index is plain data, so a JSON copy of it gives the same ranks.
- `bm25Rank(index, query)` gives the score of each document, best first. A tie keeps the order of the corpus.
- With `{ hits: true }`, the result has only the documents with a score above 0. The option `limit` gives the most documents.
- A document and a query are lists of words, for example from `searchWords` of the entry `./search`.

```ts
import { bm25Index, bm25Rank } from "@mark1russell7/text/bm25";
import { searchWords } from "@mark1russell7/text/search";

const index = bm25Index(["Boil the water.", "Store the water."].map((text) => searchWords(text)));
bm25Rank(index, searchWords("boil water"))[0]?.index; // 0
```

`bm25RankTerms(index, terms, { prefix })` ranks the documents for terms with synonyms and starts of words.

- A term is a list of words, each with a weight. The default weight is 1. A synonym usually has less.
- A term adds the best score of its words. Thus two synonyms in one document do not count two times.
- With `prefix`, a word also agrees with each longer word that starts with it. A longer word adds `prefix.weight` of its count, 0.5 by default.
- A word needs `prefix.min` code units for this, 3 by default.

```ts
import { bm25Index, bm25RankTerms } from "@mark1russell7/text/bm25";

const tools = bm25Index([["delete", "file"], ["bootstrap", "median"]]);
bm25RankTerms(tools, [[{ word: "remove" }, { word: "delete", weight: 0.5 }]])[0]?.index; // 0
bm25RankTerms(tools, [[{ word: "boot" }]], { prefix: {} })[0]?.index; // 1
```

### The pairs of texts with the same words

The entry `@mark1russell7/text/word-pairs` tells how much two texts of a set have the same words. Use it to find two records that say the same thing. It uses BM25, so a rare word counts more than a common word. Since 0.0.50.

- `wordPairs(texts)` takes a map from an id to the words of its text, and gives three functions.
- `score(a, b)` gives `both` and `either`, from 0 to 1. Two texts with the same words give 1 for the two numbers.
- `either` is high when one text has the words of the other. It goes down with the length of the longer text, because BM25 divides by the length.
- `score` also gives `words`, the count of the words of the shorter text, and `sameNumbers`. Two notes on different versions do not have the same numbers.
- `near(id, count)` gives the ids of the texts with the most words of one text, best first.
- `shared(a, b, count)` gives the words that two texts share, the rarest word first.

The set keeps the scores of each text that you read. For a large set, read `near` for the few texts that you need.

```ts
import { searchWords } from "@mark1russell7/text/search";
import { wordPairs } from "@mark1russell7/text/word-pairs";

const notes = { a: "Replace the pump of the well", b: "The well pump: replace it", c: "Paint the roof" };
const pairs = wordPairs(new Map(Object.entries(notes).map(([id, text]) => [id, searchWords(text)])));
pairs.near("a", 1); // ["b"]
pairs.score("a", "b").both > pairs.score("a", "c").both; // true
```

### A word index that changes one document at a time

The entry `@mark1russell7/text/word-index` has a ranked search by words over many documents. Since 0.0.39.

- `new WordIndex()` makes an empty index. `set(id, group, counts)` puts a document in place of the document with the same id, and `delete(id)` removes it.
- `wordCounts(texts)` gives the count of each word of some texts. Each text has a weight, so a title can count more than a body.
- `search(terms, { groups, ids, near })` gives each document that has each word of the search, the best BM25 score first.
- A word of the search with two or more characters also agrees with each word that starts with it. With `near`, a word with a typo agrees too.
- The counts for the rank come only from the documents that the search reads. Thus a hidden group does not change the rank.
- Give `near` to `markRanges`, `termsIn` and `snippetOf` too, so that a word with a typo also has its mark.
- `markRanges(text, terms)` gives the ranges of the agreeing words of a text. `snippetOf(field, terms, { max, lead })` cuts a field around its first mark.

```ts
import { searchTerms, snippetOf, wordCounts, WordIndex } from "@mark1russell7/text/word-index";

const index = new WordIndex();
index.set("a", "notes", wordCounts([{ text: "Deploy the relay", weight: 4 }, { text: "Steps of the deploy.", weight: 1 }]));
index.set("b", "notes", wordCounts([{ text: "Store the water", weight: 4 }]));
const terms = searchTerms("depl", 200);
index.search(terms).hits[0]?.id; // "a"
snippetOf("Steps of the deploy.", terms).marks; // [[13, 19]]
```

### A search that forgives a typo

The entry `@mark1russell7/text/typo` has a word search that forgives a typo. Since 0.0.34.

- `editDistance(a, b, limit)` gives the optimal string alignment distance. Its edits are insertions, removals, changes and swaps of two adjacent code points.
- With `limit`, `editDistance` stops early and gives `limit + 1`. Its time grows with the length of the texts times `limit`.
- `typoEdits(word, { one, two })` gives the edits of a word of a search: 0 below 4 code points, 1 from 4 and 2 from 8.
- `typoSearch(query, options)` agrees as `wordSearch` does. Else a word of the search agrees with a word of the text within its edits.
- A caller that tests one text many times can give the words of the text, from `searchWords`.

```ts
import { typoSearch } from "@mark1russell7/text/typo";

typoSearch("sketchbok")("The Sketchbook page"); // true: one edit
typoSearch("bke")("A bike ride"); // false: a word of 3 code points gets no edit
```

### A ranked search by meaning

The entry `@mark1russell7/text/vector` ranks the documents of a corpus by the cosine of their embedding vectors. A model outside the package gives the vectors.

- `vectorIndex(vectors)` makes the index. It keeps each unit vector as 8-bit codes with one scale. For 384 numbers of a similar size, the cosine changes by less than 0.01. The doc comment has the bound.
- `vectorRank(index, query)` gives the cosine of each document, best first. A tie keeps the order of the corpus.
- `fuseRanks(ranks, { k, depth })` joins two or more ranks by reciprocal rank fusion, for example a BM25 rank and a vector rank.
- Each document of a rank gets points. Thus give only the hits of a rank by words, with `{ hits: true }`.
- `vectorIndexBytes(index)` and `vectorIndexOf(bytes)` write and read a binary form of the index, for a file of a build.

```ts
import { bm25Index, bm25Rank } from "@mark1russell7/text/bm25";
import { fuseRanks, vectorIndex, vectorRank } from "@mark1russell7/text/vector";

const meaning = vectorRank(vectorIndex([[1, 0.2], [0, 1]]), [1, 0]);
const words = bm25Rank(bm25Index([["boil", "water"], ["store", "fuel"]]), ["boil"], { hits: true });
fuseRanks([words, meaning])[0]?.index; // 0
```

### A passage in a text

The entry `@mark1russell7/text/passage` finds a passage in a text, for example a quote in the text of its source. Since 0.0.18.

- `passageKey(text)` gives the key of a text. It applies `searchKey` to each grapheme, so the quote marks and the dashes have one form.
- The key changes each run of white space to one space. It has no white space at its ends.
- `findPassage(text, passage)` gives the first span `{ start, end }` of the passage in the text, or `undefined`.
- `passageFinder(text)` gives this search for many passages of one text. It makes the key of the text one time. Since 0.1.0.
- The time of each function grows in proportion to the length of the text.
- The span is in the text, not in the key. Thus `text.slice(start, end)` gives the words of the source.
- Accents and punctuation stay. A hyphen at the end of a line stays, because it can be a real hyphen.

```ts
import { findPassage } from "@mark1russell7/text/passage";

const text = "Water boils at lower\ntemperatures as altitude increases.";
findPassage(text, "water boils at lower temperatures"); // { start: 0, end: 33 }
```

`splitPassages(text, { maxWords, overlapWords })` divides a long text into passages for a search. Since 0.0.36.

- A word is a run of characters that are not white space. A blank line separates two paragraphs.
- Chinese, Japanese, Thai, Lao, Khmer and Burmese put no space between two words. There, `Intl.Segmenter` gives the words.
- The function puts whole paragraphs into one passage up to `maxWords` words. The default is 120.
- It cuts a longer paragraph into windows of `maxWords` words. Each window after the first repeats `overlapWords` words.
- Each passage has its `index`, its span `start` and `end`, its `text` and its count of `words`.

```ts
import { splitPassages } from "@mark1russell7/text/passage";
import { bm25Index, bm25Rank } from "@mark1russell7/text/bm25";
import { searchWords } from "@mark1russell7/text/search";

const guide = "Boil the water for one minute.\n\nStore water in a cool place.";
const passages = splitPassages(guide, { maxWords: 6 });
const index = bm25Index(passages.map((p) => searchWords(p.text)));
passages[bm25Rank(index, searchWords("store water"))[0]?.index ?? 0]?.text; // "Store water in a cool place."
```

## The order of texts

The entry `@mark1russell7/text/order` has two orders of texts. Each order is the same in each locale and in each copy of a program. The name of each function tells its unit.

- `compareCodeUnits(a, b)` compares the UTF-16 code units. The operator `<`, the default sort and canonical JSON (RFC 8785) use this order.
- `compareCodePoints(a, b)` compares the Unicode code points. A surrogate pair is one code point above U+FFFF.

The two orders are different only in one case. At the first code point that is different, one text has a code point above U+FFFF. The other text has a lone surrogate or a code unit from U+E000 to U+FFFF at that place.

```ts
import { compareCodePoints, compareCodeUnits } from "@mark1russell7/text/order";

["b", "a"].sort(compareCodeUnits); // ["a", "b"]
compareCodeUnits("😀", "～"); // -1: the high surrogate U+D83D is below U+FF5E
compareCodePoints("😀", "～"); // 1: U+1F600 is above U+FF5E
```

## The bytes and the characters of a text

The entry `@mark1russell7/text/unicode` has the size of a text in UTF-8 and two patterns of a text.

- `utf8Size(text)` gives the count of the bytes in UTF-8, with no encode. A lone surrogate counts as 3 bytes, as `TextEncoder` does.
- `CLOUDEVENTS_STRING_PATTERN` is the pattern of a String of CloudEvents 1.0. It refuses a control character, a noncharacter and a lone surrogate.
- `EXACT_TEXT_PATTERN` adds two rules to it. The text is not empty, and it has no white space at its ends.

The two patterns have the form of the keyword `pattern` of JSON Schema. In code, make the regular expression with the flag `u`.

```ts
import { EXACT_TEXT_PATTERN, utf8Size } from "@mark1russell7/text/unicode";

utf8Size("a€😀"); // 8: 1, 3 and 4 bytes
new RegExp(EXACT_TEXT_PATTERN, "u").test("order 7"); // true
new RegExp(EXACT_TEXT_PATTERN, "u").test("order 7\n"); // false
```

## The text of a thrown value

`errorMessage(error)` gives the text of a thrown value, for a log line or a message on a screen. It does not throw.

```ts
import { errorMessage } from "@mark1russell7/text";

errorMessage(new Error("boom")); // "boom"
errorMessage("timeout"); // "timeout"
errorMessage(Object.create(null)); // "[object Object]"
```

| Value | Text |
| --- | --- |
| An object with a `message` text, also an `Error` from a `vm` context or an `iframe` | The message |
| An object with an empty `message` | Its `name`, for example `AggregateError` |
| An `Error` of any realm with a `message` that is not a text | `String(message)` |
| Each other value | `String(value)` |
| A value that makes `String` throw | The tag of `Object.prototype.toString`, for example `[object Object]` |
| A revoked `Proxy` | `[object]` |

The entry `./chain` has `errorChain(error)`. It gives the text of a thrown value and of each `cause` after it, for a log line. It does not throw. The function `fetch` of Node.js throws `fetch failed`, and only its `cause` tells the fault.

```ts
import { errorChain } from "@mark1russell7/text/chain";

const cause = Object.assign(new Error("getaddrinfo ENOTFOUND files.example.test"), { code: "ENOTFOUND" });
errorChain(new TypeError("fetch failed", { cause })); // "fetch failed: getaddrinfo ENOTFOUND files.example.test"
```

- Each link gives its message, its text `code` when the message does not hold it, and at most 3 errors of an `AggregateError`.
- Each of these errors has its own code and causes. The text tells how many more there are, for example `and 2 more`.
- A link with an empty message gives its code and its errors. A chain with no text at all gives the name of the error.
- A colon and a space join the links. A link with the same text as the link before it does not repeat.
- The function reads at most `ERROR_CHAIN_DEPTH` (5) causes, and it stops at a cause that it read before. The text then ends with `and more causes`.

The entry `./chain` also has `errorCode(error, names?)`. It gives the first code in the same chain, or `undefined` for a chain with no code. It does not throw.

```ts
import { errorCode } from "@mark1russell7/text/chain";

const refused = Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:80"), { code: "ECONNREFUSED" });
errorCode(new TypeError("fetch failed", { cause: refused })); // "ECONNREFUSED"
errorCode(new DOMException("too late", "TimeoutError"), { TimeoutError: "TIMEOUT" }); // "TIMEOUT"
errorCode(new Error("boom")); // undefined
```

- A code is a `code` field with a text that is not empty. The function goes past each other `code`, for example the number of a `DOMException`.
- The table `names` gives a code to an error that has only a name. In one link, it goes before the field `code`.
- The function does not read the errors of an `AggregateError`, because they are not causes.

## The removal of secrets

`redactSecrets(text, secrets, options?)` puts a mark in place of each secret in a text. Use it on an error message or a log line before it goes out. The function is in the entry `@mark1russell7/text/redact`, so the root entry stays small.

A secret goes into a text in more than one form. The function removes each of these forms:

| Form | Example of the secret `k/y!` | Where it goes |
| --- | --- | --- |
| The raw form | `k/y!` | A header, a body, a message |
| The form of `encodeURIComponent` | `k%2Fy!` | The path or the query of a URL |
| The form of `URLSearchParams` | `k%2Fy%21` | A query, or the body of an HTML form |
| The forms of the `href` of a `URL` | `k%2Fy!` in the user part, `k/y!` in the path | A URL that a program writes |
| The form of a JSON string, also of JSON inside JSON | `k/y!`, and `a\"b` for the secret `a"b` | A log record or a body |
| The Base64 form of `user:password`, also Base64url and with no padding | `dXNlcjprL3kh` | The value of an `Authorization: Basic` header |
| The Base64 form of a longer text with the secret | `dG9rZW46…` | The header of `x-access-token:<token>` |

The case of a percent escape is free: `%2f` is the same as `%2F`. An escape of an escape, for example `%252F`, agrees too. The last row needs a secret of 8 bytes or more, because a shorter one agrees with other texts.

A `Secret` is a string, or a pair `{ user, password }` for HTTP Basic. For a pair, the function removes the password and the Base64 form of the pair. The user stays, because a user name is not a secret. `RedactOptions` has `mark`, the text in place of each secret. The default mark is `[secret]`.

```ts
import { redactSecrets, type RedactOptions, type Secret } from "@mark1russell7/text/redact";

const secrets: Secret[] = ["k/y!", { user: "user", password: "k/y!" }];
redactSecrets("GET /v1/items?apiKey=k%2Fy!", secrets); // "GET /v1/items?apiKey=[secret]"
redactSecrets("Authorization: Basic dXNlcjprL3kh", secrets); // "Authorization: Basic [secret]"
const options: RedactOptions = { mark: "***" };
redactSecrets("token=k/y!", secrets, options); // "token=***"
```

At each position, the function removes the longest form that agrees. Forms that overlap give one mark, so a secret in a secret gives one mark. It ignores an empty secret. A second call with the same secrets is fast, because the module keeps the patterns of the last call until the next garbage collection.

### The shapes of tokens

`redactSecrets` needs the secret. A text can also hold a token that you do not know, for example the output of a command in the answer to a form. `findSecretShapes(text, shapes?)` finds the tokens of known services by their shape. Use it to refuse a text before you write it or send it. Each match gives the name of its shape and its span. It does not give the token.

| Shape | What it is |
| --- | --- |
| `github-fine-grained` | `github_pat_` and 82 or more characters |
| `github-classic`, `github-oauth`, `github-app-user`, `github-app-refresh` | `ghp_`, `gho_`, `ghu_` or `ghr_`, and 36 or more letters and digits |
| `github-app-installation` | `ghs_` and 36 or more letters, digits, `_`, `-` and dots. The new form is `ghs_APPID_JWT`, with approximately 520 characters |
| `npm` | `npm_` and 36 or more letters and digits |
| `anthropic` | `sk-ant-` and 32 or more characters |
| `openai` | `sk-proj-`, `sk-svcacct-`, `sk-admin-` or `sk-`, and 32 or more characters. Other services have this form too |
| `stripe` | `sk_live_`, `sk_test_`, `rk_live_`, `rk_test_`, also with `org_`, and 16 or more letters and digits. Also `whsec_` and 24 or more characters |
| `google` | `AIza` and 35 or more characters |
| `gitlab` | `glpat-`, `gldt-`, `glrt-`, `glcbt-`, `glptt-`, `glft-`, `glimt-`, `glagent-` or `gloas-`, and 20 or more characters |
| `tailscale` | `tskey-`, one of `auth`, `api`, `client`, `scim` and `webhook`, and 16 or more characters |
| `huggingface` | `hf_` or `api_org_`, and 30 or more letters and digits |
| `jwt` | A JSON Web Token: `eyJ`, and three to five parts with a dot between them |
| `aws-access-key` | `AKIA` or `ASIA`, and 16 capital letters and digits |
| `slack` | `xapp-`, `xwfp-`, `xoxb-`, `xoxp-` and the other `xox` prefixes, also after `xoxe.`, and 10 or more characters |
| `bearer` | `Bearer` and a value of 20 or more characters, as in an `Authorization` header or in a URL (`Bearer%20`) |
| `private-key` | A `PRIVATE KEY` block, to its end line or to the end of the text |

The file `test/secret-shape-sources.json` has the source of each shape, with the date of the read. Most sources give only the prefix, so the least length is a rule of this package.

A token can start directly after an escape. Examples are `\n` or `\u001b` of a JSON string, `%3D` of a URL, and a color code of a terminal. A token directly after a different letter or digit is not a match.

`SECRET_SHAPES` is the catalog. Each `SecretShape` has `id`, `label` and `pattern`, and it can have `anchors`. To find more shapes, give your own list. `redactSecretShapes(text, options?)` puts a mark in place of each match. Matches that overlap give one mark. `RedactShapeOptions` has `mark` and `shapes`.

`findSecretShapesInValue(value, shapes?, options?)` examines each string of a value, for example the body of a JSON document. It also reads a `Map`, a `Set` and the message, the stack and the causes of an `Error`. With the shapes of a context, it reads the name of each field too. Each match also gives `path`, the keys and indexes to its string, and `inKey`. Do not examine the JSON text, because a match in that text can go over the end of a string. To redact a value, use `redactValue`.

The option `skipKeys` names the keys that the scan skips at each level, with each value under them. Use it for a field with bytes in Base64, for example a signature. Such a text can have the shape of a token. Since 0.0.50.

`anchors` are the fixed texts of a shape, for example `ghp_`, or `AKIA` and `ASIA`. Each match of the pattern holds one or more of them, so a text with none of them has no match. Use them in a filter, for example in a database query, before the patterns run. If the pattern has the flag `i`, as for `bearer`, compare with no case. Each shape of `SECRET_SHAPES` has anchors, and `findSecretShapes` reads them in one pass over the text. Thus more shapes in the catalog do not cost one more pass each. The shapes of `CONTEXT_SHAPES` have none, so examine each text for them.

```ts
import { findSecretShapes, redactSecretShapes } from "@mark1russell7/text/redact";

const answer = "token: " + "ghp_" + "A1b2C3d4E5f6".repeat(3);
findSecretShapes(answer); // [{ shape: "github-classic", start: 7, end: 47 }]
redactSecretShapes(answer); // "token: [secret]"
findSecretShapes("the prefix ghp_ in a sentence"); // []
```

### The shapes of a secret by its context

A password or a key of a service that is not in the table has no shape. Its context can still tell that it is a secret. The context is the name of a parameter, a flag, a field or a header, or the user part of a URL. `CONTEXT_SHAPES` has these shapes. A match is the value only, so the name stays. Use these shapes with `SECRET_SHAPES` on a log line or a command line: `LOG_SHAPES` is the two lists together. Do not use them to refuse a text, because they can match a text with no secret, for example `token: none`.

To refuse a text, use `REFUSE_SHAPES` (the next section).

| Shape | What it finds |
| --- | --- |
| `secret-parameter` | The value after a name of a secret and `=` or `:`, for example `?access_token=v`, `GITHUB_TOKEN=v`, `"apiKey": "v"` and `X-Api-Key: v` |
| `secret-flag` | The value after a flag with a name of a secret and a space, for example `--password v`. A value that starts with `-`, `<`, `>` or `\|` is not a match |
| `url-password` | The password in `scheme://user:password@host` |
| `url-user` | A token as the user in `scheme://token@host`: 16 or more characters with a letter and a digit |
| `authorization` | The credential of an `Authorization` or `Proxy-Authorization` header, after its scheme. An unknown scheme goes with the credential |
| `cookie` | The full value of a `Cookie` or `Set-Cookie` header |
| `user-password` | The password of `user:password` after the curl flag `-u`, `--user` or `--proxy-user`. After the word `curl`, also `-uuser:v` and `-su user:v` |
| `sshpass-password` | The password after the option `-p` of `sshpass` |
| `client-password` | The password in `mysql -pv` and in `redis-cli -a v` |

A value can be in quotes, also in JSON inside JSON. With no end quote, it goes to the end of the line. A list, an object or a YAML block (`|` or `>`) goes as one value.

A name of a secret ends in one of these words. Case is not significant, and a number can follow the word, for example `TOKEN_2`.

| Word | Before the word |
| --- | --- |
| `token`, `secret`, `secrets`, `password`, `passwords`, `passwd`, `passphrase`, `passcode`, `credential`, `credentials`, `signature`, `sig`, `auth`, `jwt`, `cookie`, `bearer`, `token_value`, `secret_value`, `password_value` | Anything |
| `pass`, `pat`, `pin`, `session` | Nothing or a separator, for example `DB_PASS`. Also `dbpass`, `smtppass` and `userpass` |
| `pwd` | One character or more, because the variable `PWD` holds a folder |
| `key`, `keys` | A word that names a secret key, for example `api`, `access`, `auth`, `deploy`, `private`, `session`, `ssh`, `storage` or `webhook`. `key` alone is also a name |
| `tokens` | Nothing, or `access`, `api`, `app`, `auth`, `bearer`, `bot`, `refresh`, `secret` or `session`. Thus `max_tokens` is not a name. A number after `tokens` alone is a count, so it stays |

`isSecretName(name)` tells if a name agrees with this rule, for example the key of a field of a document. To add names, use `contextShapes({ names })` and `isSecretName(name, { names })`. In a name that you give, case is not significant, and `_`, `-` and `.` are the same.

A shape of your own can give the span of a part of its match: give the part a group with the name `secret`.

```ts
import { contextShapes, isSecretName, LOG_SHAPES, redactSecretShapes, SECRET_SHAPES } from "@mark1russell7/text/redact";

const shapes = LOG_SHAPES;
redactSecretShapes("PGPASSWORD=hunter2 psql --token abc123", { shapes }); // "PGPASSWORD=[secret] psql --token [secret]"
redactSecretShapes("git clone https://user:p%40ss@example.com/r.git", { shapes }); // "git clone https://user:[secret]@example.com/r.git"
isSecretName("client_secret"); // true
isSecretName("PWD"); // false
const more = [...SECRET_SHAPES, ...contextShapes({ names: ["widget_key"] })];
redactSecretShapes("ACME_WIDGET_KEY=v1", { shapes: more }); // "ACME_WIDGET_KEY=[secret]"
```

### The secrets of a value

`redactValue(value, options?)` gives a copy of a value with a mark in place of each secret in each text and in each key. Use it before `JSON.stringify`, for a log record or the JSON output of a tool. The options are `mark`, `shapes`, `secrets` and `skipKeys`. The default shapes are `SECRET_SHAPES`. A JSON value with no secret gives an equal value.

```ts
import { LOG_SHAPES, redactValue } from "@mark1russell7/text/redact";

redactValue({ log: "token: k/y!", rows: [1, 2] }, { secrets: ["k/y!"] }); // { log: "token: [secret]", rows: [1, 2] }
redactValue({ user: "a", password: 12345 }, { shapes: LOG_SHAPES }); // { user: "a", password: "[secret]" }
```

- With `LOG_SHAPES`, each text and each number under a key with the name of a secret goes. That is also true in a list or an object under the key.
- A number goes when it is the full text of a known secret. Each other number stays.
- Two keys that become the same text get a number, for example `[secret] 2`, so no field goes away.
- The copy has the form that `JSON.stringify` reads: a `Date` gives its text, and a `Map` gives an empty object. A cycle and a bigint stay, so `JSON.stringify` throws for them.

### The shapes of a check that refuses a text

A saved command or a record that people copy holds no secret. It can name the place of a secret: a variable, a placeholder, a file or a path. `REFUSE_SHAPES` has the shapes of a check that refuses such a text. Use them with `SECRET_SHAPES`.

| Shape | What it refuses |
| --- | --- |
| The shapes of `CONTEXT_SHAPES` | The value of the shape. A value that starts with `$`, `<`, `%`, `{`, `@`, `/`, `~` or `.` names a place, so it passes. The options `-f` and `-e` of `sshpass` pass too |
| `opaque-token` | A string of 32 or more letters, digits, `_` and `-` with an upper-case letter, a lower-case letter and a digit |

These shapes can refuse a text with no secret, for example `token: none`. A check that refuses a text accepts that cost.

```ts
import { findSecretShapes, REFUSE_SHAPES, SECRET_SHAPES } from "@mark1russell7/text/redact";

const shapes = [...SECRET_SHAPES, ...REFUSE_SHAPES];
findSecretShapes('mysql --password="$DB_PASSWORD"', shapes); // []
findSecretShapes("sshpass -p hunter2 ssh host", shapes); // [{ shape: "sshpass-password", start: 11, end: 18 }]
```

### Home folders

A path in a log line or a crawled document can hold the home folder of a person. `redactHomeFolders(text, options?)` puts a mark in place of the name in each home folder. The folder and the rest of the path stay.

| Form | Example | What agrees |
| --- | --- | --- |
| Windows | `C:\Users\<name>` | A drive letter in either case, `Users` in any case, and `\`, `\\` or `/` |
| macOS | `/Users/<name>` | `/Users/` with a capital `U` |
| Linux | `/home/<name>`, `/var/home/<name>` | `/home/`, also directly after `/var` |
| Windows in WSL, Git Bash and Cygwin | `/mnt/c/Users/<name>`, `/c/Users/<name>`, `/cygdrive/c/Users/<name>` | `/Users/` directly after a drive letter in either case, with `/mnt`, `/cygdrive` or no folder before it |

A name stops at a slash, a space, a quote or a character that a path does not have. After a drive letter and a colon, a name can have spaces when the path goes on after it: `C:\Users\<first> <last>\src`. Some characters directly before a macOS or Linux folder make it a part of a different path. They are a letter, a digit, `_`, `.`, `~` and `-`. Thus the function does not change `~/home/x`.

`ANONYMOUS_HOME_NAMES` has the names that name no person, for example `runner`, `ubuntu` and `user`. The function keeps them, in each case. Periods after such a name do not count, because they can end a sentence.

`RedactHomeOptions` has `mark` and `anonymous`. The default mark is `<user>`. `anonymous` adds names to the list. With the default mark, a second redaction changes nothing.

`findHomeFolders(text, options?)` gives each folder that the redaction changes, with its span and the span of its name. This package has the one copy of the forms and of the names. A rule that refuses a home folder in a file imports them. The function does not decode a URL-encoded path.

```ts
import { findHomeFolders, redactHomeFolders } from "@mark1russell7/text/redact";

const log = "PS " + "/home/" + "alex" + "/src> make";
redactHomeFolders(log); // "PS /home/<user>/src> make"
redactHomeFolders("/home/runner/work"); // "/home/runner/work"
redactHomeFolders(log, { mark: "~" }); // "PS /home/~/src> make"
findHomeFolders(log); // [{ start: 3, nameStart: 9, end: 13, name: "alex" }]
```

### The users of addresses

A command or a log line can name a person in an address `user@host`. `redactAddressUsers(text, options?)` puts a mark in place of the user of each address. Examples are an email address, the target of `ssh` and the user part of a URL. The host stays. Since 0.0.50.

- The function keeps `git` and the names of `ANONYMOUS_HOME_NAMES`. The options are the options of `redactHomeFolders`.
- The name and the password of a URL give one mark. The form `user%40host` of a URL and a host in brackets agree too.
- A user has letters, digits and the characters `._%+-!#'*^~`. Each other character ends the user, because it separates the words of a command.
- A package with its version has the same form, so `vitest@5` also changes. A scope, for example `@types/node`, stays.

```ts
import { redactAddressUsers } from "@mark1russell7/text/redact";

redactAddressUsers("ssh alex@example.com"); // "ssh <user>@example.com"
redactAddressUsers("git clone git@example.com:a/b"); // "git clone git@example.com:a/b"
```

## Lengths, truncation and padding

The entry `@mark1russell7/text/length` has three functions. Each function counts in the unit that you give. The default unit is `code-unit`.

| Unit | One unit | Length of the family emoji 👨‍👩‍👧‍👦 | Length of `e` and U+0301 (é) |
| --- | --- | --- | --- |
| `code-unit` | One UTF-16 code unit, as in `String.prototype.length` | 11 | 2 |
| `code-point` | One Unicode code point. A surrogate pair is one unit | 7 | 2 |
| `grapheme` | One extended grapheme cluster of `Intl.Segmenter` (UAX #29) | 1 | 1 |

- `textLength(text, unit?)` gives the length of a text in a unit.
- `truncate(text, max, options?)` cuts a text to `max` units or fewer, with a mark at the end. The default mark is "…".
- `pad(text, width, options?)` adds a fill at the start, at the end or at the two sides, to `width` units or fewer.

```ts
import { pad, textLength, truncate } from "@mark1russell7/text/length";

textLength("🇯🇵 ok", "grapheme"); // 4
truncate("Water main break on Elm Road", 12); // "Water main …"
truncate("Water main break on Elm Road", 12, { boundary: "word" }); // "Water main…": the last word is whole
truncate("😀😀😀", 2, { unit: "code-point" }); // "😀…"
truncate("ab🇯🇵cd", 5); // "ab…": the cut does not break the flag
truncate("ab🇯🇵cd", 5, { boundary: "code-point" }); // "ab🇯…"
truncate("hello", 2, { mark: "..." }); // "he": the mark is longer than max, so the result has no mark
pad("7", 3, { side: "start", fill: "0" }); // "007"
pad("ab", 7, { fill: "-=" }); // "ab-=-=-"
pad("ab", 5, { fill: "😀" }); // "ab😀": the emoji has two code units, so one half does not go in
```

`truncate` obeys these rules:

- A text with `max` units or fewer comes back as it is, with no mark.
- The cut keeps each grapheme whole by default. With `boundary: "code-point"`, the cut keeps only each surrogate pair whole. The unit `grapheme` always keeps each grapheme whole.
- With `boundary: "word"`, the cut keeps each word whole, and no space or punctuation comes before the mark. When no word fits, the cut keeps the graphemes that fit.
- The result has `max` units or fewer, with the mark. A grapheme that does not fit goes out, so the result can be shorter than `max`.
- When the mark has more units than `max`, the result has no mark. It is the start of the text, with `max` units or fewer. Thus `truncate("hello", 0)` gives "".
- A `max` that is not an integer of 0 or more gives a `RangeError`. A unit or a boundary that is not in its type also gives a `RangeError`.

`pad` obeys these rules:

- A text with `width` units or more comes back as it is. The function does not cut a text.
- The fill goes again and again from its start, as in `padStart` and `padEnd`. The last copy can be a part of the fill.
- That part keeps each grapheme whole by default. Thus the result can be shorter than `width`.
- The side `both` puts the half of the fill at the start and the other half at the end. For an odd count, the end gets one more unit.
- An empty fill, a bad side and a `width` that is not an integer of 0 or more give a `RangeError`.

## Marked parts

The entry `@mark1russell7/text/parts` divides a text into parts. A part with `hit` is in a range or is a copy of a search. A page puts a `mark` element on each part with `hit`.

- `partsAt(text, ranges)` gives the parts at ranges of UTF-16 code units, `[start, end)`. It sorts the ranges, joins the ranges that overlap and clamps each range to the text.
- `partsOf(text, find)` gives the parts at each copy of `find`, from the start, with no overlap. The comparison is exact.

```ts
import { partsAt, partsOf } from "@mark1russell7/text/parts";

partsOf("one cat, two cats", "cat");
// [{ text: "one ", hit: false }, { text: "cat", hit: true }, { text: ", two ", hit: false }, { text: "cat", hit: true }, { text: "s", hit: false }]
partsAt("A wide river", [[2, 6]]);
// [{ text: "A ", hit: false }, { text: "wide", hit: true }, { text: " river", hit: false }]
```

The parts obey these rules:

- The texts of the parts, in their order, make the text again. No part is empty.
- Two ranges that touch stay two parts. Two ranges that overlap become one part.
- An empty range, an empty `find` and an empty text give no part with `hit`.

## A scan of HTML

The entry `@mark1russell7/text/html` scans HTML for its text and its start tags, with no DOM. A check of a page uses it, for example for the text that a reader with no script gets, or for a `link` with `rel="icon"`.

- `scanHtml(html, options)` gives `text` and `elements`. Each element has its name in lower case, its attributes and the index of its `<`.
- The content of each element of `skip` gives no text and no element. The default `HTML_SKIP` is `script`, `style` and `template`.
- An element of the same name in a skipped element has its own end tag. Thus the scan skips a template in a template as a whole.
- `decodeAttribute` gives the value of each attribute from its text in the HTML. The default is the text with no change.
- A comment, a tag, a doctype and a processing instruction each give one space, so two words in two elements stay two words.
- The content of a title or a text area is text with no tags.
- The scan is linear in the length of the HTML.

```ts
import { scanHtml } from "@mark1russell7/text/html";

const { text, elements } = scanHtml('<h1>Title</h1><script>draw()</script><link rel="icon" href="/favicon.svg">');
text.replace(/\s+/g, " ").trim(); // "Title"
elements.some((element) => element.name === "link" && element.attributes["rel"] === "icon"); // true

// The text of the body for a reader with no script:
scanHtml("<html><head><title>T</title></head><body><noscript>On</noscript>Body</body></html>", { skip: ["head", "script", "style", "template", "noscript"] }).text; // "    Body  "
```

### The decode of character references

`decodeReferences(text, options)` of the entry `@mark1russell7/text/references` decodes the character references of HTML content, as the tokenizer of the HTML Living Standard does. Use it on the `text` of a scan.

- A named reference gets its value from the table of the standard, with its 2231 names. The longest name wins.
- A legacy name, for example `&amp` or `&nbsp`, is also correct with no semicolon. Thus `&notit;` gives `¬it;`.
- For the value of an attribute, give `{ in: "attribute" }`. A legacy name with no semicolon before `=`, a letter or a digit then stays as text.
- A decimal or hexadecimal reference gives its code point. The semicolon after the digits is optional.
- The value 0, a surrogate and a value above `0x10FFFF` give U+FFFD. The values `0x80` to `0x9F` give the characters of windows-1252.
- An ampersand with no reference after it stays as text. The function changes no other character.
- The function does not throw, and it is linear in the length of the text.

```ts
import { scanHtml } from "@mark1russell7/text/html";
import { decodeReferences } from "@mark1russell7/text/references";

decodeReferences("We&rsquo;re on it &ndash; &#8217;&#x2019; &copy2026 &notit;"); // "We’re on it – ’’ ©2026 ¬it;"
decodeReferences(scanHtml("<p>Fish &amp; chips</p>").text); // " Fish & chips "

// The attribute values that a browser gives:
const decodeAttribute = (value: string) => decodeReferences(value, { in: "attribute" });
scanHtml('<a href="?a=1&copy=2&amp;b=3">', { decodeAttribute }).elements[0]?.attributes["href"]; // "?a=1&copy=2&b=3"
```

The table comes from `entities.json` of the standard, under the license CC BY 4.0. The script `scripts/html-references.ts` makes the module `src/html-references.ts` from it. The table is in the entry `./references`. Thus a bundle that imports only `scanHtml` does not get the table.

### The plain text of HTML

`plainText(html)` of the entry `@mark1russell7/text/plain-text` gives the plain text of a part of HTML, for a summary or a pattern.

- It is `scanHtml`, then `decodeReferences`. Each run of white space becomes one space, and the ends have no space.
- `undefined`, and a text with no characters after these steps, give `undefined`.
- Each tag gives one space, as in `scanHtml`. Thus `<b>3</b>,` gives `3 ,`.
- A reference to `<` gives text, not a tag. The result is not safe HTML: escape it before a page shows it.

```ts
import { plainText } from "@mark1russell7/text/plain-text";

plainText("<p>Fish &amp; chips</p>\n<p>at 10:00</p>"); // "Fish & chips at 10:00"
plainText("<p> </p>"); // undefined
```

## The copies that this package replaces

The tests run 58 copies of these functions from other repositories of the owner. Each copy comes from a list of the duplication atlas, at a pinned commit. The file `test/copies.json` has each copy, and `test/differences.ts` has each difference from the function of this package, with its reason. A copy that is not in the list gives the same output on each of the 1000 test strings.

The tests also examine 18 copies of a cut with a mark, from a later list of the atlas. The file `test/cut-copies.json` has each copy and the call of `truncate` that replaces it. The file `test/cut-differences.ts` has each difference, with its reason. Most copies cut at a code unit, so they can break a surrogate pair or a grapheme. The atlas has no copy of a padding function. The repositories call `padStart` and `padEnd` directly.

A search over the public repositories gave 20 copies of a change of case. The file `test/case-copies.json` has each copy, with the function of the entry `./case` that replaces it. The file `test/case-differences.ts` has each difference, with its reason. Most copies change the first letter only, and they do not read a letter above U+FFFF.

The same search gave 20 copies of a count with a noun and 6 copies of a list with "and". The file `test/word-copies.json` has each copy, and `test/word-differences.ts` has each difference, with its reason. Most copies of a count give no digit groups. Five copies of a list give the output of `listOf` for each list.

## Limits

- `escapeHtml` does not escape quotes. For an attribute value, use `escapeAttribute`.
- `escapeRegExp` gives a pattern for use outside a character class. In a class, `-` also has a meaning.
- `escapeMarkdown` does not change spaces. Four spaces at the start of a line make a code block.
- `foldSpace` does not keep line ends. For a text of more lines, fold each line.
- `classNames` does not remove a second copy of a class name. A second copy changes no style.
- `classNames` does not remove a no-break space at the ends of a part. In HTML, a no-break space is a part of a class name.
- The functions of the entry `./case` are for a name, not for a sentence. They remove the punctuation, so `don't` gives the words `don` and `t`.
- `titleCase` gives a capital letter to each word, also to "of" and "the".
- `camelCase` and `pascalCase` do not keep an acronym: `userID` gives `userId`.
- `fillTemplate` has no escape for a literal `${`. The texts `${1}` and `${}` are not variables, so they stay.
- `fillTemplate` with a record knows only the formats `raw` and `percentencode`. For other formats, give a function.
- `escapeShell` gives one word for a POSIX shell, not for `cmd.exe` or PowerShell. It throws a `RangeError` for a text with NUL.
- `wordSearch` keeps accents, so "cafe" does not find "café".
- `countOf` knows no irregular plural. For each noun that does not add "s", give the plural noun, for example from `pluralOf`.
- `pluralOf` knows only the irregular nouns of its list. It does not find that a noun is plural already: `sites` gives `siteses`.
- `pluralOf` uses the most common form of software texts: `index` gives `indexes`, not `indices`.
- `createPrinter` adds no color to the output and does not wrap a long line.
- `listOf` does not change the parts. A part with a comma makes a list that a reader cannot split again.
- `errorMessage` gives only the message. It gives the name of an error only for an empty message. It does not give the `cause` or the stack. `errorChain` gives the causes.
- `redactSecrets` removes only the forms in its table. A secret in a different encoding, for example hexadecimal, stays. So does a part of a secret, for example in a text that a limit cut.
- `findSecretShapes` knows only the shapes in its table. A token directly after a letter or a digit is not a match, unless an escape ends there. A token of a service that is not in the table stays.
- `CONTEXT_SHAPES` needs the name of a secret before the value. A value with a name that is not in the rule stays. A value with no quotes ends at a space, a quote, `&` or `#`.
- `CONTEXT_SHAPES` can remove a text that is not a secret. Examples are the group in `docker run -u 1000:1000`, and an object of counts with the name `tokens` in a JSON text.
- `CONTEXT_SHAPES` does not find a secret in a list of arguments in JSON, for example `["--password", "v"]`. A quoted value of more than one line goes only to the end of its first line.
- `textLength`, `truncate` and `pad` count graphemes with the `Intl.Segmenter` of the runtime. An old runtime can count a new emoji as more than one grapheme.
- In `pad`, a grapheme of the fill can join the text or the next copy of the fill. A combining mark and a lone regional indicator do this. Then the result has fewer graphemes than the width.
- `partsAt` counts in code units, as `String.prototype.slice` does. A range can cut a surrogate pair or a grapheme.
- The three functions count units, not the width on a screen. A wide character, for example 日, is one unit, as a narrow character is.
- `scanHtml` does not make a tree. It does not close an element with no end tag, and it does not move an element as a browser does.
- `scanHtml` keeps the character references of the text, and of each attribute value when it has no `decodeAttribute`. Thus `&amp;` stays as five characters. `decodeReferences` decodes them.
- `decodeReferences` uses the rule of element content by default. In an attribute value, that rule changes `?a=1&copy=2`. Give `{ in: "attribute" }` for it.
- `decodeReferences` does not change the other characters. The tokenizer also changes a NUL character and a carriage return, but this function does not.
- In `scanHtml`, a comment or a skipped element with no end is text. A browser hides the rest of the page in that case. Thus the first item of `<li>a<li>b</li>` is text when `skip` has `li`.
- In `scanHtml`, a tag in a word also gives a space. Thus `a<b>c</b>` gives the text `a c `.
