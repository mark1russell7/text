import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { caseDifferences } from "../test/case-differences.ts";
import * as entry from "./case.ts";

interface CaseCopy {
  readonly id: string;
  readonly repo: string;
  readonly path: string;
  readonly line: number;
  readonly endLine: number;
  readonly commit: string;
  readonly url: string;
  readonly name: string;
  /** The function of the entry that replaces the copy. */
  readonly home: Exclude<keyof typeof entry, "caseWords">;
  /** With `path`, the copy takes the parts of a path, and the test gives a path of one part. */
  readonly call?: "path";
  /** The field of the output of the copy that has the name. */
  readonly field?: string;
  readonly body: string;
  readonly context?: string;
}

const { copies } = JSON.parse(readFileSync(new URL("../test/case-copies.json", import.meta.url), "utf8")) as { copies: readonly CaseCopy[] };

/** This function gives seeded names. Each name has its own separators and its own kinds of words, so many names have one style. */
function names(seed: string, count: number): string[] {
  const r = random(seed);
  const styles = [["-"], ["_"], [" "], [""], ["-", "_", " ", ".", "--", ""]] as const;
  const kinds = [["foo", "bar", "x2", "a"], ["Foo", "Bar", "X2"], ["HTML", "URL"], ["foo", "Bar", "HTML", "ID", "2", "é", "\u{10428}x"]] as const;
  return Array.from({ length: count }, () => {
    const separators: readonly string[] = r.pick(styles);
    const firsts: readonly string[] = r.pick(kinds);
    const rests: readonly string[] = r.pick(kinds);
    let name = r.int(0, 9) === 0 ? r.pick(separators) : "";
    const length = r.int(0, 5);
    for (let index = 0; index < length; index += 1) name += (index === 0 ? "" : r.pick(separators)) + r.pick(index === 0 ? firsts : rests);
    return name;
  });
}

const texts = names("text/case/copies", 2000);

// Each copy runs as its repository has it. The test removes only the types and the word `export`. A copy that throws gives undefined.
function run(copy: CaseCopy): (text: string) => string | undefined {
  const source = [copy.context ?? "", copy.body.replace(/^\s*export\s+/, "")].join("\n");
  const make = new Function(`${stripTypeScriptTypes(source)}\nreturn ${copy.name};`) as () => (input: string | readonly string[]) => unknown;
  const fn = make();
  return (text) => {
    try {
      const output = fn(copy.call === "path" ? [text] : text);
      return (copy.field === undefined ? output : (output as Record<string, unknown>)[copy.field]) as string;
    } catch {
      return undefined;
    }
  };
}

describe("the copies of a change of case", () => {
  it("has 20 copies, each with its repository, path, commit, link and body", () => {
    expect(copies).toHaveLength(20);
    for (const copy of copies) {
      expect(copy.commit).toMatch(/^[0-9a-f]{40}$/);
      expect(copy.body).toContain(copy.name);
      expect(copy.id).toBe(`${copy.repo}/${copy.path}:${copy.line}`);
      expect(copy.url).toBe(`https://github.com/mark1russell7/${copy.repo}/blob/${copy.commit}/${copy.path}#L${copy.line}-L${copy.endLine}`);
    }
  });

  it("lists each copy in at most one difference, and each listed id is a copy", () => {
    const listed = caseDifferences.flatMap((difference) => difference.copies);
    expect(new Set(listed).size).toBe(listed.length);
    const ids = new Set(copies.map((copy) => copy.id));
    for (const id of listed) expect(ids.has(id), id).toBe(true);
  });

  for (const copy of copies) {
    it(`${copy.id} gives the output of ${copy.home}, or the committed difference`, () => {
      const fn = run(copy);
      const difference = caseDifferences.find((d) => d.copies.includes(copy.id));
      const to = difference?.to ?? ((home: string) => home);
      const when = difference?.when ?? (() => true);
      let differs = 0;
      let compared = 0;
      for (const text of texts) {
        const output = fn(text);
        const home = entry[copy.home](text);
        if (output !== home) differs += 1;
        if (!when(text)) continue;
        compared += 1;
        expect(output, JSON.stringify(text)).toBe(to(home));
      }
      // The relation is not empty: it holds on 100 texts or more
      expect(compared).toBeGreaterThanOrEqual(100);
      // A difference in the list is real: the copy gives other output on at least one text
      if (difference === undefined) expect(differs).toBe(0);
      else expect(differs).toBeGreaterThan(0);
    });
  }
});
