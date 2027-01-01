import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const SRC = new URL("./", import.meta.url);

describe("the seeds of the property tests", () => {
  it("has a seed for each property, so that a failure comes again on each computer", () => {
    const files = readdirSync(SRC).filter((name) => name.endsWith(".test.ts") && name !== "seeds.test.ts");
    let properties = 0;
    for (const file of files) {
      // Each part after a call of `assert` ends at the next call. The options with the seed are in it.
      const source = readFileSync(new URL(file, SRC), "utf8");
      const calls = source.split("fc.assert(").slice(1);
      // Options with a seed can have a name, for example `RUNS`.
      const named = [...source.matchAll(/^const (\w+) = \{[^}]*\bseed:/gm)].map((match) => `\\b${match[1]!}\\b`);
      const seeded = new RegExp([String.raw`\bseed(?::|,| \})`, ...named].join("|"));
      properties += calls.length;
      for (const [index, call] of calls.entries()) expect(seeded.test(call), `${file}: property ${index + 1} has no seed`).toBe(true);
    }
    expect(properties).toBeGreaterThan(20);
  });
});
