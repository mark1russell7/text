import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BUDGET_MS, CONTROL, GROWTH_CASES, QUOTE, sourceOf } from "../bench/growth-cases.ts";
import { DRIFT_POWER, driftOf, GROWTH_LIMIT, growthLine, readBudget, readGrowth, roundOf } from "../bench/growth-read.ts";

const FOLDER = fileURLToPath(new URL("..", import.meta.url));

/** This function gives 8 rounds of a cost of the given power, with a small seeded noise. */
const roundsOf = (power: number) =>
  Array.from({ length: 8 }, (_, round) => {
    const noise = 1 + ((round % 5) - 2) / 100;
    return { run: "job", aa: noise, rungs: [1000, 2000, 4000, 8000].map((size, at) => ({ size, value: size ** power * (at % 2 === 0 ? noise : 1 / noise) })) };
  });

// These tests read no time. The growth gate reads the times in CI (`bench/growth-gate.ts`).
describe("the cases of the growth gate", () => {
  it.each(Object.keys(GROWTH_CASES))("%s: has four sizes and gives one result for the same input", async (id) => {
    const found = GROWTH_CASES[id]!;
    expect(found.sizes.map((size) => size / found.sizes[0])).toEqual([1, 2, 4, 8]);
    const workOf = await found.load(FOLDER);
    const work = workOf(found.sizes[0]);
    const result = await work();
    expect(result).toBeDefined();
    expect(await work()).toEqual(result);
    expect(await workOf(found.sizes[0])()).toEqual(result);
  });

  it("have a quote that is only at the end of the source", () => {
    const source = sourceOf(25_000);
    expect(source).toHaveLength(25_000);
    expect(source.indexOf(QUOTE)).toBe(25_000 - QUOTE.length);
  });
});

describe("the read of the growth gate", () => {
  const id = "passageKey of a source";

  it("passes a linear cost, and blocks the growth of n x n and of n to the power 1.4", () => {
    const linear = readGrowth(id, roundsOf(1));
    expect(linear.row).toMatchObject({ outcome: "within", limit: GROWTH_LIMIT, unit: "power" });
    expect(linear.verdict.slope).toBeCloseTo(1, 1);
    expect(readGrowth(id, roundsOf(2)).row.outcome).toBe("beyond");
    expect(readGrowth(id, roundsOf(1.4)).row.outcome).toBe("beyond");
    expect(growthLine(linear, roundsOf(1))).toMatch(/^passageKey of a source: within, power 1\.0\d \(.*\), the limit is 1\.20\. 1000: \d/);
  });

  it("reads a power through a small steady drift, and gives a no read for a large drift", () => {
    const drifted = (power: number, aa: number) => roundsOf(power).map((round, at) => ({ ...round, aa: aa * (1 + at / 1000) }));
    for (const aa of [0.96, 1.01, 1.05]) {
      expect(driftOf(drifted(2, aa))).toBeLessThan(DRIFT_POWER);
      expect(readGrowth(id, drifted(2, aa)).row.outcome).toBe("beyond");
      expect(readGrowth(id, drifted(1, aa)).row.outcome).toBe("within");
    }
    for (const aa of [0.85, 1.15]) {
      expect(driftOf(drifted(1, aa))).toBeGreaterThan(DRIFT_POWER);
      expect(readGrowth(id, drifted(1, aa)).row.outcome).toBe("cannot decide");
    }
  });

  it("gives a no read when the control does not grow, because the run cannot see a growth", () => {
    expect(readGrowth(CONTROL, roundsOf(2)).row).toEqual({ case: CONTROL, outcome: "within" });
    expect(readGrowth(CONTROL, roundsOf(1)).row).toEqual({ case: CONTROL, outcome: "cannot decide" });
  });

  it("holds the time of one quote to its limit", () => {
    const times = (ms: number) => Array.from({ length: 8 }, (_, round) => ({ round, a: ms + round / 10, b: ms + round / 20 }));
    expect(readBudget(times(BUDGET_MS / 2)).outcome).toBe("within");
    expect(readBudget(times(BUDGET_MS * 2)).outcome).toBe("beyond");
  });

  it("refuses a line of a child with no sizes", () => {
    expect(() => roundOf(undefined)).toThrow(TypeError);
    expect(roundOf({ rungs: [], aa: 1 })).toEqual({ run: "job", rungs: [], aa: 1 });
  });
});
