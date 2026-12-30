/**
 * The cases of the speed gate of this package: the escapes, the redaction of a log, the rank of a set of texts and the word index.
 * Each case loads the code from a checkout, so one script times the base commit and the head. The inputs have seeds, so each
 * child gets the same texts. The growth gate has the cases that need more than one size (`growth-cases.ts`).
 */
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { SpeedArm, SpeedCase } from "@mark1russell7/rigor-bench/speed-gate";
import { canonicalJson, random, sha256Hex } from "@mark1russell7/rigor-generators";

type Escape = typeof import("../src/escape.ts");
type Redact = typeof import("../src/redact.ts");
type Bm25 = typeof import("../src/bm25.ts");
type Search = typeof import("../src/search.ts");
type Index = typeof import("../src/word-index.ts");

/** This function loads a module of the package from the folder of the package. */
async function load<T>(folder: string, file: string): Promise<T> {
  return (await import(pathToFileURL(join(folder, "src", file)).href)) as T;
}

/** This function gives the arm of a call. The hash is the hash of the result, so two children of one arm must give the same result. */
const armOf = (run: () => unknown): SpeedArm => ({ run, hash: sha256Hex(canonicalJson(run())) });

const SYLLABLES = ["ba", "co", "di", "fu", "ga", "lo", "mi", "ne", "pa", "ro", "su", "ta"] as const;

/** This function gives `count` seeded texts of `length` words. A word has 1 to 4 syllables, so some words start other words. */
export function textsOf(seed: string, count: number, length: number): string[][] {
  const r = random(seed);
  const word = (): string => Array.from({ length: r.int(1, 4) }, () => r.pick(SYLLABLES)).join("");
  return Array.from({ length: count }, () => Array.from({ length }, word));
}

/** A password for the case of the known secrets. It is not a real one. */
const KNOWN = "correct horse/battery";

/** This function gives the lines of a log. Each tenth line has a token, which the function builds from parts, or a known secret. */
export function logOf(count: number): string[] {
  const body = "A1b2C3d4E5f6".repeat(3);
  const secrets = [`token ${["ghp", body].join("_")}`, `Authorization: Bearer ${body}`, `user:${KNOWN}`, `q=${encodeURIComponent(KNOWN)}`];
  return textsOf("text/speed/log", count, 12).map((words, at) => `${words.join(" ")}${at % 10 === 0 ? ` ${secrets[(at / 10) % secrets.length] ?? ""}` : ""}`);
}

/**
 * This function gives `count` lines for the escapes. Each third line has a tag, a link or a pattern, so it has characters to escape.
 * The other lines have none, as most of the texts of a page.
 */
export function markupOf(count: number): string[] {
  const marked = ['<a href="/x?a=1&b=2">it\'s *new*</a>', "| [a_b](c) | `d` |", "(a|b)+[^c]{2}\\.$"];
  return textsOf("text/speed/markup", count, 8).map((words, at) => (at % 3 === 0 ? `${words.join(" ")} ${marked[(at / 3) % marked.length] ?? ""}` : words.join(" ")));
}

/** This function gives the case of one escape: each of 1000 lines, one call for each line. */
const escapeCase =
  (name: "escapeHtml" | "escapeAttribute" | "escapeRegExp" | "escapeMarkdown"): SpeedCase =>
  async (folder) => {
    const escape = (await load<Escape>(folder, "escape.ts"))[name];
    const lines = markupOf(1000);
    return armOf(() => lines.map((line) => escape(line)));
  };

