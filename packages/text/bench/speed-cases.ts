/**
 * The cases of the speed gate of this package: the redaction of a log and the rank of a set of texts. Each case loads the code from a
 * checkout, so one script times the base commit and the head. The inputs have seeds, so each child gets the same texts.
 */
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { SpeedArm, SpeedCase } from "@mark1russell7/rigor-bench/speed-gate";
import { canonicalJson, random, sha256Hex } from "@mark1russell7/rigor-generators";

type Redact = typeof import("../src/redact.ts");
type Bm25 = typeof import("../src/bm25.ts");
type Search = typeof import("../src/search.ts");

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

/** The cases by id. Each case takes the folder of the package, so the test of the cases stays in that folder. */
export const PACKAGE_CASES: Readonly<Record<string, SpeedCase>> = {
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
};

/** The cases of the speed gate. Each one takes the root of a checkout of the repository. */
export const CASES: Readonly<Record<string, SpeedCase>> = Object.fromEntries(
  Object.entries(PACKAGE_CASES).map(([id, load]): [string, SpeedCase] => [id, (root) => load(join(root, "packages/text"))]),
);
