import { defineConfig } from "tsdown";

// The build of the package for npm: an ES module for each entry and its declarations in build/. The workspace uses the source.
export default defineConfig({
  entry: ["src/index.ts", "src/redact.ts", "src/length.ts", "src/parts.ts", "src/order.ts", "src/html.ts", "src/references.ts", "src/plain-text.ts", "src/english.ts", "src/search.ts", "src/typo.ts", "src/english-search.ts", "src/bm25.ts", "src/word-index.ts", "src/word-pairs.ts", "src/vector.ts", "src/passage.ts", "src/shell.ts", "src/space.ts", "src/class-names.ts", "src/join.ts", "src/css.ts", "src/links.ts", "src/base64.ts", "src/template.ts", "src/lines.ts", "src/print.ts", "src/chain.ts", "src/case.ts", "src/slug.ts", "src/memo.ts", "src/plural.ts", "src/unicode.ts"],
  outDir: "build",
  format: "esm",
  platform: "neutral",
  sourcemap: true,
  publint: true,
});