/** The cases by id. Each case takes the folder of the package, so the test of the cases stays in that folder. */
export const PACKAGE_CASES: Readonly<Record<string, SpeedCase>> = {
  "escape 1000 lines for HTML": escapeCase("escapeHtml"),
  "escape 1000 lines for an attribute": escapeCase("escapeAttribute"),
  "escape 1000 lines for a pattern": escapeCase("escapeRegExp"),
  "escape 1000 lines for Markdown": escapeCase("escapeMarkdown"),
  "redact the token shapes of 500 lines": async (folder) => {
    const { redactSecretShapes } = await load<Redact>(folder, "redact.ts");
    const lines = logOf(500);
    return armOf(() => lines.map((line) => redactSecretShapes(line)));
  },
  "redact the token shapes of one text of 5000 lines": async (folder) => {
    const { redactSecretShapes } = await load<Redact>(folder, "redact.ts");
    const text = logOf(5000).join("\n");
    return armOf(() => redactSecretShapes(text));
  },
  "redact the token shapes and the context shapes of 500 lines": async (folder) => {
    // A base commit before 0.1.0 has no list of the two together.
    const { CONTEXT_SHAPES, redactSecretShapes, SECRET_SHAPES } = await load<Redact>(folder, "redact.ts");
    const shapes = [...SECRET_SHAPES, ...CONTEXT_SHAPES];
    const lines = logOf(500);
    return armOf(() => lines.map((line) => redactSecretShapes(line, { shapes })));
  },
  "redact the context shapes of 500 lines": async (folder) => {
    const { CONTEXT_SHAPES, redactSecretShapes } = await load<Redact>(folder, "redact.ts");
    const lines = logOf(500);
    return armOf(() => lines.map((line) => redactSecretShapes(line, { shapes: CONTEXT_SHAPES })));
  },
  "redact two known secrets in 500 lines": async (folder) => {
    const { redactSecrets } = await load<Redact>(folder, "redact.ts");
    const lines = logOf(500);
    return armOf(() => lines.map((line) => redactSecrets(line, [KNOWN, { user: "user", password: "other" }])));
  },
  "rank 1000 texts with synonyms and starts of words": async (folder) => {
    const { bm25Index, bm25RankTerms } = await load<Bm25>(folder, "bm25.ts");
    const index = bm25Index(textsOf("text/speed/rank", 1000, 30));
    const terms = [[{ word: "ba" }, { word: "bacodi", weight: 0.5 }], [{ word: "gami" }, { word: "lone", weight: 0.5 }], [{ word: "sut" }]];
    return armOf(() => bm25RankTerms(index, terms, { prefix: { min: 2 } }));
  },
  "rank 1000 texts by the weights of their words": async (folder) => {
    const { rankDocuments } = await load<Search>(folder, "search.ts");
    const texts = textsOf("text/speed/rank", 1000, 30);
    return armOf(() => rankDocuments(texts, ["ba", "gami", "lone", "sutane"], "smooth"));
  },
  "put 1000 texts into a word index": async (folder) => {
    const { WordIndex, wordCounts } = await load<Index>(folder, "word-index.ts");
    const counts = textsOf("text/speed/index", 1000, 30).map((words) => wordCounts([{ text: words.join(" "), weight: 1 }]));
    return armOf(() => {
      const index = new WordIndex();
      for (const [at, words] of counts.entries()) index.set(String(at), "all", words);
      return [index.size, index.words];
    });
  },
  "search a word index of 1000 texts, also with typos": async (folder) => {
    const { WordIndex, searchTerms, wordCounts } = await load<Index>(folder, "word-index.ts");
    const index = new WordIndex();
    for (const [at, words] of textsOf("text/speed/index", 1000, 30).entries()) index.set(String(at), "all", wordCounts([{ text: words.join(" "), weight: 1 }]));
    const terms = searchTerms("bacodi gami lone", 8);
    return armOf(() => [index.search(terms), index.search(terms, { near: true })]);
  },
};

/** The cases of the speed gate. Each one takes the root of a checkout of the repository. */
export const CASES: Readonly<Record<string, SpeedCase>> = Object.fromEntries(
  Object.entries(PACKAGE_CASES).map(([id, load]): [string, SpeedCase] => [id, (root) => load(join(root, "packages/text"))]),
);
