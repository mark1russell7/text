import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { countDifferences, listDifferences, type WordDifference } from "../test/word-differences.ts";
import { countOf, listOf } from "./english.ts";
import { pluralOf } from "./plural.ts";

interface WordCopy {
  readonly id: string;
  readonly repo: string;
  readonly path: string;
  readonly line: number;
  readonly endLine: number;
  readonly commit: string;
  readonly url: string;
  readonly name: string;
  /** The function of the entry `./english` that replaces the copy. */
  readonly home: "countOf" | "listOf";
  /** The noun in the body of the copy. Such a copy takes only the count. */
  readonly noun?: string;
  /** With true, the copy also takes the plural noun. */
  readonly plural?: boolean;
  readonly body: string;
  readonly context?: string;
}

const { copies } = JSON.parse(readFileSync(new URL("../test/word-copies.json", import.meta.url), "utf8")) as { copies: readonly WordCopy[] };

// Each copy runs as its repository has it. The test removes only the types and the word `export`.
function run(copy: WordCopy): (...input: unknown[]) => string {
  const source = [copy.context ?? "", copy.body.replace(/^\s*export\s+/, "")].join("\n");
  const make = new Function(`${stripTypeScriptTypes(source)}\nreturn ${copy.name};`) as () => (...input: unknown[]) => string;
  return make();
}

/** This function compares a copy with its home on each input, or with the committed difference. */
function compare<Input>(copy: WordCopy, differences: readonly WordDifference<Input>[], inputs: readonly Input[], fn: (input: Input) => string, home: (input: Input) => string): void {
  const difference = differences.find((d) => d.copies.includes(copy.id));
  const to = difference?.to ?? ((text: string) => text);
  const when = difference?.when ?? (() => true);
  let differs = 0;
  let compared = 0;
  for (const input of inputs) {
    const output = fn(input);
    if (output !== home(input)) differs += 1;
    if (!when(input)) continue;
    compared += 1;
    expect(output, JSON.stringify(input)).toBe(to(home(input)));
  }
  // The relation is not empty: it holds on 100 inputs or more
  expect(compared).toBeGreaterThanOrEqual(100);
  // A difference in the list is real: the copy gives other output on at least one input
  if (difference === undefined) expect(differs).toBe(0);
  else expect(differs).toBeGreaterThan(0);
}

const r = random("text/words/copies");
const counts: readonly number[] = [-2, -1, 0, 1, 2, 999, 1000, 1024, 0.5, 1.5, 2.3456, ...Array.from({ length: 200 }, () => r.int(0, 10_000_000))];
const nouns: readonly string[] = ["site", "query", "match", "person"];
const lists: readonly (readonly string[])[] = [[], [""], ["a"], ...Array.from({ length: 300 }, () => Array.from({ length: r.int(0, 6) }, () => r.pick(["a", "Z", "two words", "a, b", "é", "日本", "😀", ""])))];

describe("the copies of a count with a noun and of a list with and", () => {
  it("has 26 copies, each with its repository, path, commit, link and body", () => {
    expect(copies.filter((copy) => copy.home === "countOf")).toHaveLength(20);
    expect(copies.filter((copy) => copy.home === "listOf")).toHaveLength(6);
    expect(copies).toHaveLength(26);
    for (const copy of copies) {
      expect(copy.commit).toMatch(/^[0-9a-f]{40}$/);
      expect(copy.body).toContain(copy.name);
      expect(copy.id).toBe(`${copy.repo}/${copy.path}:${copy.line}`);
      expect(copy.url).toBe(`https://github.com/mark1russell7/${copy.repo}/blob/${copy.commit}/${copy.path}#L${copy.line}-L${copy.endLine}`);
    }
  });

  it("lists each copy in at most one difference, and each listed id is a copy", () => {
    const listed = [...countDifferences, ...listDifferences].flatMap((difference) => difference.copies);
    expect(new Set(listed).size).toBe(listed.length);
    const ids = new Set(copies.map((copy) => copy.id));
    for (const id of listed) expect(ids.has(id), id).toBe(true);
  });

  for (const copy of copies) {
    it(`${copy.id} gives the output of ${copy.home}, or the committed difference`, () => {
      const fn = run(copy);
      if (copy.home === "listOf") {
        compare(copy, listDifferences, lists, (parts) => fn(parts), (parts) => listOf(parts));
        return;
      }
      for (const noun of copy.noun === undefined ? nouns : [copy.noun]) {
        const plural = copy.plural === true ? pluralOf(noun) : `${noun}s`;
        compare(copy, countDifferences, counts, (count) => fn(count, noun, ...(copy.plural === true ? [plural] : [])), (count) => countOf(count, noun, plural));
      }
    });
  }

  it("a copy with the conjunction as its second argument gives the output of the option conjunction", () => {
    const copy = copies.find((each) => each.id === "system-stack/packages/site/src/demo.ts:155")!;
    const fn = run(copy);
    for (const parts of lists) expect(fn(parts, "or")).toBe(listOf(parts, { conjunction: "or" }));
  });
});
