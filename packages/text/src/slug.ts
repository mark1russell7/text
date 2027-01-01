/**
 * The entry `@mark1russell7/text/slug`: the slug of a title. It imports no other entry. It is a separate entry, so the
 * entry `./case` keeps its size.
 */

/** The small Latin letters that have no accent to remove, and their ASCII letters. */
const LETTERS: Readonly<Record<string, string>> = { ß: "ss", ø: "o", ł: "l", æ: "ae", œ: "oe", þ: "th", đ: "d", ð: "d", ħ: "h", ı: "i" };

/** The options of `slugOf`. */
export interface SlugOptions {
  /** The longest slug, in characters. The default is 60. */
  readonly max?: number | undefined;
}

/**
 * This function gives the slug of a title, for an address, a file name or an id. A slug has small ASCII letters and
 * digits, with one hyphen between the words. `Crème brûlée, part 2` gives `creme-brulee-part-2`.
 *
 * - A letter loses its accents (NFKD). A Latin letter with no accent to remove gives its ASCII letters: `Straße` gives `strasse`. They
 *   are ß, ø, ł, æ, œ, þ, đ, ð, ħ and ı. Each other run of characters is one hyphen.
 * - A capital letter in a word does not start a new word: `GitHub` gives `github`. `kebabCase` gives `git-hub`.
 * - A long slug stops at `max` characters, also in a word. It has no hyphen at its start or its end.
 * - A title with no ASCII letter and no digit gives an empty text, for example a title in Chinese. Give it a different id.
 * - The slug of a slug is the same slug.
 *
 * @param title - The title.
 * @param options - The longest slug.
 * @returns The slug, or an empty text.
 * @throws RangeError when `max` is not a positive whole number.
 */
export function slugOf(title: string, options: SlugOptions = {}): string {
  const max = options.max ?? 60;
  if (!Number.isInteger(max) || max < 1) throw new RangeError(`The longest slug is ${String(max)}, not a positive whole number.`);
  const words = title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[ßøłæœþđðħı]/g, (letter) => LETTERS[letter]!).match(/[a-z0-9]+/g) ?? [];
  return words.join("-").slice(0, max).replace(/-$/, "");
}
