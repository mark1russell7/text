import { readFileSync } from "node:fs";
import { transformSync } from "esbuild";
import { describe, expect, it } from "vitest";

/**
 * This test runs each `ts` block of the README. The comment after a statement is its value as an expression, and text can
 * follow the expression after a colon, a comma or the word "when". The comment `throws a RangeError` tells an error.
 * A comment line directly after a statement is its value too. After an empty line, a comment is only text.
 */
const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const blocks = [...readme.matchAll(/^```ts\n([\s\S]*?)^```$/gm)].map((match) => ({
  code: match[1]!,
  line: readme.slice(0, match.index).split("\n").length + 1,
}));

/** This function tells if a text is complete TypeScript. */
function parses(code: string): boolean {
  try {
    transformSync(code, { loader: "ts", logLevel: "silent" });
    return true;
  } catch {
    return false;
  }
}

/** This function gives the expression at the start of a comment: the longest part that is one. */
function expressionOf(comment: string): string {
  const ends = [comment.length, ...[...comment.matchAll(/: |, | when /g)].map((match) => match.index).reverse()];
  const end = ends.find((at) => parses(`(${comment.slice(0, at)});`));
  if (end === undefined) throw new Error(`The comment has no value: ${comment}`);
  return comment.slice(0, end);
}

/** This function gives the statements of a block, each with the comment that tells its value. */
function statementsOf(code: string): { readonly code: string; readonly comment: string | undefined }[] {
  const statements: { code: string; comment: string | undefined }[] = [];
  let open = "";
  let canFollow = false;
  for (const line of code.split("\n")) {
    if (open === "" && line.trim() === "") canFollow = false;
    else if (open === "" && line.startsWith("//")) {
      const last = statements.at(-1);
      if (canFollow && last !== undefined) last.comment = line.slice(2).trim();
      canFollow = false;
    } else {
      open += `${line}\n`;
      if (!parses(open)) continue;
      const parts = /^([\s\S]*;) \/\/ (.*)\n$/.exec(open);
      statements.push({ code: parts?.[1] ?? open.trim(), comment: parts?.[2] });
      canFollow = parts === null;
      open = "";
    }
  }
  if (open !== "") throw new SyntaxError(`The block is not complete TypeScript: ${open}`);
  return statements;
}

/** This function gives the program of a block: it loads the entries from the source, and it examines each value. */
function programOf(code: string): { readonly program: string; readonly checks: number } {
  let checks = 0;
  const lines = statementsOf(code).map((statement) => {
    const from = /^import \{([^}]*)\} from "@mark1russell7\/text(?:\/([\w-]+))?";$/.exec(statement.code);
    if (from !== null) {
      const names = from[1]!.split(",").filter((name) => !name.trim().startsWith("type "));
      return `const {${names.join(",")}} = await load(${JSON.stringify(from[2] ?? "index")});`;
    }
    if (statement.comment === undefined || /^(const|for) /.test(statement.code)) return statement.code;
    checks += 1;
    const value = `() => (${statement.code.replace(/;$/, "")})`;
    const thrown = /^throws an? (\w+)/.exec(statement.comment);
    return thrown === null ? `is(${value}, (${expressionOf(statement.comment)}));` : `fails(${value}, ${JSON.stringify(thrown[1])});`;
  });
  return { program: transformSync(lines.join("\n"), { loader: "ts", supported: { "top-level-await": true }, format: "esm" }).code, checks };
}

const AsyncFunction = Object.getPrototypeOf(async () => undefined).constructor as new (...names: string[]) => (...values: unknown[]) => Promise<void>;

/** This function runs a block. The output of a block goes to a list and not to the terminal. */
async function run(code: string): Promise<number> {
  const { program, checks } = programOf(code);
  const output: string[] = [];
  const stream = { write: (text: string) => output.push(text) };
  await new AsyncFunction("load", "is", "fails", "console", "process", program)(
    (name: string) => import(`./${name}.ts`),
    (value: () => unknown, expected: unknown) => expect(value()).toEqual(expected),
    (value: () => unknown, name: string) => expect(value).toThrow(expect.objectContaining({ name })),
    { log: (text: string) => text },
    { stdout: stream, stderr: stream },
  );
  return checks;
}

describe("the examples of the README", () => {
  for (const { code, line } of blocks) {
    it(`runs the block at line ${line}, and each value is the value of its comment`, async () => {
      await run(code);
    });
  }

  it("examines a value in almost each block", async () => {
    const counts = blocks.map(({ code }) => programOf(code).checks);
    expect(counts.filter((count) => count === 0).length).toBeLessThanOrEqual(2);
  });

  it("finds a wrong value, a name with no definition and a syntax error", async () => {
    const load = 'import { escapeHtml } from "@mark1russell7/text";\n';
    expect(await run(`${load}escapeHtml("<"); // "&lt;": a comment\n`)).toBe(1);
    await expect(run(`${load}escapeHtml("<"); // "<"\n`)).rejects.toThrow();
    await expect(run(`${load}escapeHtml(title); // "<"\n`)).rejects.toThrow("title is not defined");
    await expect(run(`${load}escapeHtml("<\n"); // "&lt;"\n`)).rejects.toThrow(SyntaxError);
  });
});
