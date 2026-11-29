/**
 * This module has the English rules of a search of questions: a stop list and the S stemmer of Harman (1991).
 * They are the options `stop` and `stem` of `searchWords` of the entry `./search`. Use them for the text and for the query.
 * The module imports no other entry, so the other entries do not get its bytes. Each function has no I/O.
 */

/**
 * The English stop words of a search of questions, as search keys. The list has the articles, the pronouns and the forms
 * of "be", "do" and "have". It also has the question words and the short prepositions and conjunctions. A word that names a thing, as "can", is
 * not in the list. Give the list as `options.stop` of `searchWords` for the text and for the query.
 */
export const ENGLISH_STOP_WORDS: ReadonlySet<string> = new Set(
  (
    "a an and are as at be been but by could did do does for from had has have how i if in into is it its me my no not of " +
    "on or our should so such than that the their them then there these they this those to us was we were what when where " +
    "which who whom why will with would you your"
  ).split(" "),
);

/**
 * This function cuts the plural ending of an English word, with the three rules of the S stemmer of Harman (1991).
 * Only the first rule that agrees applies:
 *
 * 1. The end "ies", but not "eies" or "aies", becomes "y": "batteries" gives "battery".
 * 2. The end "es", but not "aes", "ees" or "oes", becomes "e": "candles" gives "candle".
 * 3. The end "s", but not "us" or "ss", goes: "masks" gives "mask", and "gas" gives "ga".
 *
 * The stem is a search key, not always a word. The text and the query get the same stem, so they agree.
 * Give the function as `options.stem` of `searchWords` for the text and for the query.
 *
 * @param word - A word as a search key, in lower case.
 * @returns The word with no plural ending.
 */
export function sStem(word: string): string {
  if (word.endsWith("ies") && !word.endsWith("eies") && !word.endsWith("aies")) return `${word.slice(0, -3)}y`;
  if (word.endsWith("es") && !word.endsWith("aes") && !word.endsWith("ees") && !word.endsWith("oes")) return word.slice(0, -1);
  if (word.endsWith("s") && !word.endsWith("us") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}
