import { canonicalJson, sha256Hex } from "@mark1russell7/rigor-generators";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CASES, logOf, markupOf, PACKAGE_CASES } from "../bench/speed-cases.ts";
import { escapeAttribute, escapeHtml, escapeMarkdown, escapeRegExp } from "./escape.ts";
import { redactSecretShapes, redactSecrets } from "./redact.ts";

// The test uses only the folder of the package, because a mutation run copies only that folder.
const FOLDER = fileURLToPath(new URL("..", import.meta.url));

// This test reads no time. The speed gate reads the times in CI (`bench/speed-gate.ts`).
describe("the cases of the speed gate", () => {
  it.each(Object.keys(PACKAGE_CASES))("%s: gives one result for the same input", async (id) => {
    const [first, second] = [await PACKAGE_CASES[id]?.(FOLDER), await PACKAGE_CASES[id]?.(FOLDER)];
    expect(first?.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(second?.hash).toBe(first?.hash);
    // A second call in the same process gives the same result too.
    expect(sha256Hex(canonicalJson(first?.run()))).toBe(first?.hash);
    expect(Object.keys(CASES)).toContain(id);
  });

  it("have tokens and known secrets to redact, and lines with none", () => {
    // Ten of the lines have a secret, by turns: a token, a bearer token, a known secret, and its URL form.
    const lines = logOf(100);
    expect(lines.filter((line) => redactSecretShapes(line) !== line)).toHaveLength(6);
    expect(lines.filter((line) => redactSecrets(line, ["correct horse/battery"]) !== line)).toHaveLength(4);
  });

  it("have lines with characters to escape, and lines with none", () => {
    // Each third line has markup, and each escape has work in some of these lines.
    const lines = markupOf(90);
    for (const escape of [escapeHtml, escapeAttribute, escapeMarkdown, escapeRegExp]) {
      const changed = lines.map((line, at) => ({ at, changed: escape(line) !== line })).filter((line) => line.changed);
      expect(changed.length).toBeGreaterThanOrEqual(10);
      expect(changed.every((line) => line.at % 3 === 0)).toBe(true);
    }
  });
});
