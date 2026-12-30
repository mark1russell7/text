/** The read of the growth gate: the fitted power of each case with its interval, and the time of the case with a limit. */
import { budgetVerdict, type GateRecordCase, type SlopeRound, type SlopeVerdict, slopeVerdict } from "@mark1russell7/rigor-bench";
import { BUDGET, BUDGET_MS, CONTROL } from "./growth-cases.ts";

/** The largest power that the gate permits. A linear cost has the power 1, and a quadratic cost has the power 2. */
export const GROWTH_LIMIT = 1.2;
/**
 * The largest power that a steady drift between two reads of one size can put into a result. A drift of 11 percent over the
 * sizes from 1 to 8 gives this power, because 8 to the power 0.05 is 1.11.
 */
export const DRIFT_POWER = 0.05;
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

/** This function gives the steady drift of the rounds as a power over the sizes from 1 to 8: the median of the A/A ratios on a log scale. */
export function driftOf(rounds: readonly SlopeRound[]): number {
  const logs = rounds.map((round) => Math.log(round.aa)).sort((left, right) => left - right);
  const middle = ((logs[(logs.length - 1) >> 1] ?? Number.NaN) + (logs[logs.length >> 1] ?? Number.NaN)) / 2;
  return Math.abs(middle) / Math.log(8);
}

/**
 * This function reads the rounds of one case. The interval is the interval of the median power at the level 0.9.
 *
 * The two sides of an A/A ratio have the same code, so their names are free. The names change places in each second round, and
 * a small steady drift between the reads of a child then goes away. Without this, a drift of 1 percent in 8 quiet rounds
 * refuses a power of 2. A drift that is larger than `DRIFT_POWER` gives a no read.
 *
 * The control has quadratic work, so its row is good only when its verdict is `beyond`. Else its row is a no read.
 */
export function readGrowth(id: string, rounds: readonly SlopeRound[]): GrowthRead {
  const turned = rounds.map((round, at) => (at % 2 === 0 ? round : { ...round, aa: 1 / round.aa }));
  const read = slopeVerdict(turned, { limit: GROWTH_LIMIT, interval: "median" });
  const verdict: SlopeVerdict = driftOf(rounds) <= DRIFT_POWER ? read : { ...read, outcome: "cannot decide", reason: "The steady drift between two reads of one size is too large." };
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

/** This function gives the line of a read for a person: the outcome, the power with its interval, and the least and the most time at each size. */
export function growthLine(read: GrowthRead, rounds: readonly SlopeRound[]): string {
  const { outcome, slope, low, high, limit } = read.verdict;
  const times = (rounds[0]?.rungs ?? []).map(({ size }, at) => {
    const values = rounds.map((round) => round.rungs[at]?.value ?? Number.NaN);
    return `${String(size)}: ${Math.min(...values).toFixed(3)} to ${Math.max(...values).toFixed(3)} ms`;
  });
  return `${read.case}: ${outcome}, power ${digits(slope)} (${digits(low)} to ${digits(high)}), the limit is ${digits(limit)}. ${times.join(", ")}`;
}
