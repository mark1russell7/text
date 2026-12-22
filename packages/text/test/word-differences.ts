/**
 * The committed lists of the differences between the copies of `word-copies.json` and the entry `./english`.
 *
 * A copy that is not in a list gives the output of its home function on each input of the test. A copy in a list gives
 * `to(home)` on each input where `when(input)` is true. The test also finds at least one input where the copy and the home
 * give different output, so no entry is out of date.
 */

/** One difference: its reason, and the relation between the output of the copy and the output of the home. */
export interface WordDifference<Input> {
  /** The ids of the copies (`repo/path:line`) that have this difference. */
  readonly copies: readonly string[];
  /** The difference and its reason, in plain words. */
  readonly reason: string;
  /** The output of the copy, from the output of the home. The default is the same output. */
  readonly to?: (home: string) => string;
  /** The inputs where the relation holds. */
  readonly when: (input: Input) => boolean;
}

/** The differences of the copies of `countOf`. The input is the count. */
export const countDifferences: readonly WordDifference<number>[] = [
  {
    copies: ["AsyncBrowserContext/site/src/lib/format.ts:60", "lag/packages/site/src/lib/format.ts:92"],
    reason: "The copy gives a whole number: `1.5` gives `2 tests`. The home keeps at most three decimal places.",
    when: Number.isInteger,
  },
  {
    copies: [
      "AsyncBrowserContext/tools/ste-lint/src/format.ts:38",
      "client/packages/compiler/src/explain.ts:94",
      "client/packages/site/src/components/PackageChart.tsx:17",
      "client/packages/site/src/lib/status-board.ts:83",
      "client/packages/site/src/pages/Releases.tsx:35",
      "coeval/packages/core/src/formula.ts:308",
      "coeval/packages/site/src/components/EffectsDiagram.tsx:45",
      "coeval/packages/workflow-github/src/builder/WorkflowBuilder.tsx:1117",
      "headroom/packages/daemon/src/job-key.ts:422",
      "headroom/packages/daemon/src/peaks-cli.ts:28",
      "headroom/packages/site/src/main.ts:20",
      "lag/packages/site/src/playground/timeline/draw.ts:748",
      "rigor/packages/bench/src/gate-line.ts:287",
      "rigor/packages/site/src/fault-demo.ts:255",
      "splay/site/src/dom-viewers.ts:39",
      "splay/src/shapes.ts:372",
      "sqlite/packages/site/src/copies.ts:136",
      "template/packages/site-pages/src/render/html.ts:77",
    ],
    reason: "The copy gives no digit groups: `1024` gives `1024 sites`, and the home gives `1,024 sites`. The copy also gives each decimal place of a count.",
    to: (home) => home.replace(/,/g, ""),
    when: Number.isInteger,
  },
];

/** The differences of the copies of `listOf`. The input is the list of the parts. */
export const listDifferences: readonly WordDifference<readonly string[]>[] = [
  {
    copies: ["client/packages/mcp/src/mapping/procedure-to-tool.ts:40"],
    reason: "The copy gives the word `nothing` for a list with no part. The home gives the empty text.",
    when: (parts) => parts.length > 0,
  },
];
