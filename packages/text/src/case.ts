/**
 * The entry `@mark1russell7/text/case`: the words of a name, and the name in camel, Pascal, kebab, snake, title and
 * sentence case. It is a separate entry, so the root entry keeps its size. The entry imports no module and uses no rules
 * of a locale.
 */

// A word ends before a capital letter that comes after a small letter or a digit ("fooBar", "sha256Hash"). It also ends
// between two capital letters when a small letter comes after them ("HTMLParser" is "HTML" and "Parser"). The marks after
// a letter are a part of the letter.
const WORD_END = /([\p{Ll}\p{N}]\p{M}*)(?=\p{Lu})|(\p{Lu}\p{M}*)(?=\p{Lu}\p{M}*\p{Ll})/gu;
const WORD = /[\p{L}\p{M}\p{N}]+/gu;

/**
 * This function gives the words of a name, for example `HTML`, `Parser` and `v2` for `HTMLParser_v2`. A word is a run of
 * letters, marks and digits. Each other character is a separator. A new word also starts at a capital letter after a small
 * letter or a digit. In a run of capital letters before a small letter, the last capital letter starts a new word. The case
 * of each word does not change.
 *
 * @param name - The name, in any case.
 * @returns The words in their order. A name with no letter and no digit gives no words.
 */
export function caseWords(name: string): string[] {
  return name.replace(WORD_END, "$& ").match(WORD) ?? [];
}

/**
 * This function gives a text with a capital first letter, for example `Outlets` for `outlets`. The rest of the text does
 * not change. The first letter is a code point, so a letter above U+FFFF also gets its capital form.
 *
 * @param text - The text.
 * @returns The text with a capital first letter.
 */
export function upperFirst(text: string): string {
  const [first = ""] = text;
  return first.toUpperCase() + text.slice(first.length);
}

/**
 * This function gives a text with a small first letter, for example `outlets` for `Outlets`. A text that starts with two
 * capital letters does not change, because it starts with an acronym, for example `HTML text`.
 *
 * @param text - The text.
 * @returns The text with a small first letter, or the same text.
 */
export function lowerFirst(text: string): string {
  const [first = "", second = ""] = text;
  return second === second.toLowerCase() ? first.toLowerCase() + text.slice(first.length) : text;
}

/**
 * This function gives a name in Pascal case, for example `HtmlParser` for `HTML parser`. Each word gets a capital first
 * letter, and its other letters become small.
 *
 * @param name - The name, in any case.
 * @returns The words of the name with nothing between them.
 */
export function pascalCase(name: string): string {
  return caseWords(name).map((word) => upperFirst(word.toLowerCase())).join("");
}

/**
 * This function gives a name in camel case, for example `htmlParser` for `HTML parser`. It is the Pascal case with a first
 * word in small letters.
 *
 * @param name - The name, in any case.
 * @returns The words of the name with nothing between them.
 */
export function camelCase(name: string): string {
  return caseWords(name).map((word, index) => (index === 0 ? word.toLowerCase() : upperFirst(word.toLowerCase()))).join("");
}

/**
 * This function gives a name in kebab case, for example `html-parser` for `HTMLParser`.
 *
 * @param name - The name, in any case.
 * @returns The words of the name in small letters, with a hyphen between them.
 */
export function kebabCase(name: string): string {
  return caseWords(name).join("-").toLowerCase();
}

/**
 * This function gives a name in snake case, for example `html_parser` for `HTMLParser`.
 *
 * @param name - The name, in any case.
 * @returns The words of the name in small letters, with a low line between them.
 */
export function snakeCase(name: string): string {
  return caseWords(name).join("_").toLowerCase();
}

/**
 * This function gives a name in title case, for example `Release Notes` for `release-notes`. Each word gets a capital
 * first letter, also a short word, for example "of". The other letters do not change, so an acronym stays: `userID` gives
 * `User ID`.
 *
 * @param name - The name, in any case.
 * @returns The words of the name with a space between them.
 */
export function titleCase(name: string): string {
  return caseWords(name).map(upperFirst).join(" ");
}

/**
 * This function gives a name in sentence case, for example `Getting started` for `getting-started`. The first word gets a
 * capital first letter, and each other word gets a small first letter. A word that starts with two capital letters does
 * not change, so an acronym stays: `userID` gives `User ID`.
 *
 * @param name - The name, in any case.
 * @returns The words of the name with a space between them.
 */
export function sentenceCase(name: string): string {
  return upperFirst(caseWords(name).map((word, index) => (index === 0 ? word : lowerFirst(word))).join(" "));
}
