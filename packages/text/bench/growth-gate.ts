/**
 * The growth gate of the package: `node packages/text/bench/growth-gate.ts --base <commit> --dir <new folder>`, from the root
 * of the repository. The speed gate also starts it. The time of each case grows with a power of at most 1.2 over four sizes.
 * One quote in 800 KB also takes at most 50 ms.
 *
 * Each run also reads a control with quadratic work, and the gate must read it above the limit. Else the run is a no read.
 * It also times the code of the base commit and prints its powers. They decide nothing: they show what the base commit does.
 * Start the gate in CI only: a time from a shared computer tells nothing.
 */
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { budgetRecordCases, gateLine, gateOf, gateRecord, gateRunPlace, jobModels, type SlopeRound, writeGateLine, writeGateRecord, writeGateVerdict } from "@mark1russell7/rigor-bench";
import { checkoutArm, freshRun } from "@mark1russell7/rigor-bench/fresh";
import { BUDGET, GROWTH_CASES } from "./growth-cases.ts";
import { growthLine, type GrowthRead, readBudget, readGrowth, roundOf } from "./growth-read.ts";

const TITLE = "The growth of the time with the length of the text";
/** With 8 rounds, the interval of the median at the level 0.9 leaves out the lowest value and the highest value. */
const ROUNDS = 8;

const print = (line: string): void => void process.stdout.write(`${line}\n`);

/** This function starts the growth gate and gives the exit code: 0 for a pass, and 1 for a block or a no read. */
export async function growthGate(options: { readonly base: string; readonly dir: string }): Promise<number> {
  const command = [process.execPath, fileURLToPath(new URL("growth-child.ts", import.meta.url))];
  const head = { id: "head", command };
  const shared = { order: "arms", timeoutMs: 120_000 } as const;
  const ids = Object.keys(GROWTH_CASES);

  // The code of the package has no dependency, so the checkout of the base commit needs no install.
  const base = await checkoutArm({ id: "base", commit: options.base, dir: options.dir, command });
  let env;
  let reads: GrowthRead[];
  try {
    const run = await freshRun({ base: head, candidates: [base], cases: ids, rounds: ROUNDS, aa: false, ...shared });
    env = run.env;
    for (const skip of run.skipped) print(`${skip.case}: skipped by ${skip.arm}: ${skip.reason}`);
    const roundsOf = (id: string, side: "a" | "b"): SlopeRound[] => (run.pairs["base"] ?? []).filter((record) => record.case === id).map((record) => roundOf(record.fields?.[side].extra));
    print(JSON.stringify({ record: "growth", rounds: Object.fromEntries(ids.map((id) => [id, { head: roundsOf(id, "a"), base: roundsOf(id, "b") }])) }));
    print(`The base commit ${options.base}. These powers decide nothing:`);
    for (const id of ids) print(`  ${growthLine(readGrowth(id, roundsOf(id, "b")), roundsOf(id, "b"))}`);
    print("The head:");
    const first = new Map(ids.map((id) => [id, roundsOf(id, "a")]));
    // A case with no outcome gets one second read with two times the rounds. A block stays a block.
    const undecided = ids.filter((id) => readGrowth(id, first.get(id) ?? []).row.outcome === "cannot decide");
    if (undecided.length > 0) {
      print(`The second read of ${undecided.join(", ")}, after a no read:`);
      const again = await freshRun({ base: head, candidates: [], cases: undecided, rounds: ROUNDS * 2, ...shared });
      for (const id of undecided) first.set(id, (again.pairs["head~aa"] ?? []).filter((record) => record.case === id).map((record) => roundOf(record.fields?.a.extra)));
    }
    reads = ids.map((id) => {
      const read = readGrowth(id, first.get(id) ?? []);
      print(`  ${growthLine(read, first.get(id) ?? [])}`);
      return read;
    });
  } finally {
    await base.remove();
  }

  const timed = await freshRun({ base: head, candidates: [], cases: [BUDGET], rounds: ROUNDS, warmUp: 1, ...shared });
  const budget = readBudget(timed.pairs["head~aa"] ?? []);
  for (const row of budget.cases) print(`  ${row.case}: ${row.outcome}, ${row.median.toFixed(1)} ms (${row.low.toFixed(1)} to ${row.high.toFixed(1)}), the limit is ${String(budget.limit)} ms`);

  const cases = [...reads.map((read) => read.row), ...budget.cases.map(({ case: id, outcome }) => ({ case: id, outcome }))];
  const { outcome, reason } = gateOf(cases);
  print(`${outcome}: ${reason}`);
  writeGateLine(gateLine(cases, { title: TITLE, enforced: true, reason, models: jobModels([env]) }), { log: print, summary: process.env["GITHUB_STEP_SUMMARY"] });
  writeGateVerdict(outcome, process.env["GATE_VERDICT_FILE"] ?? "");
  const record = gateRecord({ gate: "text-growth", title: TITLE, enforced: true, at: new Date(), env, ...gateRunPlace(process.env), cases: [...reads.map((read) => read.row), ...budgetRecordCases(budget, "ms")] });
  writeGateRecord(record, process.env["GATE_RECORD_DIR"] ?? "");
  return outcome === "pass" ? 0 : 1;
}

if (process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const { base, dir } = parseArgs({ options: { base: { type: "string" }, dir: { type: "string" } }, strict: true }).values;
  if (!base || !dir) throw new RangeError("give --base <commit> and --dir <new folder>");
  process.exitCode = await growthGate({ base, dir });
}
