/**
 * The cases of the growth gate: each one gives the work of one function on a text of a size. The gate times each case at
 * four sizes and fits the power of the growth. The speed gate has one size for each case, so it cannot see a growth.
 * Each case loads the code from the folder of a package, so one script reads the base commit and the head.
 */
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { textsOf } from "./speed-cases.ts";

type Passage = typeof import("../src/passage.ts");
type Redact = typeof import("../src/redact.ts");
type Length = typeof import("../src/length.ts");
type Lines = typeof import("../src/lines.ts");
type Search = typeof import("../src/search.ts");
type Memo = typeof import("../src/memo.ts");
type Typo = typeof import("../src/typo.ts");
type Links = typeof import("../src/links.ts");

/** The work of a case at one size. A result that is a promise makes the child wait for it. */
export type GrowthWork = () => unknown;

/** A case of the growth gate: its four sizes, and the function that loads the code and gives the work of a size. */
export interface GrowthCase {
  readonly sizes: readonly [number, number, number, number];
  readonly load: (folder: string) => Promise<(size: number) => GrowthWork>;
}

/** This function loads a module of the package from the folder of the package. */
async function load<T>(folder: string, file: string): Promise<T> {
  return (await import(pathToFileURL(join(folder, "src", file)).href)) as T;
}

/** This function gives four sizes: `least`, and three more that are each two times the size before. */
const doubled = (least: number): readonly [number, number, number, number] => [least, least * 2, least * 4, least * 8];

/** The last sentence of each source. The search finds it only at the end, so it reads the full text. */
export const QUOTE = "The \u201Clast\u201D sentence isn\u2019t in the rest of the source.";

/** This function gives a source of `size` characters with sentences, curly quote marks and line breaks. `QUOTE` is at its end. */
export function sourceOf(size: number): string {
  const words = textsOf("text/growth/source", 1, 2000)[0] ?? [];
  const page = words.map((word, at) => (at % 97 === 0 ? `\u201C${word}\u201D.\n` : at % 31 === 0 ? `${word}\u2019s ` : `${word} `)).join("");
  const body = Math.max(0, size - QUOTE.length - 1);
  return `${page.repeat(Math.ceil(body / page.length)).slice(0, body)} ${QUOTE}`;
}

/** This function gives the bytes of one line of `size` characters in chunks of 64 bytes. */
function chunksOf(size: number): Uint8Array[] {
  const bytes = new TextEncoder().encode("a".repeat(size));
  return Array.from({ length: Math.ceil(size / 64) }, (_, at) => bytes.subarray(at * 64, (at + 1) * 64));
}

/** The name of the case with quadratic work. Its verdict must be a block. Else the run cannot see a growth. */
export const CONTROL = "control: quadratic work";

