/**
 * The entry `@mark1russell7/text/print`: the printer of the output of a command-line tool for a person. It writes lines,
 * tables, status lines and the text of a thrown value to streams that the caller gives. Thus the entry imports no `node:`
 * module, and a test gives a buffer in place of a stream.
 *
 * The printer is for output that a person reads: the text, the tables and the status lines of a CLI. A diagnostic of a
 * library or a service (a warning, a debug line, a caught error) is not output. It goes to a log record with its trace
 * context, through the logger of OpenTelemetry, and not to a printer.
 */
import { errorChain } from "./chain.ts";
import { errorMessage } from "./error.ts";
import { pad, textLength } from "./length.ts";
import { redactSecrets, type Secret } from "./redact-secrets.ts";
import { redactSecretShapes, SECRET_SHAPES, type SecretShape } from "./redact-shapes.ts";
import { redactValue } from "./redact-value.ts";

/** A stream of text, for example `process.stdout`. The printer uses only its `write`. */
export interface TextSink {
  write(text: string): unknown;
}

/** The options of `createPrinter`. */
export interface PrinterOptions {
  /** The stream of the output, for example `process.stdout`. */
  readonly out: TextSink;
  /** The stream of the errors and warnings, for example `process.stderr`. The default is `out`. */
  readonly err?: TextSink | undefined;
  /** The known secrets, for example the tokens of the command. The printer puts a mark in place of each before a write. */
  readonly secrets?: readonly Secret[] | undefined;
  /**
   * The shapes of secrets to remove from each write. The default is `SECRET_SHAPES`, the tokens of known services. With
   * `LOG_SHAPES` of `./redact`, a password in a URL and each value with the name of a secret go too.
   */
  readonly shapes?: readonly SecretShape[] | undefined;
  /**
   * With `true`, the color and style sequences of a terminal (`ESC [ … m`) in a text go to the stream. The default is `false`:
   * the printer shows them as text, as each other control character. Use `true` only when no text from outside can hold such a sequence.
   */
  readonly colors?: boolean | undefined;
}

/** A stream that tells its errors, for example `process.stdout`. */
export interface ErrorSource {
  on(event: "error", listener: (error: unknown) => void): unknown;
}

/**
 * This function ends a command-line tool with no stack trace when the reader of its output goes away. An example is
 * `tool | head -1`: `head` closes the pipe, and the next write gives the error `EPIPE`. Each other error of the stream is thrown.
 *
 * @example
 * ```ts
 * endOnClosedPipe(process.stdout, () => process.exit(0));
 * ```
 *
 * @param out - The stream of the output, for example `process.stdout`.
 * @param end - The function that ends the process.
 */
export function endOnClosedPipe(out: ErrorSource, end: () => void): void {
  out.on("error", (error) => {
    if ((error as { readonly code?: unknown } | null | undefined)?.code !== "EPIPE") throw error;
    end();
  });
}

/** The side of a column of a table. `end` aligns the cells at the right, for numbers. */
export type ColumnAlign = "start" | "end";

/** The options of `Printer.table`. */
export interface TableOptions {
  /** The head of each column. The printer writes it as the first row. */
  readonly head?: readonly string[] | undefined;
  /** The side of each column. The default is `start` for each column. */
  readonly align?: readonly ColumnAlign[] | undefined;
  /** The text between two columns. The default is two spaces. */
  readonly gap?: string | undefined;
}

/** The state of a status line. */
export type StatusState = "ok" | "fail" | "warn" | "info";

/** A printer of the output of a command-line tool. */
export interface Printer {
  /** This function writes a line to `out`. No text gives an empty line. */
  line(text?: string): void;
  /** This function writes a table to `out`. A cell is any value, and `String` gives its text. A line end in a cell becomes one space. */
  table(rows: readonly (readonly unknown[])[], options?: TableOptions): void;
  /**
   * This function writes a status line to `out`, for example `FAIL build: 2 errors`. The state `fail` goes to `err`. Each line after the
   * first starts with two spaces, also for `warn` and `error`. Thus a text from outside cannot make a status line of its own.
   */
  status(state: StatusState, text: string): void;
  /** This function writes a warning line to `err`. */
  warn(text: string): void;
  /**
   * This function writes the text of a thrown value and of its causes (`errorChain`) to `err`. It does not throw. A
   * `context` comes before the text.
   */
  error(error: unknown, context?: string): void;
  /**
   * This function writes a value as JSON with two spaces, to `out`. It removes the secrets from each text and each key
   * before it makes the JSON (`redactValue`), so the output is always JSON. It throws as `JSON.stringify` does, for a
   * bigint or a cycle, and then it writes nothing. The items of a list go to `out` in groups, so a list can be longer than one
   * text can be. This is for a value that is a list. A list in a field goes as one text with its object. A control character after U+007E goes as its escape.
   */
  json(value: unknown): void;
}

