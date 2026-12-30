/**
 * The speed gate of the package: `node packages/text/bench/speed-gate.ts --base <commit> --dir <new folder>`, from the root of the
 * repository. In each case, the head takes at most 1.5 times the time of the base commit. This limit is the default of the shared harness.
 *
 * Each run also times a base that is 2 times slower, and the gate must read it as a block. Then the growth gate starts
 * (`growth-gate.ts`), with a new folder next to `--dir`. A run with `--case` or `--help` does not start it. Run the gate in
 * CI only: a time from a shared computer tells nothing.
 */
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { speedGateCli } from "@mark1russell7/rigor-bench/speed-gate";
import { growthGate } from "./growth-gate.ts";
import { CASES } from "./speed-cases.ts";

const argv = process.argv.slice(2);
const speed = await speedGateCli(argv, {
  gate: "text-speed",
  title: "The speed of the escapes, of the redaction, of the rank and of the word index",
  cases: Object.keys(CASES),
  command: [process.execPath, fileURLToPath(new URL("speed-child.ts", import.meta.url))],
});
const { base, dir, case: ids, help } = parseArgs({
  args: argv,
  options: { base: { type: "string" }, dir: { type: "string" }, case: { type: "string", multiple: true }, help: { type: "boolean" } },
  strict: false,
}).values;
const isFull = typeof base === "string" && typeof dir === "string" && ids === undefined && help === undefined;
// The two gates start in each run, so a block of the first one does not hide the result of the second one.
process.exitCode = Math.max(speed, isFull ? await growthGate({ base, dir: `${dir}-growth` }) : 0);
