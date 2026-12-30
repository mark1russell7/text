/**
 * The child of the growth gate: it times one case of the checkout in its working folder at each size, and prints one JSON
 * line. The field `rungs` has the time of each size. The field `aa` is the ratio of two reads of the same size.
 */
import { join } from "node:path";
import { parseArgs } from "node:util";
import { timeArm } from "@mark1russell7/rigor-bench";
import { canonicalJson, sha256Hex } from "@mark1russell7/rigor-generators";
import { BUDGET, BUDGET_SIZE, GROWTH_CASES, type GrowthWork } from "./growth-cases.ts";

const TARGET_MS = 5;

/** This function gives the median time of one call of the work, in milliseconds. */
async function timeOf(work: GrowthWork): Promise<number> {
  const first = work();
  if (!(first instanceof Promise)) return timeArm(work, { samples: 3, targetMs: TARGET_MS, warmMs: 60 }).ms;
  // `timeArm` does not wait for a promise, so this loop does the same steps for the work of an async function.
  await first;
  const sample = async (calls: number): Promise<number> => {
    const start = performance.now();
    for (let call = 0; call < calls; call++) await work();
    return performance.now() - start;
  };
  let calls = 1;
  for (const until = performance.now() + 60; performance.now() < until || (await sample(calls)) < TARGET_MS; ) if ((await sample(calls)) < TARGET_MS) calls *= 2;
  const times = [await sample(calls), await sample(calls), await sample(calls)].sort((left, right) => left - right);
  return (times[1] ?? Number.NaN) / calls;
}

const id = parseArgs({ options: { case: { type: "string" } }, strict: true }).values.case ?? "";
const found = id === BUDGET ? GROWTH_CASES["findPassage of a quote at the end of a source"] : GROWTH_CASES[id];
if (found === undefined) throw new RangeError(`--case is one of ${[...Object.keys(GROWTH_CASES), BUDGET].join(", ")}, not ${JSON.stringify(id)}.`);
const workOf = await found.load(join(process.cwd(), "packages/text"));

if (id === BUDGET) {
  const work = workOf(BUDGET_SIZE);
  process.stdout.write(`${JSON.stringify({ ms: await timeOf(work), hash: sha256Hex(canonicalJson(work())) })}\n`);
} else {
  const works = found.sizes.map((size) => ({ size, work: workOf(size) }));
  // Each work goes one time before the first read, so the code of the smallest size is not cold.
  const results: unknown[] = [];
  for (const { work } of works) results.push(await work());
  const rungs: { size: number; value: number }[] = [];
  for (const { size, work } of works) rungs.push({ size, value: await timeOf(work) });
  // Four reads of the third size in the order A B B A, so a slow change of the computer does not move their ratio.
  const same = works[2]?.work ?? ((): void => {});
  const reads = [await timeOf(same), await timeOf(same), await timeOf(same), await timeOf(same)] as const;
  const aa = (reads[1] + reads[2]) / (reads[0] + reads[3]);
  process.stdout.write(`${JSON.stringify({ ms: rungs.at(-1)?.value, hash: sha256Hex(canonicalJson(results)), rungs, aa })}\n`);
}
