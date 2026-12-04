/**
 * The entry `@mark1russell7/text/class-names`: the join of the class names of an element. It is a separate entry, so the
 * root entry keeps its size. The entry imports no module.
 */

// The white space of a class attribute in HTML: tab, line feed, form feed, carriage return and space. HTML splits a class
// list at these characters only. Thus a no-break space is a part of a class name.
function isClassSpace(code: number): boolean {
  return code === 32 || code === 9 || code === 10 || code === 12 || code === 13;
}

/**
 * This function joins the class names of an element with one space, in their order. Use it for the `class` attribute of
 * HTML or the `className` of React.
 *
 * - A part that is `false`, `null`, `undefined` or the empty text gives no class. Thus a part can be `isOpen && "open"`.
 * - The function removes the HTML white space at the two ends of each part: space, tab, line feed, form feed and carriage
 *   return. A part of white space only gives no class.
 * - The function keeps the white space inside a part. It also keeps a part that is the same as a part before it.
 * - The function ignores each value that is not a text, for a caller with no types.
 *
 * @param parts - The class names, and the values that give no class.
 * @returns The class names with one space between them, or the empty text when no part gives a class.
 */
export function classNames(...parts: readonly (string | false | null | undefined)[]): string {
  let result = "";
  for (const part of parts) {
    if (typeof part !== "string") continue;
    let start = 0;
    let end = part.length;
    while (start < end && isClassSpace(part.charCodeAt(start))) start += 1;
    while (end > start && isClassSpace(part.charCodeAt(end - 1))) end -= 1;
    if (start === end) continue;
    const name = part.slice(start, end);
    result = result === "" ? name : `${result} ${name}`;
  }
  return result;
}
