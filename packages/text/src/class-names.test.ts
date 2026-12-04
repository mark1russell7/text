import { describe, expect, it } from "vitest";
import { classNames } from "./class-names.ts";

type Part = string | false | null | undefined;

// The function of the copies in site-pages and lag: they drop each falsy part and do not trim.
function copyOf(...parts: readonly Part[]): string {
  return parts.filter(Boolean).join(" ");
}

describe("classNames", () => {
  it("joins the parts that are not empty with one space, in their order", () => {
    expect(classNames("a", undefined, false, "", "b")).toBe("a b");
    expect(classNames("b", "a")).toBe("b a");
    expect(classNames("sp-toc", null, "wide")).toBe("sp-toc wide");
  });

  it("gives the empty text when no part gives a class", () => {
    expect(classNames()).toBe("");
    expect(classNames(false, null, undefined, "")).toBe("");
  });

  it("accepts a condition as a part", () => {
    const open = true as boolean;
    const busy = false as boolean;
    expect(classNames("menu", open && "open", busy && "busy")).toBe("menu open");
  });

  it("removes the HTML white space at the two ends of each part", () => {
    expect(classNames(" a ", "\tb\n", "\r\fc")).toBe("a b c");
    expect(classNames("  a  ")).toBe("a");
  });

  it("gives no class for a part of white space only", () => {
    expect(classNames("a", "   ", "\n", "\t \r\f", "b")).toBe("a b");
    expect(classNames(" ")).toBe("");
  });

  it("keeps the white space inside a part", () => {
    expect(classNames("a  b", "c")).toBe("a  b c");
    expect(classNames(" a\tb ")).toBe("a\tb");
  });

  it("keeps a no-break space, because it is a part of a class name in HTML", () => {
    expect(classNames(" a")).toBe(" a");
    expect(classNames("a", " ")).toBe("a  ");
  });

  it("keeps a part that is the same as a part before it", () => {
    expect(classNames("a", "a", "b", "a")).toBe("a a b a");
  });

  it("ignores each value that is not a text, for a caller with no types", () => {
    expect(classNames(true as never, 1 as never, 0 as never, {} as never, "a")).toBe("a");
  });

  it("removes long runs of white space at the ends of a part", () => {
    const run = " ".repeat(200_000);
    expect(classNames(`${run}a${run}`, run, "b")).toBe("a b");
  });

  it("gives the output of the copies in site-pages and lag when no part has white space at its ends", () => {
    const values: readonly Part[] = ["a", "b-c", "x y", "", false, null, undefined];
    const lists: Part[][] = [[]];
    for (let size = 1; size <= 3; size += 1) {
      for (const list of lists.filter((each) => each.length === size - 1)) {
        for (const value of values) lists.push([...list, value]);
      }
    }
    expect(lists).toHaveLength(1 + 7 + 49 + 343);
    for (const list of lists) expect(classNames(...list)).toBe(copyOf(...list));
  });
});
