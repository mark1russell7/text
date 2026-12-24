/**
 * The entry `@mark1russell7/text/join`: the join of the parts of a text that are present. It is a separate entry, so the
 * root entry keeps its size. The entry imports no module.
 */

/** A part of `joinPresent`: a text, or a value that gives no part. */
export type JoinPart = string | false | null | undefined;

/**
 * This function joins the parts that are present, in their order, with the separator between them. Use it for a line of
 * facts where some facts are absent, for example "3 files · 2 h ago".
 *
 * - A part that is `false`, `null`, `undefined` or the empty text is absent. Thus a part can be `isOpen && "open"`.
 * - The separator goes only between two parts that are present. Thus the result has no separator for an absent part.
 * - The function does not change a part. A part of white space only is present, and it stays as it is.
 * - The function ignores each value that is not a text, for a caller with no types.
 *
 * @param parts - The parts, and the values that give no part.
 * @param separator - The text between two parts. It can be the empty text.
 * @returns The joined text, or the empty text when no part is present.
 */
export function joinPresent(parts: Iterable<JoinPart>, separator: string): string {
  const present: string[] = [];
  for (const part of parts) if (typeof part === "string" && part !== "") present.push(part);
  return present.join(separator);
}
