import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CASES, logOf, PACKAGE_CASES } from "../bench/speed-cases.ts";
import { redactSecretShapes, redactSecrets } from "./redact.ts";

// The test uses only the folder of the package, because a mutation run copies only that folder.
const FOLDER = fileURLToPath(new URL("..", import.meta.url));

// This test reads no time. The speed gate reads the times in CI (`bench/speed-gate.ts`).
describe("the cases of the speed gate", () => {
  it.each(Object.keys(PACKAGE_CASES))("%s: gives one result for the same input", async (id) => {
    const [first, second] = [await PACKAGE_CASES[id]?.(FOLDER), await PACKAGE_CASES[id]?.(FOLDER)];
    expect(first?.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(second?.hash).toBe(first?.hash);
    expect(Object.keys(CASES)).toContain(id);
  });

  it("have tokens and known secrets to redact, and lines with none", () => {
    // Ten of the lines have a secret, by turns: a token, a bearer token, a known secret, and its URL form.
    const lines = logOf(100);
    expect(lines.filter((line) => redactSecretShapes(line) !== line)).toHaveLength(6);
    expect(lines.filter((line) => redactSecrets(line, ["correct horse/battery"]) !== line)).toHaveLength(4);
  });
});
