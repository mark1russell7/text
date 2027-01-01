import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import sources from "../test/secret-shape-sources.json" with { type: "json" };

const SCRIPT = fileURLToPath(new URL("../../../scripts/secret-shape-dates.ts", import.meta.url));

/** This function starts the script, and gives its exit code and its output. Older versions of Node.js need the option for types. */
function start(...args: string[]): { readonly code: number | null; readonly out: string; readonly err: string } {
  const { status, stdout, stderr } = spawnSync(process.execPath, ["--experimental-strip-types", SCRIPT, ...args], { encoding: "utf8" });
  return { code: status, out: stdout, err: stderr };
}

describe("the script of the dates of the token shapes", () => {
  it("names each shape when each date is old, and no shape on the day of the last read", () => {
    const old = start("--today", "2100-01-01");
    expect(old.code).toBe(1);
    for (const shape of Object.keys(sources)) expect(old.out).toContain(`${shape}: read https://`);
    const last = Object.values(sources)
      .flatMap((rows) => rows.map((row) => row.read))
      .sort()
      .at(-1)!;
    expect(start("--today", last, "--days", "400")).toMatchObject({ code: 0 });
  });

  it("names a source with a date that is not a day, and refuses options that are not valid", () => {
    const folder = mkdtempSync(join(tmpdir(), "shape-dates-"));
    try {
      const file = join(folder, "sources.json");
      writeFileSync(file, JSON.stringify({ a: [{ url: "https://example.com/a", tells: "a", read: "2026-13-01" }], b: [{ url: "https://example.com/b", tells: "b", read: "2027-01-01" }] }));
      const { code, out } = start("--sources", file, "--today", "2027-01-02");
      expect(code).toBe(1);
      expect(out).toContain("https://example.com/a");
      expect(out).not.toContain("https://example.com/b");
    } finally {
      rmSync(folder, { recursive: true });
    }
    expect(start("--today", "soon").err).toContain("RangeError");
    expect(start("--days", "-1x").code).not.toBe(0);
  });
});
