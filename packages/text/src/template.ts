/**
 * The entry `@mark1russell7/text/template`: the fill of the variables of a template, for example a link
 * `https://example.org/search?q=${query}`. It is a separate entry, so the root entry keeps its size. The entry imports no
 * module.
 */

/** A variable of a template: `${name}` or `${name:format}`. */
export interface TemplateVariable {
  /** The name of the variable: a letter or `_`, then letters, digits, `_`, `.` and `-`. */
  readonly name: string;
  /** The text after the first `:`, or undefined when the variable has no format. */
  readonly format: string | undefined;
  /** The whole text of the variable, from `$` to `}`. */
  readonly text: string;
  /** The index of `$` in the template. */
  readonly start: number;
  /** The index after `}` in the template. */
  readonly end: number;
}

/**
 * The values of a template: a record of texts, or a function that gives the text of each variable. The function gives
 * undefined for a variable that it does not know. The template then keeps the text of that variable.
 */
export type TemplateValues = Readonly<Record<string, string>> | ((variable: TemplateVariable) => string | undefined);

// The variable: `${`, a name, a format after `:` with no brace, and `}`.
const VARIABLE = /\$\{([A-Za-z_][\w.-]*)(?::([^{}]+))?\}/g;

/** This function gives the text of a variable from a record. The formats are `raw` and `percentencode`. */
function recordValue(values: Readonly<Record<string, string>>, variable: TemplateVariable): string | undefined {
  if (!Object.hasOwn(values, variable.name)) return undefined;
  const value = values[variable.name];
  if (typeof value !== "string") return undefined;
  if (variable.format === undefined || variable.format === "raw") return value;
  return variable.format === "percentencode" ? encodeURIComponent(value.toWellFormed()) : undefined;
}

/**
 * This function gives the variables of a template, in their order. The texts `${1}`, `${}` and `$name` are not
 * variables. Use it to examine the names of a template before the fill.
 *
 * @param template - The template.
 * @returns Each variable with its name, its format and its place in the template.
 */
export function templateVariables(template: string): TemplateVariable[] {
  const variables: TemplateVariable[] = [];
  for (const match of template.matchAll(VARIABLE)) {
    const text = match[0];
    variables.push({ name: match[1]!, format: match[2], text, start: match.index, end: match.index + text.length });
  }
  return variables;
}

/**
 * This function fills the variables of a template in one pass, from the start to the end.
 *
 * - A variable is `${name}` or `${name:format}`. The format is the text after the first `:`, for example `date:iso`.
 * - With a record, a variable gives the value of its name. The format `raw` gives the value as it is. The format
 *   `percentencode` gives the value with `encodeURIComponent`, and a lone surrogate gives U+FFFD. The record keeps its own names only, not the names of
 *   `Object.prototype`.
 * - With a function, the function gives the text of each variable. The caller then sets the formats and the encoding.
 * - The function keeps the text of a variable with no value, with an unknown format or with an unknown name. Thus a
 *   mistake shows in the result.
 * - The function does not fill a value again. A value that contains `${name}` stays as it is.
 *
 * @param template - The template.
 * @param values - The values of the names, or a function that gives the text of each variable.
 * @returns The template with the text of each variable that has a value.
 */
export function fillTemplate(template: string, values: TemplateValues): string {
  const valueOf = typeof values === "function" ? values : (variable: TemplateVariable) => recordValue(values, variable);
  return template.replace(VARIABLE, (text: string, name: string, format: string | undefined, start: number) => {
    const value = valueOf({ name, format, text, start, end: start + text.length });
    return typeof value === "string" ? value : text;
  });
}
