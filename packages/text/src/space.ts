/**
 * The entry `@mark1russell7/text/space`: the fold of the white space of a text to single spaces. It is a separate
 * entry, so the root entry keeps its size.
 */

// Each run of white space: the spaces and line ends of `\s`, with the no-break space and the other Unicode spaces.
const RUN = /\s+/g;

// Each run of white space and control characters: `\s`, the C0 controls (NUL to U+001F), DEL and the C1 controls (U+0080 to U+009F).
const RUN_WITH_CONTROLS = /[\s\u0000-\u001f\u007f-\u009f]+/g;

/** The options of `foldSpace`. */
export interface FoldSpaceOptions {
  /**
   * When it is true, each control character is white space too: the C0 controls (NUL to U+001F), DEL and the C1 controls
   * (U+0080 to U+009F). Then a text that quotes a damaged file (NUL bytes) or a terminal (escape codes) stays on one line.
   * The default is false.
   */
  readonly controls?: boolean | undefined;
}

/**
 * This function folds the white space of a text, for a title, a tag, a key or a one-line preview.
 *
 * - Each run of white space becomes one space. A tab, a line end and a no-break space are white space.
 * - The function removes the white space at the two ends.
 * - A text of white space only becomes the empty text.
 *
 * - With the option `controls`, each control character is white space too. The result then has no control character and
 *   no line end.
 *
 * The function does not change the letters or their Unicode form. To compare texts, use `normalize` before it.
 *
 * @param text - The text.
 * @param options - The option `controls`.
 * @returns The text with single spaces between its words, and no space at the two ends.
 */
export function foldSpace(text: string, options: FoldSpaceOptions = {}): string {
  return text.replace(options.controls === true ? RUN_WITH_CONTROLS : RUN, " ").trim();
}
