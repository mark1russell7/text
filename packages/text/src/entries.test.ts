import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LOG_SHAPES } from "./redact.ts";

/** The field `exports` is the one list of the entries. These tests hold each other list to it. */
const read = (file: string): string => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

const manifest = JSON.parse(read("package.json")) as {
  readonly version: string;
  readonly description: string;
  readonly exports: Readonly<Record<string, string>>;
  readonly publishConfig: { readonly exports: Readonly<Record<string, unknown>> };
};
const entries = Object.entries(manifest.exports).filter(([, file]) => file.endsWith(".ts"));
const readme = read("README.md");

/** This function gives the anchor that GitHub makes from a heading. */
const anchorOf = (heading: string): string => heading.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replaceAll(" ", "-");

describe("the lists of the entries", () => {
  it("publishes each entry from the file of the build with its name", () => {
    const published = Object.fromEntries(
      entries.map(([entry, file]) => {
        const built = file.replace("./src/", "./build/").replace(/\.ts$/, "");
        return [entry, { types: `${built}.d.ts`, default: `${built}.js` }];
      }),
    );
    expect(manifest.publishConfig.exports).toEqual({ ...published, "./package.json": "./package.json" });
  });

  it("has a row in the README for each entry, with a link to a section that exists", () => {
    const anchors = new Set([...readme.matchAll(/^#+ (.+)$/gm)].map(([, heading]) => anchorOf(heading!)));
    const rows = [...readme.matchAll(/^\| \[`(\.[^`]*)`\]\(#([^)]+)\) \| \S.* \|$/gm)].map(([, entry, anchor]) => [entry, anchors.has(anchor!)]);
    expect(rows).toEqual(entries.map(([entry]) => [entry, true]));
  });

  it("has a row in the README for each shape of a secret", () => {
    const rows = [...readme.matchAll(/^\| (`[^|]*`) \| /gm)].flatMap(([, cell]) => [...cell!.matchAll(/`([^`]+)`/g)].map(([, id]) => id));
    for (const { id } of LOG_SHAPES) expect(rows).toContain(id);
  });

  it("has one sentence as the description of the package", () => {
    expect(manifest.description).toMatch(/^[^.]{20,200}\.$/);
  });

  it("has a section in the changelog for the version of the package and for each version before 0.1.0", () => {
    const sections = [...read("CHANGELOG.md").matchAll(/^## (\S+)$/gm)].map(([, version]) => version!);
    expect(sections).toContain(manifest.version);
    // The registry has no version 0.0.22
    const early = Array.from({ length: 52 }, (_, at) => `0.0.${52 - at}`).filter((version) => version !== "0.0.22");
    expect(sections.filter((version) => version.startsWith("0.0."))).toEqual(early);
  });
});
