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
  readonly err?: TextSink;
  /** The known secrets, for example the tokens of the command. The printer puts a mark in place of each before a write. */
  readonly secrets?: readonly Secret[];
  /**
   * The shapes of secrets to remove from each write. The default is `SECRET_SHAPES`, the tokens of known services. With
   * `LOG_SHAPES` of `./redact`, a password in a URL and each value with the name of a secret go too.
   */
  readonly shapes?: readonly SecretShape[];
}

/** The side of a column of a table. `end` aligns the cells at the right, for numbers. */
export type ColumnAlign = "start" | "end";

/** The options of `Printer.table`. */
export interface TableOptions {
  /** The head of each column. The printer writes it as the first row. */
  readonly head?: readonly string[];
  /** The side of each column. The default is `start` for each column. */
  readonly align?: readonly ColumnAlign[];
  /** The text between two columns. The default is two spaces. */
  readonly gap?: string;
}

/** The state of a status line. */
export type StatusState = "ok" | "fail" | "warn" | "info";

/** A printer of the output of a command-line tool. */
export interface Printer {
  /** This function writes a line to `out`. No text gives an empty line. */
  line(text?: string): void;
  /** This function writes a table to `out`. A cell is any value, and `String` gives its text. */
  table(rows: readonly (readonly unknown[])[], options?: TableOptions): void;
  /** This function writes a status line to `out`, for example `FAIL build: 2 errors`. The state `fail` goes to `err`. */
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
   * bigint or a cycle.
   */
  json(value: unknown): void;
}

const MARKS: Readonly<Record<StatusState, string>> = { ok: "OK  ", fail: "FAIL", warn: "WARN", info: "INFO" };

/**
 * This function makes a printer that writes to the streams of `options`. Each write puts a mark in place of each known
 * secret and of each shape of a token (`redactSecretShapes`), and ends with a new line.
 *
 * @param options - The streams, the known secrets and the shapes.
 * @returns The printer.
 */
export function createPrinter(options: PrinterOptions): Printer {
  const { out, err = out, secrets = [], shapes = SECRET_SHAPES } = options;
  const write = (sink: TextSink, text: string): void => {
    sink.write(`${redactSecretShapes(redactSecrets(text, secrets), { shapes })}\n`);
  };
  return {
    line: (text = "") => write(out, text),
    table: (rows, table = {}) => {
      const { head, align = [], gap = "  " } = table;
      const cells = [...(head ? [head] : []), ...rows].map((row) => row.map((cell) => String(cell ?? "")));
      const widths: number[] = [];
      for (const row of cells) row.forEach((cell, at) => (widths[at] = Math.max(widths[at] ?? 0, textLength(cell, "grapheme"))));
      for (const row of cells) {
        const parts = row.map((cell, at) => pad(cell, widths[at] ?? 0, { unit: "grapheme", side: align[at] === "end" ? "start" : "end" }));
        // A line has no spaces at its end, also after an empty last cell.
        write(out, parts.join(gap).trimEnd());
      }
    },
    status: (state, text) => write(state === "fail" ? err : out, `${MARKS[state]} ${text}`),
    warn: (text) => write(err, `warning: ${text}`),
    error: (error, context) => write(err, context === undefined ? errorChain(error) : `${context}: ${errorChain(error)}`),
    json: (value) => {
      // The type of `JSON.stringify` does not tell that a function and `undefined` have no JSON.
      const json = JSON.stringify(redactValue(value, { secrets, shapes }), null, 2) as string | undefined;
      if (json === undefined) write(out, String(value));
      else out.write(`${json}\n`);
    },
  };
}
