/**
 * The entry `@mark1russell7/text/lines`: the place of an index in a text, and the lines of a stream of UTF-8 bytes, one
 * line at a time. The caller of `textLines` holds one line, not the whole text. Thus a file of many megabytes, for example a CSV file in an archive, costs the memory of
 * its longest line. It is a separate entry, so the root entry keeps its size.
 */

/** A place in a text, as an editor shows it. The first line and the first column are 1. */
export interface TextPlace {
  /** The number of the line. */
  readonly line: number;
  /** The number of the column, in UTF-16 code units. */
  readonly column: number;
}

/**
 * This function gives the line and the column of an index in a text. Use it for a message about a match in a text.
 *
 * - A line ends after its `\n`, so the `\n` is the last column of its line. A `\r` does not end a line.
 * - The index can be the length of the text: the place after the last code unit.
 *
 * @param text - The text.
 * @param index - The index of a code unit, from 0 to the length of the text.
 * @returns The place of the index.
 * @throws RangeError when the index is not a whole number from 0 to the length of the text.
 */
export function placeAt(text: string, index: number): TextPlace {
  if (!Number.isInteger(index) || index < 0 || index > text.length) throw new RangeError(`The index is ${String(index)}, not a whole number from 0 to ${String(text.length)}.`);
  let line = 1;
  let start = 0;
  for (let end = text.indexOf("\n"); end >= 0 && end < index; end = text.indexOf("\n", start)) {
    line += 1;
    start = end + 1;
  }
  return { line, column: index - start + 1 };
}

/** The part of the `TextDecoder` of the platform that `textLines` uses. The source has no DOM types, so this module names it. */
interface Utf8Decoder {
  decode(input?: Uint8Array, options?: { readonly stream?: boolean }): string;
}

/** The `TextDecoder` class of the platform. Node.js, Deno, Bun and the browsers have it. */
const Decoder = (globalThis as unknown as { readonly TextDecoder: new (label: string, options: { readonly fatal: boolean }) => Utf8Decoder }).TextDecoder;

/** The longest line of `textLines` when the options give no limit: 1,048,576 UTF-16 code units. */
export const DEFAULT_MAX_LINE_LENGTH = 1_048_576;

/** The options of `textLines`. */
export interface LineOptions {
  /** The longest line, in UTF-16 code units. A longer line stops the read with a `RangeError`. The default is `DEFAULT_MAX_LINE_LENGTH`. */
  readonly maxLineLength?: number | undefined;
  /** True stops the read with a `TypeError` at bytes that are not UTF-8. The default `false` puts U+FFFD in place of them. */
  readonly fatal?: boolean | undefined;
}

/**
 * This function gives the lines of a stream of UTF-8 bytes, in their order. A chunk can end inside a character or inside
 * a line. The function joins the parts.
 *
 * - A line ends at `\n` or at `\r\n`. The line has no line end. A `\r` with no `\n` after it stays in the line.
 * - The function removes a byte order mark at the start of the stream.
 * - A line end at the end of the stream gives no empty last line. An empty stream gives no line.
 * - A `break` from `for await` stops the read of the stream.
 *
 * @param chunks - The bytes, in chunks of any size.
 * @param options - The limit of a line and the rule for bytes that are not UTF-8.
 * @returns The lines, one at a time.
 * @throws RangeError when a line is longer than the limit, with the number of the line, or when the limit is not a positive integer.
 * @throws TypeError at bytes that are not UTF-8, when `fatal` is true.
 */
export async function* textLines(chunks: AsyncIterable<Uint8Array> | Iterable<Uint8Array>, options: LineOptions = {}): AsyncGenerator<string, void, undefined> {
  const max = options.maxLineLength ?? DEFAULT_MAX_LINE_LENGTH;
  if (!Number.isSafeInteger(max) || max < 1) throw new RangeError(`The longest line is ${String(max)}, not a positive integer.`);
  const decoder = new Decoder("utf-8", { fatal: options.fatal === true });
  // The parts of the open line, one for each chunk. The function joins them one time, so its time is linear in the length of the line.
  let open: string[] = [];
  let size = 0;
  let line = 1;
  const add = (part: string): void => {
    if (part !== "") open.push(part);
    size += part.length;
  };
  // The open line can end with the `\r` of a `\r\n`. The limit does not count it.
  const check = (final: boolean): void => {
    const length = !final && open.at(-1)?.endsWith("\r") ? size - 1 : size;
    if (length > max) throw new RangeError(`Line ${String(line)} is longer than ${String(max)} code units.`);
  };
  for await (const chunk of chunks) {
    const text = decoder.decode(chunk, { stream: true });
    let start = 0;
    for (let end = text.indexOf("\n"); end >= 0; end = text.indexOf("\n", start)) {
      add(text.slice(start, end));
      check(false);
      const whole = open.join("");
      yield whole.endsWith("\r") ? whole.slice(0, -1) : whole;
      open = [];
      size = 0;
      line += 1;
      start = end + 1;
    }
    add(text.slice(start));
    check(false);
  }
  add(decoder.decode());
  check(true);
  if (size > 0) yield open.join("");
}
