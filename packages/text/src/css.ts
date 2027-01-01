/**
 * This module has the check of a color for a style sheet, and the CSS property of a style key. A program that writes CSS
 * as text uses the check for each color from outside. An example is the colors of a theme in the style element of an SVG
 * picture.
 */

/** The characters that end a rule or a style element, start a string or an escape, or start a reference of XML. */
const UNSAFE = /[<>{}[\];&"'\\]/u;

/** The start of a comment, which hides the rules after it, and a function that loads an address. */
const HIDES_OR_LOADS = /\/\*|\b(?:url|src)\(/iu;

/** This function tells if each round bracket of a text has its pair. A bracket with no pair takes the rules after it. */
function closed(text: string): boolean {
  let open = 0;
  for (const char of text) {
    if (char === "(") open += 1;
    if (char === ")") open -= 1;
    if (open < 0) return false;
  }
  return open === 0;
}

/**
 * This function checks that a text is safe as a color in a rule of CSS, also in the style element of HTML or SVG. It
 * gives the text back with no change. The text can be each form of a color, for example `#1a2b3c`, `oklch(0.7 0.1 200)`
 * or `var(--press)`.
 *
 * A safe text stays inside its declaration: it does not end the rule, open a comment, leave a bracket open or load an
 * address. The function does not check that the text is a color. A browser ignores a declaration with a wrong color.
 *
 * @param value - The color from outside.
 * @returns The same text.
 * @throws RangeError when the text is not safe in a rule.
 */
export function cssColor(value: string): string {
  if (UNSAFE.test(value)) throw new RangeError(`The color ${JSON.stringify(value)} has a character that can end a rule of CSS.`);
  if (HIDES_OR_LOADS.test(value)) throw new RangeError(`The color ${JSON.stringify(value)} opens a comment or loads an address.`);
  if (!closed(value)) throw new RangeError(`The color ${JSON.stringify(value)} has a bracket with no pair.`);
  return value;
}

/**
 * This function gives the CSS property of a style key, for example `background-color` for `backgroundColor`. The key is
 * the name of a field in a style object. A key with a vendor name gets its first hyphen: `WebkitLineClamp`,
 * `webkitLineClamp` and `msTransform` give `-webkit-line-clamp`, `-webkit-line-clamp` and `-ms-transform`.
 *
 * The key `cssFloat` gives `float`, because `float` is a reserved word of old JavaScript.
 *
 * A custom property, for example `--pressColor`, does not change, because its name is case-sensitive. A name that is a
 * property already does not change. The function does not check that the property exists, or that a key from outside is
 * safe in a rule. For the words of any name in kebab case, use `kebabCase` of the entry `./case`.
 *
 * @param key - The key of a style object, in camel case or in kebab case.
 * @returns The name of the property.
 */
export function cssPropertyName(key: string): string {
  if (key.startsWith("--")) return key;
  if (key === "cssFloat") return "float";
  return key.replace(/^(?:ms|webkit)(?=[A-Z])/u, "-$&").replace(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);
}
