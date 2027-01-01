import { random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { countOf, listOf } from "./english.ts";
import { pluralOf } from "./plural.ts";

/** The plural forms of an English dictionary, by the rule that they test. */
const NOUNS: Readonly<Record<string, readonly string[]>> = {
  "an s": ["site sites", "file files", "key keys", "day days", "repo repos", "photo photos", "roof roofs", "chief chiefs", "month months", "graph graphs", "human humans", "cache caches", "axe axes", "use uses"],
  "es after a hiss": ["match matches", "hash hashes", "class classes", "status statuses", "bus buses", "box boxes", "index indexes", "prefix prefixes", "waltz waltzes", "iris irises"],
  "ies": ["query queries", "entry entries", "dependency dependencies", "colloquy colloquies", "reply replies"],
  "es for is": ["analysis analyses", "basis bases", "axis axes", "crisis crises", "hypothesis hypotheses", "synopsis synopses"],
  "an irregular form": ["person people", "child children", "man men", "woman women", "mouse mice", "criterion criteria", "matrix matrices", "vertex vertices", "quiz quizzes"],
  "ves": ["leaf leaves", "half halves", "shelf shelves", "life lives", "knife knives"],
  "no change": ["series series", "species species", "chassis chassis", "news news"],
  "an exception of an ending": ["epoch epochs", "stomach stomachs", "potato potatoes", "hero heroes"],
};

describe("pluralOf", () => {
  for (const [rule, pairs] of Object.entries(NOUNS)) {
    it(`gives ${rule}`, () => {
      for (const pair of pairs) {
        const [one = "", many = ""] = pair.split(" ");
        expect(pluralOf(one)).toBe(many);
        // A capital first letter stays
        expect(pluralOf(one.charAt(0).toUpperCase() + one.slice(1))).toBe(many.charAt(0).toUpperCase() + many.slice(1));
      }
    });
  }

  it("changes only the last word", () => {
    expect(pluralOf("status check")).toBe("status checks");
    expect(pluralOf("tree leaf")).toBe("tree leaves");
    expect(pluralOf("pull request entry")).toBe("pull request entries");
    expect(pluralOf("half-life")).toBe("half-lives");
    expect(pluralOf("apiKey")).toBe("apiKeys");
    expect(pluralOf("HTTPProxy")).toBe("HTTPProxies");
  });

  it("gives a small s to an acronym", () => {
    expect(["URL", "ID", "API", "TTY", "OS", "UX"].map(pluralOf)).toEqual(["URLs", "IDs", "APIs", "TTYs", "OSes", "UXes"]);
  });

  it("gives an s to a noun that does not end in an ASCII letter, and keeps the empty text", () => {
    expect(["café", "İ", "mp3", "日本"].map(pluralOf)).toEqual(["cafés", "İs", "mp3s", "日本s"]);
    expect(pluralOf("")).toBe("");
  });

  it("keeps the words before the last word, on 1000 seeded nouns", () => {
    const r = random("text/plural/words");
    const pairs = Object.values(NOUNS).flat().map((pair) => pair.split(" ") as [string, string]);
    const starts = ["", "İ ", "open ", "Leaf ", "x-", "日本 ", "two, ", "\u{1F600} "];
    for (let index = 0; index < 1000; index += 1) {
      const start = r.pick(starts) + r.pick(starts);
      const [one, many] = r.pick(pairs);
      expect(pluralOf(start + one)).toBe(start + many);
    }
  });

  it("reads a long run of letters before a number in linear time", () => {
    const noun = `${"A".repeat(300_000)}1`;
    expect(pluralOf(noun)).toBe(`${noun}s`);
  });

  it("gives the plural noun of countOf", () => {
    const counts = [[3, "match"], [1, "entry"], [2, "person"]] as const;
    expect(listOf(counts.map(([count, noun]) => countOf(count, noun, pluralOf(noun))))).toBe("3 matches, 1 entry and 2 people");
  });
});

describe("pluralOf for the last part of a noun", () => {
  it.each([
    ["grandchild", "grandchildren"],
    ["policeman", "policemen"],
    ["policewoman", "policewomen"],
    ["Chairperson", "Chairpeople"],
    ["human", "humans"],
    ["superhuman", "superhumans"],
    ["German", "Germans"],
    ["Roman", "Romans"],
    ["Norman", "Normans"],
    ["Ottoman", "Ottomans"],
    ["talisman", "talismans"],
    ["shaman", "shamans"],
    ["caiman", "caimans"],
    ["cayman", "caymans"],
    ["doberman", "dobermans"],
    ["brahman", "brahmans"],
    ["tradesman", "tradesmen"],
    ["tech", "techs"],
    ["biotech", "biotechs"],
    ["Czech", "Czechs"],
    ["speech", "speeches"],
    ["beech", "beeches"],
  ])("%s gives %s", (one, many) => {
    expect(pluralOf(one)).toBe(many);
  });
});

describe("countOf for a count that rounds", () => {
  it("takes the singular noun for a count that shows as 1", () => {
    expect(countOf(0.9999, "site")).toBe("1 site");
    expect(countOf(1.0001, "site")).toBe("1 site");
    expect(countOf(0.999, "site")).toBe("0.999 sites");
    expect(countOf(-1, "site")).toBe("-1 sites");
  });
});
