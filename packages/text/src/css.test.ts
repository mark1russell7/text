import { random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { cssColor, cssPropertyName } from "./css.ts";

/** The parts of the seeded texts: parts of real colors, and each part that has a meaning in CSS, HTML or XML. */
const PARTS = ["red", "#1a2b3c", "rgb(", "var(--press)", "0.5", "%", ",", " ", "/", "*", "/*", "*/", "(", ")", "[", "]", "{", "}", ";", ":", '"', "'", "\\", "<", ">", "&", "</style>", "url(", "\n", "é"];

/**
 * This function gives the place after the first rule of a style sheet, by the CSS Syntax standard: a comment, a string
 * and a bracket hide a `}`. It gives -1 when the rule does not end.
 */
function endOfRule(css: string): number {
  const pairs: Readonly<Record<string, string>> = { "(": ")", "[": "]", "{": "}" };
  const open: string[] = [];
  for (let at = 0; at < css.length; at += 1) {
    const char = css.charAt(at);
    if (css.startsWith("/*", at)) {
      const end = css.indexOf("*/", at + 2);
      if (end < 0) return -1;
      at = end + 1;
    } else if (char === "\\") at += 1;
    else if (char === '"' || char === "'") {
      do at += 1;
      while (at < css.length && css.charAt(at) !== char && css.charAt(at) !== "\n");
    } else if (pairs[char] !== undefined) open.push(pairs[char]);
    else if (char === open.at(-1)) {
      open.pop();
      if (open.length === 0) return at + 1;
    }
  }
  return -1;
}

describe("cssPropertyName", () => {
  it("gives float for cssFloat", () => {
    expect(cssPropertyName("cssFloat")).toBe("float");
    expect(cssPropertyName("float")).toBe("float");
  });

  it.each([
    ["backgroundColor", "background-color"],
    ["borderTopLeftRadius", "border-top-left-radius"],
    ["color", "color"],
    ["background-color", "background-color"],
    ["WebkitLineClamp", "-webkit-line-clamp"],
    ["webkitLineClamp", "-webkit-line-clamp"],
    ["MozAppearance", "-moz-appearance"],
    ["msTransform", "-ms-transform"],
    ["-webkit-line-clamp", "-webkit-line-clamp"],
    ["--pressColor", "--pressColor"],
    ["", ""],
  ])("gives the property of the key %s", (key, property) => {
    expect(cssPropertyName(key)).toBe(property);
  });

  it("keeps a small word that starts with the letters of a vendor", () => {
    expect(cssPropertyName("msgColor")).toBe("msg-color");
  });

  it("does not change its own answer, and gives back the property of each camel key, on 2000 seeded names", () => {
    const r = random("text/css-property-name");
    for (let count = 0; count < 2000; count += 1) {
      const property = Array.from({ length: r.int(1, 4) }, () => r.pick(["border", "top", "x", "line", "grid", "color"])).join("-");
      const key = property.replace(/-(.)/gu, (_, letter: string) => letter.toUpperCase());
      expect(cssPropertyName(key), key).toBe(property);
      expect(cssPropertyName(property)).toBe(property);
    }
  });
});

describe("cssColor", () => {
  it("gives each form of a color back with no change", () => {
    for (const color of ["#fff", "#1a2b3cff", "rebeccapurple", "currentColor", "rgb(1 2 3 / 50%)", "hsla(200, 10%, 20%, 0.5)", "oklch(0.7 0.1 200)", "var(--press, rgb(0 0 0))", "color-mix(in oklab, red 20%, blue)", "rgb(calc(2 * 3) 0 0)"]) expect(cssColor(color)).toBe(color);
  });

  it.each([
    ["a character that ends the rule", "red;fill:blue"],
    ["a character that ends the rule", "red}.a{fill:blue"],
    ["the end of the style element", "red</style><script>"],
    ["a string", 'red"'],
    ["a reference of XML", "&lt;"],
    ["an escape", "\\75rl(x)"],
    ["the start of a comment", "red/*"],
    ["an open bracket", "rgb(1 2 3"],
    ["a closed bracket with no pair", "red)"],
    ["brackets in the wrong order", ")red("],
    ["an address", "url(https://example.com/a)"],
    ["an address in capitals", "URL(//example.com/a)"],
  ])("refuses %s", (_, color) => {
    expect(() => cssColor(color)).toThrow(RangeError);
  });

  it("names the color in its error, with a line end in its escaped form", () => {
    expect(() => cssColor("red;\n")).toThrow(String.raw`"red;\n"`);
  });

  it("keeps the next rule: a color that passes stays inside its declaration, on 5000 seeded texts", () => {
    const r = random("text/css/color");
    let passed = 0;
    for (let i = 0; i < 5000; i += 1) {
      const color = Array.from({ length: r.int(1, 5) }, () => PARTS[r.int(0, PARTS.length - 1)]).join("");
      let safe: string;
      try {
        safe = cssColor(color);
      } catch {
        continue;
      }
      passed += 1;
      const rule = `.a{fill:${safe}}`;
      expect(endOfRule(`${rule}.b{fill:red}`), JSON.stringify(color)).toBe(rule.length);
      expect(safe).not.toMatch(/[<&]|url\(/iu);
    }
    // The seeded texts have a sufficient count of colors on the two sides of the check.
    expect(passed).toBeGreaterThan(300);
    expect(passed).toBeLessThan(4700);
  });
});