/** The cases of the growth gate by name. */
export const GROWTH_CASES: Readonly<Record<string, GrowthCase>> = {
  "passageKey of a source": {
    sizes: doubled(25_000),
    load: async (folder) => {
      const { passageKey } = await load<Passage>(folder, "passage.ts");
      return (size) => {
        const text = sourceOf(size);
        return () => passageKey(text).length;
      };
    },
  },
  "findPassage of a quote at the end of a source": {
    sizes: doubled(25_000),
    load: async (folder) => {
      const { findPassage } = await load<Passage>(folder, "passage.ts");
      return (size) => {
        const text = sourceOf(size);
        return () => findPassage(text, QUOTE);
      };
    },
  },
  "redactSecretShapes of a run of header names": {
    sizes: doubled(20_000),
    load: async (folder) => {
      const { CONTEXT_SHAPES, redactSecretShapes } = await load<Redact>(folder, "redact.ts");
      return (size) => {
        const text = "cookie:".repeat(Math.ceil(size / 7));
        return () => redactSecretShapes(text, { shapes: CONTEXT_SHAPES }).length;
      };
    },
  },
  "redactSecretShapes of a run of letters and plus signs": {
    sizes: doubled(2500),
    load: async (folder) => {
      const { CONTEXT_SHAPES, redactSecretShapes } = await load<Redact>(folder, "redact.ts");
      return (size) => {
        const text = "a+".repeat(size / 2);
        return () => redactSecretShapes(text, { shapes: CONTEXT_SHAPES }).length;
      };
    },
  },
  "truncate at a word after a run of punctuation": {
    sizes: doubled(2500),
    load: async (folder) => {
      const { truncate } = await load<Length>(folder, "length.ts");
      return (size) => {
        const text = `${"!".repeat(size)}a b c d`;
        return () => truncate(text, size + 4, { boundary: "word" }).length;
      };
    },
  },
  "textLines of one line in small chunks": {
    sizes: doubled(25_000),
    load: async (folder) => {
      const { textLines } = await load<Lines>(folder, "lines.ts");
      return (size) => {
        const chunks = chunksOf(size);
        return async () => {
          let length = 0;
          for await (const line of textLines(chunks)) length += line.length;
          return length;
        };
      };
    },
  },
  "wordSearch of a query that grows with the text": {
    sizes: doubled(2500),
    load: async (folder) => {
      const { wordSearch } = await load<Search>(folder, "search.ts");
      return (size) => {
        // The words of the query are at the start of the text, so the search of one word does not grow.
        const text = `alpha beta gamma delta ${sourceOf(size)}`;
        const query = "alpha beta gamma delta ".repeat(size / 200);
        return () => wordSearch(query)(text);
      };
    },
  },
  "textMemo with a new text for each call of a full memo": {
    sizes: doubled(1000),
    load: async (folder) => {
      const { textMemo } = await load<Memo>(folder, "memo.ts");
      return (size) => {
        // The memos of each size keep `held` texts together, and the calls take turns between them. Thus each size uses the same
        // memory. With one memo for each size, the small memo is in the first cache of the processor and the large one is not,
        // and the gate reads that step as a growth.
        const held = 8000;
        const memos = Array.from({ length: held / size }, () => textMemo((text) => text.length, { max: size }));
        // Three sets of texts, one after the other: the memos keep one set, so no call finds its text. Each text has five characters.
        const texts = ["a", "b", "c"].flatMap((set) => Array.from({ length: held }, (_, at) => `${set}${String(at).padStart(4, "0")}`));
        let next = 0;
        const read = (calls: number): number => {
          let sum = 0;
          for (let call = 0; call < calls; call++) {
            sum += memos[next % memos.length]?.(texts[next] ?? "") ?? 0;
            next = (next + 1) % texts.length;
          }
          return sum;
        };
        // The memos are full before the first time. Each work then has a count of new texts in proportion to the size.
        read(held);
        return () => read(3 * size);
      };
    },
  },
  "editDistance of two long texts with a limit": {
    sizes: doubled(500),
    load: async (folder) => {
      const { editDistance } = await load<Typo>(folder, "typo.ts");
      return (size) => {
        const text = sourceOf(size);
        const [left, right] = [`x${text}x`, `y${text}y`];
        return () => editDistance(left, right, 8);
      };
    },
  },
  "textLinks of a link with a run of closing brackets": {
    sizes: doubled(25_000),
    load: async (folder) => {
      const { textLinks } = await load<Links>(folder, "links.ts");
      return (size) => {
        const text = `https://example.com/a${")".repeat(size)}`;
        return () => textLinks(text).length;
      };
    },
  },
  [CONTROL]: {
    sizes: doubled(500),
    load: () =>
      Promise.resolve((size) => () => {
        let sum = 0;
        for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) sum = (sum + i * j) % 1_000_003;
        return sum;
      }),
  },
};

/** The name of the case with a limit in milliseconds: one quote in a source of 800,000 characters. */
export const BUDGET = "findPassage of one quote in 800 KB";
/** The size and the limit of `BUDGET`. */
export const BUDGET_SIZE = 800_000;
export const BUDGET_MS = 50;
