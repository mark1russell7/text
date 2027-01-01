import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { buildSync } from "esbuild";
import { describe, expect, it } from "vitest";

// The limit of the root entry is the prediction of the first version, made before the code. A change of the limit
// needs a new prediction. The limit of the entry `./redact` was 800 bytes. Its first version has 705 bytes. Version 0.0.8
// adds the shapes of tokens and the walk of a value, and the entry has 1692 bytes. That measure came after the code, with
// no prediction before it. So the limit of `./redact` is 1900 bytes, the measure and 12 %. The limit of
// the entry `./length` is 850 bytes. Its first version has 721 bytes. The limit of the entry `./parts` is 450 bytes,
// predicted before the code. Its first version has 326 bytes. Version 0.0.9 first added the two orders of texts to the
// root entry, with the prediction of 650 bytes or fewer. The prediction failed: the root entry had 867 bytes in CI. So the
// orders went to the entry `./order`, and the root entry did not change. The limit of `./order` is 400 bytes, predicted
// before its first measure. The limit of the entry `./html` is 1100 bytes, predicted before its first measure. Version
// 0.0.11 puts the list join in the entry `./english`, because the root entry has 663 of its 700 bytes. The limit of
// `./english` is 300 bytes, predicted before its first measure. Version 0.0.12 adds
// the shapes of a secret by its context to `./redact`. The prediction before the code: at most 2400 bytes. Version 0.0.14
// puts the ranked search with TF-IDF in the entry `./search`, because the root entry has 663 of its 700 bytes. The limit of
// `./search` is 900 bytes, predicted before its first measure. Version 0.0.16 first added `decodeReferences` and the
// table of the named character references to `./html`, with the prediction of 9000 bytes or fewer. The prediction failed:
// the entry had 9425 bytes in CI. So the decoder went to the entry `./references`, and the limit of `./html` stays at
// 1100 bytes. The limit of `./references` is 9000 bytes, predicted from that measure and before its first measure.
// Version 0.0.17 first added `escapeShell` to the root entry. The root entry had 784 bytes in CI, more than its 700 bytes.
// So `escapeShell` went to the entry `./shell`, and the root entry did not change. The limit of `./shell` is 250 bytes,
// predicted before its first measure. Version 0.0.18 first added the passage search to `./search`. The entry had 1128
// bytes in CI, more than its 900 bytes. So the passage search went to the entry `./passage`, and `./search` did not change.
// The limit of `./passage` is 600 bytes, predicted before its first measure. Version 0.0.19 adds the entry `./print`. It
// bundles the shapes of `./redact`, the padding of `./length` and `errorMessage`. Its limit is 3800 bytes, predicted before
// its first measure. Version 0.0.20 first added `plainText` to `./references`. The entry had 9456 bytes in CI, more than its
// 9000 bytes, because it then bundled `scanHtml`. So `plainText` went to the entry `./plain-text`, and `./references` did not
// change. The limit of `./plain-text` is 9600 bytes, predicted from that measure and before its first measure. Version 0.0.23
// adds the entry `./bm25`, the ranked search BM25 with its index as plain data. It imports no other entry. Its limit is 700
// bytes, predicted before its first measure. Version 0.0.25 adds the entry `./space`, the fold of white space. It imports
// no other entry. Its limit is 150 bytes, predicted before its first measure. Version 0.0.26 adds the entry
// `./english-search`, the English stop list and the S stemmer. It imports no other entry. Its limit is 450 bytes, predicted
// before its first measure.
// Version 0.0.28 first added `errorChain` to the root entry. The root entry had 964 bytes in CI, more than its 700 bytes.
// So `errorChain` went to the entry `./chain`, and the root entry did not change. The entry `./chain` imports `errorMessage`.
// Its limit is 650 bytes, predicted before its first measure.
// Version 0.0.31 adds `agoOf` to the entry `./english`. This time the measure came before a prediction: the entry had
// 377 bytes in CI, more than its 300 bytes. The words of an age are English word forms, so they stay in `./english`. Its
// new limit is 400 bytes, the measure and a margin of 23 bytes. Version 0.0.32 adds `durationOf` to `./english`. A first
// version with a table of units had 560 bytes in CI. The second version has no table, with the prediction of 480 bytes
// or fewer. The prediction failed: the entry had 490 bytes. So the limit is 515 bytes, the measure and a margin of 25 bytes.
// Version 0.0.33 adds the entry `./class-names`, the join of class names. It imports no other entry. Its limit is 250
// bytes, predicted before its first measure.
// Version 0.0.34 first added the typo search to `./search`. The entry had 1435 bytes in CI, more than its 900 bytes.
// So the typo search went to the entry `./typo`, and `./search` did not change. The entry `./typo` imports `searchKey`
// and `searchWords`. Its limit is 1000 bytes, predicted before its first measure.
// Version 0.0.35 adds the entry `./links`, the web links of a plain text. It imports no other entry. Its limit is 400
// bytes, predicted before its first measure.
// Version 0.0.36 adds `splitPassages` to `./passage`. The entry had 1035 bytes in CI, more than its 600 bytes. The split
// makes the passages that a passage search reads, and the map of homes names `./passage` for it. So it stays, and the
// new limit is 1100 bytes, the measure and a margin of 65 bytes.
// Version 0.0.47 adds the entry `./template`, the fill of the variables of a template. It imports no other entry. Its
// limit is 400 bytes, predicted before its first measure. Its first measure is 390 bytes.
// Version 0.0.37 adds `redactHomeFolders` and `findHomeFolders` to `./redact`. The entry had 2788 bytes in CI, more than
// its 2400 bytes. The map of homes names `./redact` for the redaction of a text. So they stay, and the new limit is 2850
// bytes, the measure and a margin of 62 bytes.
// Version 0.0.39 adds the entry `./word-index`, a word index that changes one document at a time, with the marks and the
// snippet of a hit. It imports `./bm25`, `./search` and `./typo`. Its limit is 3000 bytes, predicted before its first measure.
// The field `anchors` of each shape of `./redact` (the fixed texts of a shape) gave the entry 2901 bytes in CI, more than
// its 2850 bytes. A consumer filters a text by the anchors before the patterns run. So they stay, and the new limit is
// 2960 bytes, the measure and a margin of 59 bytes.
// The entry `./base64` is the strict codec of base64 and base64url. It imports no other entry. Its limit is 400 bytes,
// predicted before its first measure.
// The entry `./case` has the words of a name and its cases. It imports no other entry. Its limit is 450 bytes, predicted
// before its first measure. The entry `./plural` has the plural form of a noun with its list of irregular nouns. The entry
// `./english` has 490 of its 515 bytes, so `pluralOf` is not in it. The limit of `./plural` is 750 bytes, predicted before
// its first measure.
// The entry `./unicode` has the UTF-8 size of a text and two patterns. It imports no other entry. Its limit is 450 bytes,
// predicted before its first measure.
// `bm25RankTerms` in `./bm25` ranks terms with synonyms and starts of words. The entry had 910 bytes, more than its 700
// bytes. It uses the same formula as `bm25Rank`, and the map of homes names `./bm25` for the search. So it stays, and the
// new limit is 950 bytes, the measure and a margin of 40 bytes. `./word-index` does not use it, and its limit did not change.
// `REFUSE_SHAPES` of `./redact` shares the patterns of `CONTEXT_SHAPES`, and the entry uses the codec of `./base64` and
// not a second copy of it. Thus the entry has 2937 bytes in a local measure, and its limit of 2960 bytes did not change.
// The entry `./join` has the join of the parts that are present. It imports no other entry. Its limit is 150 bytes,
// predicted before its first measure.
// `redactAddressUsers` and the option `skipKeys` go to `./redact`, because the map of homes names that entry for the
// redaction of a text. The entry had 3064 bytes, more than its 2960 bytes. The new limit is 3120 bytes, the measure and a
// margin of 56 bytes. `slugOf` first went to `./case`. That entry had 545 bytes, more than its 450 bytes. So `slugOf` went
// to the entry `./slug`, and `./case` did not change. The limit of `./slug` is 300 bytes, predicted before its first measure.
// The entry `./word-pairs` has the scores of the pairs of a set of texts. It imports `./bm25`. Its limit is 1300 bytes,
// predicted before its first measure. `placeAt` goes to `./lines`. That entry had no limit before, and its limit is 850
// bytes, predicted before its first measure. The entry `./memo` has the memory of the values of a text. It imports `truncate`
// of `./length`. Its limit is 900 bytes, predicted before its first measure.
// Each function got a time that grows in proportion to the length of its text, and three entries grew over their limits.
// `./passage` reads the text part by part and has `passageFinder`: 1457 bytes, more than its 1100 bytes. `./memo` keeps the
// order of use as a linked list: 947 bytes, more than its 900 bytes. `./typo` counts only the pairs near the diagonal: 1007
// bytes, more than its 1000 bytes. The new limits are 1510, 980 and 1040 bytes: the measure and a margin of 53, 33 and 33 bytes.
// Four wrong answers got a correction, and six entries grew over their limits. `searchKey` has the one fold of the quote marks
// and the dashes, which `./passage` had: the root entry has 789 bytes (700 before), `./search` 905 (900) and `./typo` 1125
// (1040). `scanHtml` skips an element in an element of the same name: `./html` has 1198 bytes (1100). `decodeReferences` has
// the rule of an attribute value: `./plain-text` has 9792 bytes (9600). `findHomeFolders` knows the drive folders of WSL and
// Git Bash: `./redact` has 3219 bytes (3120). Each new limit is the measure and a margin of 45 to 58 bytes.
// The context shapes of `./redact` read a secret after each escape, in JSON in JSON, in a list, in a YAML block and in the
// options of a command, and `redactValue` redacts the texts of a value. A secret that stays in a log costs more than these
// bytes, so the code stays: `./redact` has 5606 bytes (3270 before). `./print` imports it and writes the causes of an error:
// 5891 bytes (3800). Each new limit is the measure and a margin of 54 bytes.
// The repairs of 72 findings change most entries. These predictions are from before the first measure: `.` 900, `./redact` 6900,
// `./print` 7900, `./chain` 950, `./links` 500, `./html` 1350, `./length` 880, `./memo` 1000, `./english-search` 500, `./english` 540,
// `./search` 1050, `./typo` 1280, `./bm25` 1200, `./word-index` 3700, `./word-pairs` 1550, `./passage` 1850, `./plural` 850, `./slug` 400,
// `./template` 410 and `./plain-text` 9950 bytes. The entries `./vector` and `./css` had no limit before. Their predictions are 1900 and 500 bytes.
/** The most bytes of each entry of `exports`. An entry with no limit fails the test. */
const LIMITS: Readonly<Record<string, number>> = {
  ".": 900,
  "./redact": 6900,
  "./length": 880,
  "./parts": 450,
  "./order": 400,
  "./html": 1350,
  "./references": 9000,
  "./plain-text": 9950,
  "./english": 540,
  "./passage": 1850,
  "./search": 1050,
  "./typo": 1280,
  "./english-search": 500,
  "./bm25": 1200,
  "./word-index": 3700,
  "./word-pairs": 1550,
  "./vector": 1900,
  "./shell": 250,
  "./space": 150,
  "./class-names": 250,
  "./join": 150,
  "./css": 500,
  "./links": 500,
  "./base64": 400,
  "./template": 410,
  "./lines": 850,
  "./chain": 950,
  "./print": 7900,
  "./case": 450,
  "./slug": 400,
  "./memo": 1000,
  "./plural": 850,
  "./unicode": 450,
};

const { exports } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { readonly exports: Readonly<Record<string, string>> };
const ENTRIES = Object.entries(exports).filter(([, file]) => file.endsWith(".ts"));

describe("the bytes of each entry", () => {
  it("has a limit for each entry, and no limit of an entry that is gone", () => {
    expect(Object.keys(LIMITS)).toEqual(ENTRIES.map(([entry]) => entry));
  });

  for (const [entry, file] of ENTRIES) {
    const limit = LIMITS[entry] ?? 0;
    it(`${entry}: at most ${limit} bytes, bundled and minified by esbuild, at gzip level 9`, () => {
      const result = buildSync({
        entryPoints: [fileURLToPath(new URL(`../${file}`, import.meta.url))],
        bundle: true,
        minify: true,
        treeShaking: true,
        format: "esm",
        platform: "neutral",
        write: false,
      });
      const bytes = gzipSync(result.outputFiles[0]!.contents, { level: 9 }).length;
      console.log(`${entry} entry: ${result.outputFiles[0]!.contents.length} minified bytes, ${bytes} gzip bytes`);
      expect(bytes).toBeLessThanOrEqual(limit);
    });
  }
});
