---
"@mark1russell7/text": minor
---

Four functions gave a wrong answer, and each one is now correct.

- `scanHtml` of `./html` skips an element with an element of the same name in it as a whole. Before, it ended at the first end tag. An element with no end tag, for example the first item of `<li>a<li>b</li>`, is now text.
- `decodeReferences` of `./references` has the option `{ in: "attribute" }` with the rule of the HTML standard for an attribute value: `?a=1&copy=2` stays as it is. The new option `decodeAttribute` of `scanHtml` applies a decoder to each attribute value. The default does not change a value.
- `searchKey` changes each curly quote to a straight quote, each dash to a hyphen-minus and the fraction slash to `/`, and it removes the characters with no width. Thus `wordSearch("don't")` finds "don’t", and "1/2" finds "½". `passageKey` uses the same fold.
- `findHomeFolders` and `redactHomeFolders` of `./redact` find `/mnt/c/Users/<name>` of WSL, `/c/Users/<name>` of Git Bash, `/cygdrive/c/Users/<name>` of Cygwin and `/var/home/<name>`.

Make each stored key of `searchKey`, `matchKey`, `searchWords` or `passageKey` again, because a key of a text with these characters is different. The version is a minor version, because a changed key is a breaking change and the package is before 1.0.0.
