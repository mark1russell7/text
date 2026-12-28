import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CASES, logOf } from "../bench/speed-cases.ts";
import { redactSecretShapes, redactSecrets } from "./redact.ts";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));

// This test reads no time. The speed gate reads the times in CI (`bench/speed-gate.ts`).
describe("the cases of the speed gate", () => {
  it.each(Object.keys(CASES))("%s: gives one result for the same input", async (id) => {
    const [first, second] = [await CASES[id]?.(ROOT), await CASES[id]?.(ROOT)];
    expect(first?.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(second?.hash).toBe(first?.hash);
  });

  it("have tokens and known secrets to redact, and lines with none", () => {
    // Ten of the lines have a secret, by turns: a token, a bearer token, a known secret, and its URL form.
    const lines = logOf(100);
    expect(lines.filter((line) => redactSecretShapes(line) !== line)).toHaveLength(6);
    expect(lines.filter((line) => redactSecrets(line, ["correct horse/battery"]) !== line)).toHaveLength(4);
  });
});
