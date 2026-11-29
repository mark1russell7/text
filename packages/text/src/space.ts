/**
 * The entry `@mark1russell7/text/space`: the fold of the white space of a text to single spaces. It is a separate
 * entry, so the root entry keeps its size.
 */

// Each run of white space: the spaces and line ends of `\s`, with the no-break space and the other Unicode spaces.
const RUN = /\s+/g;

/**
 * This function folds the white space of a text, for a title, a tag, a key or a one-line preview.
 *
 * - Each run of white space becomes one space. A tab, a line end and a no-break space are white space.
 * - The function removes the white space at the two ends.
 * - A text of white space only becomes the empty text.
 *
 * The function does not change the letters or their Unicode form. To compare texts, use `normalize` before it.
 *
 * @param text - The text.
 * @returns The text with single spaces between its words, and no space at the two ends.
 */
export function foldSpace(text: string): string {
  return text.replace(RUN, " ").trim();
}
