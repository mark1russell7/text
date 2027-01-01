import { readFileSync } from "node:fs";
import { defineConfig } from "tsdown";

/** The field `exports` of `package.json`: the one list of the entries. `src/entries.test.ts` compares the other lists with it. */
const { exports } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { readonly exports: Readonly<Record<string, string>> };

// The build of the package for npm: an ES module for each entry and its declarations in build/. The workspace uses the source.
export default defineConfig({
  entry: Object.values(exports).filter((file) => file.endsWith(".ts")),
  outDir: "build",
  format: "esm",
  platform: "neutral",
  sourcemap: true,
  publint: true,
});