const MARKS: Readonly<Record<StatusState, string>> = { ok: "OK  ", fail: "FAIL", warn: "WARN", info: "INFO" };

/** The number of items of a list that one write of `json` has. */
const JSON_GROUP = 1000;

/** Each control character, but not a tab, a line end and the carriage return of a line end of Windows. */
const CONTROL = /(?!\r?\n|\t)\p{Cc}/gu;
/** The same characters, but a color or style sequence of a terminal agrees as a whole, and `color` has it. */
const CONTROL_OR_COLOR = /(?<color>\u001b\[[\d;:]*m)|(?!\r?\n|\t)\p{Cc}/gu;

/** This function gives the escape of a control character, for example `\x1b`. */
const escapeOf = (character: string): string => `\\x${character.charCodeAt(0).toString(16).padStart(2, "0")}`;

/** This function gives the text of a cell on one line. It does not throw. */
function cellText(cell: unknown): string {
  try {
    return String(cell ?? "");
  } catch {
    return errorMessage(cell);
  }
}

/** This function gives the JSON of a value with two spaces, as parts. The join of the parts is the text of `JSON.stringify`. */
function jsonParts(value: unknown): string[] {
  // The type of `JSON.stringify` does not tell that a function and `undefined` have no JSON.
  const jsonText = (part: unknown): string => String(JSON.stringify(part, null, 2) as string | undefined).replace(/[\u007f-\u009f]/g, (character) => `\\u00${character.charCodeAt(0).toString(16)}`);
  if (!Array.isArray(value) || value.length <= JSON_GROUP) return [jsonText(value)];
  const parts: string[] = [];
  for (let at = 0; at < value.length; at += JSON_GROUP) parts.push(`${at === 0 ? "[" : ","}${jsonText(value.slice(at, at + JSON_GROUP)).slice(1, -2)}`);
  return [...parts, "\n]"];
}

/**
 * This function makes a printer that writes to the streams of `options`. Each write puts a mark in place of each known
 * secret and of each shape of a token (`redactSecretShapes`), and ends with a new line.
 *
 * A control character of a text goes as its escape, for example `\x1b`. Thus a text from outside cannot clear the screen or move the
 * cursor. A tab and a line end stay. The option `colors` keeps the colors of a caller.
 *
 * The printer does not listen to the errors of a stream. A tool calls `endOnClosedPipe` one time for a pipe that its reader closes.
 *
 * @param options - The streams, the known secrets and the shapes.
 * @returns The printer.
 */
export function createPrinter(options: PrinterOptions): Printer {
  const { out, err = out, secrets = [], shapes = SECRET_SHAPES, colors = false } = options;
  const clean = (text: string): string => {
    const redacted = redactSecretShapes(redactSecrets(text, secrets), { shapes });
    return colors ? redacted.replace(CONTROL_OR_COLOR, (match, color?: string) => color ?? escapeOf(match)) : redacted.replace(CONTROL, escapeOf);
  };
  const write = (sink: TextSink, text: string): void => {
    sink.write(`${clean(text)}\n`);
  };
  /** This function writes a message: each line after the first starts with two spaces. */
  const writeMessage = (sink: TextSink, text: string): void => {
    sink.write(`${clean(text).replace(/\n(?=[^\r\n])/g, "\n  ")}\n`);
  };
  return {
    line: (text = "") => write(out, text),
    table: (rows, table = {}) => {
      const { head, align = [], gap = "  " } = table;
      const cells = [...(head ? [head] : []), ...rows].map((row) =>
        // The mark of a secret has its own width, so the redaction comes before the measure. A secret can have a line end.
        row.map((cell) => clean(cellText(cell)).replace(/[\r\n\u2028\u2029]+/g, " ")),
      );
      const widths: number[] = [];
      for (const row of cells) row.forEach((cell, at) => (widths[at] = Math.max(widths[at] ?? 0, textLength(cell, "grapheme"))));
      for (const row of cells) {
        const parts = row.map((cell, at) => pad(cell, widths[at] ?? 0, { unit: "grapheme", side: align[at] === "end" ? "start" : "end" }));
        // A line has no spaces at its end, also after an empty last cell.
        write(out, parts.join(gap).trimEnd());
      }
    },
    status: (state, text) => writeMessage(state === "fail" ? err : out, `${MARKS[state]} ${text}`),
    warn: (text) => writeMessage(err, `warning: ${text}`),
    error: (error, context) => writeMessage(err, context === undefined ? errorChain(error) : `${context}: ${errorChain(error)}`),
    json: (value) => {
      const copy = redactValue(value, { secrets, shapes });
      // A function, a symbol and `undefined` have no JSON
      if (copy === undefined || typeof copy === "symbol") return write(out, String(value));
      // All parts are ready before the first write, so a fault leaves no half of a document.
      const parts = jsonParts(copy);
      parts.push(`${parts.pop() ?? ""}\n`);
      for (const part of parts) out.write(part);
    },
  };
}
