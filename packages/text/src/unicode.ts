/**
 * The entry `@mark1russell7/text/unicode`: the UTF-8 size of a text, and the patterns of a text that is safe to store and
 * to send. It is a separate entry, so the root entry keeps its size. The entry imports no module.
 *
 * Each pattern has the form of the keyword `pattern` of JSON Schema: a regular expression of ECMA-262 with the flag `u`.
 * Thus a schema file and the code can use one pattern.
 */

/**
 * This function gives the count of the bytes of a text in UTF-8, with no encode. The count is equal to the length of the
 * result of `TextEncoder`. A lone surrogate counts as 3 bytes, because an encoder writes U+FFFD in its place.
 *
 * @param text - The text.
 * @returns The count of bytes. The empty text gives 0.
 */
export function utf8Size(text: string): number {
  let size = 0;
  for (let at = 0; at < text.length; at += 1) {
    const point = text.codePointAt(at)!;
    if (point > 0xffff) at += 1;
    size += point < 0x80 ? 1 : point < 0x800 ? 2 : point <= 0xffff ? 3 : 4;
  }
  return size;
}

// Each constant is the inside of a character class. The control characters are U+0000 to U+001F and U+007F to U+009F.
const CONTROLS = "\\u0000-\\u001f\\u007f-\\u009f";

// With the flag `u`, this class finds only a lone surrogate, not the two halves of a pair.
const SURROGATES = "\\ud800-\\udfff";

// The noncharacters are U+FDD0 to U+FDEF, and the last two code points of each of the 17 planes.
const NONCHARACTERS =
  "\\ufdd0-\\ufdef\\ufffe\\uffff" +
  Array.from({ length: 16 }, (_, index) => (index + 1).toString(16))
    .map((plane) => `\\u{${plane}fffe}\\u{${plane}ffff}`)
    .join("");

const REFUSED = CONTROLS + SURROGATES + NONCHARACTERS;

/**
 * The pattern of the type String of CloudEvents 1.0. A text of the pattern has no control character, no noncharacter of
 * Unicode and no lone surrogate. The empty text agrees with the pattern. A tab and a line end are control characters.
 */
export const CLOUDEVENTS_STRING_PATTERN: string = `^[^${REFUSED}]*$`;

/**
 * The pattern of an exact text: a text of `CLOUDEVENTS_STRING_PATTERN` that is not empty and has no white space at its
 * ends. A reader that refuses each other text needs no trim, so one fact has one form.
 */
export const EXACT_TEXT_PATTERN: string = `^[^\\s${REFUSED}]([^${REFUSED}]*[^\\s${REFUSED}])?$`;
