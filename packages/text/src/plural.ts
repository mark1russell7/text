/**
 * The entry `@mark1russell7/text/plural`: the plural form of an English noun. It is a separate entry, so the root entry
 * keeps its size. The entry imports no module and uses no rules of a locale.
 */

// The plural forms that no rule gives. The first group is irregular, the second group does not change, and the third
// group breaks the rule of its ending: "epochs" has the sound k, and "potatoes" adds "es". Each form starts with the
// letter of its noun.
const FORMS: ReadonlyMap<string, string> = new Map(
  (
    "person people,child children,man men,foot feet,tooth teeth,goose geese,mouse mice,ox oxen," +
    "criterion criteria,phenomenon phenomena,datum data,matrix matrices,vertex vertices,quiz quizzes," +
    "leaf leaves,half halves,shelf shelves,self selves,wolf wolves,calf calves,loaf loaves,thief thieves,knife knives,life lives,wife wives," +
    "series series,species species,news news,means means,chassis chassis,aircraft aircraft,sheep sheep,fish fish," +
    "epoch epochs,stomach stomachs,monarch monarchs,potato potatoes,tomato tomatoes,hero heroes,echo echoes,veto vetoes"
  )
    .split(",")
    .map((pair) => pair.split(" ") as [string, string]),
);

/** The words that end in "man" or "ech" with a plain "s". A man is not a part of "human". The "ch" of "tech" has the sound k. */
const PLAIN = /(?:hu|ger|ro|nor|otto|talis|sha|cai|cay|dober|brah)man$|(?:t|cz)ech$/;
/** The irregular nouns that are also the last part of a longer word, for example of "grandchild" and "policeman". */
const LAST_PART = /(?:child|man|person)$/;

/** This function gives the plural form of one word in small letters, from the list or from the rule of its ending. */
function pluralWord(word: string): string {
  const form = FORMS.get(word);
  if (form !== undefined) return form;
  if (PLAIN.test(word)) return `${word}s`;
  const part = LAST_PART.exec(word);
  if (part !== null) return word.slice(0, part.index) + FORMS.get(part[0])!;
  if (/(?:[^aeiou]|qu)y$/.test(word)) return `${word.slice(0, -1)}ies`;
  if (/[sx]is$/.test(word)) return `${word.slice(0, -2)}es`;
  return /(?:[sxz]|[cs]h)$/.test(word) ? `${word}es` : `${word}s`;
}

/** This function gives the letters A to Z at the end of a text. It reads from the end, so its time is linear for each input. */
function lastWord(noun: string): string {
  let start = noun.length;
  while (start > 0 && /[A-Za-z]/.test(noun.charAt(start - 1))) start -= 1;
  return noun.slice(start);
}

/**
 * This function gives the plural form of an English noun, for example `matches` for `match`, `queries` for `query` and
 * `people` for `person`. Give the result to `countOf` as the plural noun. In a noun of two words or more, only the last
 * word changes, for example `status checks`.
 *
 * - The rule of the ending gives the form of most nouns. A short list gives the form of the common irregular nouns.
 *   A noun that ends in `child`, `man` or `person` has the form of that word, for example `policemen`, but not `human` and `German`.
 * - The case of the letters stays, for example `People`. A word that ends in a capital letter is an acronym. It gets a
 *   small `s`, or `es` after S, X and Z, for example `URLs` and `OSes`.
 * - A noun that does not end in an ASCII letter gets an `s`. The empty text stays.
 *
 * @param noun - The singular noun. The function does not find that a noun is plural already.
 * @returns The plural noun.
 */
export function pluralOf(noun: string): string {
  if (noun === "") return "";
  const word = lastWord(noun);
  if (/[A-Z]$/.test(word)) return noun + (/[SXZ]$/.test(word) ? "es" : "s");
  const small = word.toLowerCase();
  const plural = pluralWord(small);
  // The start that the two forms share comes from the noun, so its capital letters stay
  let same = 0;
  while (same < small.length && small[same] === plural[same]) same += 1;
  return noun.slice(0, noun.length - word.length + same) + plural.slice(same);
}
