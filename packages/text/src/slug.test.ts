import { seedOf } from "@mark1russell7/rigor-generators";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { slugOf } from "./slug.ts";

describe("slugOf", () => {
  it.each([
    ["Release notes", "release-notes"],
    ["Crème brûlée, part 2", "creme-brulee-part-2"],
    ["  --The GitHub page!--  ", "the-github-page"],
    ["ﬁle ① of ½", "file-1-of-1-2"],
    ["don't_stop", "don-t-stop"],
    ["Straße STRAẞE", "strasse-strasse"],
    ["Łódź Øresund Ǿ", "lodz-oresund-o"],
    ["Æther œuvre Þór", "aether-oeuvre-thor"],
    ["Đà Nẵng Eyjafjörður Ħal ılık", "da-nang-eyjafjordur-hal-ilik"],
    ["", ""],
    ["日本語", ""],
    ["日本語 v2", "v2"],
  ])("%s gives %s", (title, slug) => {
    expect(slugOf(title)).toBe(slug);
  });

  it("cuts a long slug, with no hyphen at its end", () => {
    expect(slugOf("a".repeat(70))).toBe("a".repeat(60));
    expect(slugOf("abc def", { max: 4 })).toBe("abc");
    expect(slugOf("abc def", { max: 5 })).toBe("abc-d");
    expect(slugOf("abc def", { max: 1 })).toBe("a");
  });

  it("refuses a bad limit", () => {
    for (const max of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) expect(() => slugOf("a", { max })).toThrow(RangeError);
  });

  it("gives words of small ASCII letters and digits, and the slug of a slug is the same (property, seeded)", async () => {
    await fc.assert(
      fc.property(fc.string({ unit: "grapheme" }), fc.integer({ min: 1, max: 12 }), (title, max) => {
        const slug = slugOf(title, { max });
        expect(slug).toMatch(/^(?:[a-z0-9]+(?:-[a-z0-9]+)*)?$/);
        expect(slug.length).toBeLessThanOrEqual(max);
        expect(slugOf(slug, { max })).toBe(slug);
      }),
      { seed: seedOf("text/slug"), numRuns: 1000 },
    );
  });
});
