/** The read of the growth gate: the fitted power of each case with its interval, and the time of the case with a limit. */
import { budgetVerdict, type GateRecordCase, type SlopeRound, type SlopeVerdict, slopeVerdict } from "@mark1russell7/rigor-bench";
import { BUDGET, BUDGET_MS, CONTROL } from "./growth-cases.ts";

/** The largest power that the gate permits. A linear cost has the power 1, and a quadratic cost has the power 2. */
export const GROWTH_LIMIT = 1.2;
/** The largest difference between two reads of the case with a limit, in milliseconds. A larger one makes the run too noisy. */
const BUDGET_NOISE_MS = 15;

/** The time of one size, from the line of a child. */
interface Rung {
  readonly size: number;
  readonly value: number;
}

/** This function gives the round of a child from the other fields of its line. */
export function roundOf(extra: Readonly<Record<string, unknown>> | undefined): SlopeRound {
  const { rungs, aa } = extra ?? {};
  if (!Array.isArray(rungs) || typeof aa !== "number") throw new TypeError("The line of the child has no rungs and no A/A ratio.");
  return { run: "job", rungs: rungs as Rung[], aa };
}

/** The read of one case: its verdict, and its row in the record of the gate. */
export interface GrowthRead {
  readonly case: string;
  readonly verdict: SlopeVerdict;
  readonly row: GateRecordCase & { readonly outcome: "within" | "beyond" | "cannot decide" };
}

/**
 * This function reads the rounds of one case. The interval is the interval of the median power at the level 0.9.
 * The control has quadratic work, so its row is good only when its verdict is `beyond`. Else its row is a no read.
 */
export function readGrowth(id: string, rounds: readonly SlopeRound[]): GrowthRead {
  const verdict = slopeVerdict(rounds, { limit: GROWTH_LIMIT, interval: "median" });
  const outcome = id !== CONTROL ? verdict.outcome : verdict.outcome === "beyond" ? "within" : "cannot decide";
  // The row of the control has no value, because its power is above the limit in a good run.
  if (id === CONTROL || !Number.isFinite(verdict.slope)) return { case: id, verdict, row: { case: id, outcome } };
  return { case: id, verdict, row: { case: id, outcome, value: verdict.slope, low: verdict.low, high: verdict.high, limit: GROWTH_LIMIT, unit: "power" } };
}

/** The read of the case with a limit in milliseconds, from the times of the head and of its A/A copy. */
export function readBudget(times: readonly { readonly round: number; readonly a: number; readonly b: number }[]): ReturnType<typeof budgetVerdict> {
  const arm = (side: "a" | "b") => times.map((time) => ({ case: BUDGET, round: time.round, value: time[side] }));
  return budgetVerdict(arm("a"), arm("b"), { limit: BUDGET_MS, maxDifference: BUDGET_NOISE_MS });
}

const digits = (value: number): string => value.toFixed(2);

/** This function gives the line of a read for a person: the outcome, the power with its interval, and the median time at each size. */
export function growthLine(read: GrowthRead, rounds: readonly SlopeRound[]): string {
  const { outcome, slope, low, high, limit } = read.verdict;
  const times = (rounds[0]?.rungs ?? []).map(({ size }, at) => {
    const values = rounds.map((round) => round.rungs[at]?.value ?? Number.NaN).sort((left, right) => left - right);
    return `${String(size)}: ${(values[Math.floor(values.length / 2)] ?? Number.NaN).toFixed(3)} ms`;
  });
  return `${read.case}: ${outcome}, power ${digits(slope)} (${digits(low)} to ${digits(high)}), the limit is ${digits(limit)}. ${times.join(", ")}`;
}
