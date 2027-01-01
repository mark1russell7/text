/**
 * This script names each source of a token shape with an old date: `node scripts/secret-shape-dates.ts [--days 180] [--today 2027-01-01] [--sources <file>]`.
 * The services change their formats, so a person reads each source again. The exit code is 1 when a date is old or is not a date. A workflow
 * with a schedule can start the script. The default list of the sources is `packages/text/test/secret-shape-sources.json`.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

/** A source of a shape: its address, the fact that it tells, and the date of the last read. */
interface Source {
  readonly url: string;
  readonly tells: string;
  readonly read: string;
}

const DAY = 86_400_000;

const { values } = parseArgs({ options: { sources: { type: "string" }, days: { type: "string", default: "180" }, today: { type: "string", default: new Date().toISOString().slice(0, 10) } } });
const [days, today] = [Number(values.days), Date.parse(values.today)];
if (!Number.isInteger(days) || days < 0 || Number.isNaN(today)) throw new RangeError("Give --days as a whole number and --today as a date, for example 2027-01-01.");

const sources = JSON.parse(readFileSync(values.sources ?? new URL("../packages/text/test/secret-shape-sources.json", import.meta.url), "utf8")) as Readonly<Record<string, readonly Source[]>>;
// A date that is not valid gives NaN. No comparison with NaN is true, so the filter keeps each source that is not surely new.
const old = Object.entries(sources).flatMap(([shape, list]) => list.filter((source) => !(today - Date.parse(source.read) <= days * DAY)).map((source) => `${shape}: read ${source.url} again. The last read was on ${source.read}, for ${source.tells}.`));

process.stdout.write(old.length === 0 ? `Each source of a shape has a read in the last ${String(days)} days.\n` : `${old.join("\n")}\n`);
process.exitCode = old.length === 0 ? 0 : 1;
