import * as fc from "fast-check";
import { seedOf } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { fillTemplate, templateVariables, type TemplateVariable } from "./template.ts";

describe("templateVariables", () => {
  it("gives each variable with its name, its format and its place, in order", () => {
    const template = "a ${one} b ${two.x:date:iso} c";
    expect(templateVariables(template)).toEqual([
      { name: "one", format: undefined, text: "${one}", start: 2, end: 8 },
      { name: "two.x", format: "date:iso", text: "${two.x:date:iso}", start: 11, end: 28 },
    ]);
    for (const variable of templateVariables(template)) expect(template.slice(variable.start, variable.end)).toBe(variable.text);
  });

  it("gives no variable for a text that is not a variable", () => {
    expect(templateVariables("$name ${} ${1a} ${-a} ${a:} {a} $ {a}")).toEqual([]);
    expect(templateVariables("")).toEqual([]);
  });
});

describe("fillTemplate with a record", () => {
  it("fills each name with its value", () => {
    expect(fillTemplate("Traces of ${service} in ${env}", { service: "api", env: "prod" })).toBe("Traces of api in prod");
    expect(fillTemplate("${a}${a}${b}", { a: "1", b: "2" })).toBe("112");
  });

  it("gives the value as it is for `raw`, and percent-encoded for `percentencode`", () => {
    expect(fillTemplate("q=${q:raw}", { q: "a b&c" })).toBe("q=a b&c");
    expect(fillTemplate("q=${q:percentencode}", { q: "a b&c" })).toBe("q=a%20b%26c");
  });

  it("keeps the text of a name with no value and of an unknown format", () => {
    expect(fillTemplate("${a} ${b}", { a: "1" })).toBe("1 ${b}");
    expect(fillTemplate("${a:upper}", { a: "1" })).toBe("${a:upper}");
  });

  it("does not use the names of Object.prototype", () => {
    expect(fillTemplate("${toString} ${constructor} ${__proto__}", {})).toBe("${toString} ${constructor} ${__proto__}");
  });

  it("does not fill a value again", () => {
    expect(fillTemplate("${a}", { a: "${b}", b: "no" })).toBe("${b}");
    expect(fillTemplate("${a}", { a: "$&$1$$" })).toBe("$&$1$$");
  });
});

describe("fillTemplate with a function", () => {
  it("gives the name, the format and the place of each variable to the function", () => {
    const seen: TemplateVariable[] = [];
    const result = fillTemplate("x ${a:date:iso} ${b}", (variable) => {
      seen.push(variable);
      return variable.name === "a" ? "A" : undefined;
    });
    expect(result).toBe("x A ${b}");
    expect(seen).toEqual(templateVariables("x ${a:date:iso} ${b}"));
  });

  it("keeps the text of a variable when the function gives no text", () => {
    expect(fillTemplate("${a}", () => undefined)).toBe("${a}");
    expect(fillTemplate("${a}", () => 7 as unknown as string)).toBe("${a}");
  });
});

// The copy of the link filler of a views package of OpenTelemetry. The test fills the same templates with the copy and
// with a filler on `fillTemplate`, and the two results must be the same.
interface Scope {
  readonly value?: string;
  readonly variables?: Readonly<Record<string, string>>;
  readonly range?: { readonly fromMs: number; readonly toMs: number };
}
const COPY_VARIABLE = /\$\{([A-Za-z_][\w.-]*)(?::([a-z]+(?::[a-z]+)?))?\}/g;
const dateText = (ms: number, format: string): string | undefined => {
  if (format === "date" || format === "date:iso") return new Date(ms).toISOString();
  if (format === "date:seconds") return String(Math.floor(ms / 1000));
  return undefined;
};
const valueOf = (name: string, scope: Scope): string | undefined => {
  if (name === "__value.raw") return scope.value;
  const variables = scope.variables;
  return variables !== undefined && Object.hasOwn(variables, name) ? variables[name] : undefined;
};
const copyLinkText = (template: string, scope: Scope, mode: "raw" | "url"): string =>
  template.replace(COPY_VARIABLE, (whole, name: string, format: string | undefined) => {
    const { range } = scope;
    if (name === "__url_time_range") return format === undefined && range !== undefined ? `from=${range.fromMs}&to=${range.toMs}` : whole;
    if (name === "__from" || name === "__to") {
      if (range === undefined) return whole;
      const ms = name === "__from" ? range.fromMs : range.toMs;
      if (format === undefined || format === "raw" || format === "percentencode") return String(ms);
      return dateText(ms, format) ?? whole;
    }
    const value = valueOf(name, scope);
    if (value === undefined) return whole;
    if (format === "raw") return value;
    if (format === "percentencode") return encodeURIComponent(value);
    if (format !== undefined) return whole;
    return mode === "url" ? encodeURIComponent(value) : value;
  });
const homeLinkText = (template: string, scope: Scope, mode: "raw" | "url"): string =>
  fillTemplate(template, ({ name, format }) => {
    const { range } = scope;
    if (name === "__url_time_range") return format === undefined && range !== undefined ? `from=${range.fromMs}&to=${range.toMs}` : undefined;
    if (name === "__from" || name === "__to") {
      if (range === undefined) return undefined;
      const ms = name === "__from" ? range.fromMs : range.toMs;
      if (format === undefined || format === "raw" || format === "percentencode") return String(ms);
      return dateText(ms, format);
    }
    const value = valueOf(name, scope);
    if (value === undefined) return undefined;
    if (format === "raw") return value;
    if (format === "percentencode") return encodeURIComponent(value);
    if (format !== undefined) return undefined;
    return mode === "url" ? encodeURIComponent(value) : value;
  });

describe("a link filler on fillTemplate", () => {
  it("gives the results of the copy for the examples of the copy", () => {
    const scope: Scope = { value: "a b", variables: { service: "api/v1" }, range: { fromMs: 1000, toMs: 61_000 } };
    const templates = [
      "/explore?tab=traces&service=${__value.raw}&${__url_time_range}",
      "${service} ${service:raw} ${service:percentencode} ${service:upper}",
      "${__from} ${__to:date} ${__to:date:iso} ${__from:date:seconds} ${__from:date:unix}",
      "${unknown} ${__url_time_range:raw}",
    ];
    for (const template of templates) {
      for (const mode of ["raw", "url"] as const) expect(homeLinkText(template, scope, mode)).toBe(copyLinkText(template, scope, mode));
    }
  });

  it("gives the results of the copy for seeded templates", async () => {
    const names = ["__value.raw", "__from", "__to", "__url_time_range", "service", "env", "missing", "1a", ""];
    const formats = ["", ":raw", ":percentencode", ":date", ":date:iso", ":date:seconds", ":Date", ":a:b:c", ":", ":a}"];
    const piece = fc.oneof(
      fc.tuple(fc.constantFrom(...names), fc.constantFrom(...formats)).map(([name, format]) => `\${${name}${format}}`),
      fc.string({ maxLength: 4 }),
      fc.constantFrom("$", "{", "}", "${", "$${a}", " "),
    );
    const scope = fc.record(
      {
        value: fc.string({ maxLength: 6 }),
        variables: fc.dictionary(fc.constantFrom("service", "env", "toString"), fc.string({ maxLength: 6 })),
        range: fc.record({ fromMs: fc.integer({ min: 0, max: 2e12 }), toMs: fc.integer({ min: 0, max: 2e12 }) }),
      },
      { requiredKeys: [] },
    );
    await fc.assert(
      fc.property(fc.array(piece, { maxLength: 8 }), scope, fc.constantFrom("raw" as const, "url" as const), (pieces, s, mode) => {
        const template = pieces.join("");
        expect(homeLinkText(template, s, mode)).toBe(copyLinkText(template, s, mode));
      }),
      { numRuns: 2000, seed: seedOf("text/template/link-copy") },
    );
  });
});

describe("fillTemplate laws", () => {
  const plain = fc.string({ maxLength: 20 }).filter((text) => !text.includes("${"));

  it("does not change a template with no variable", async () => {
    await fc.assert(
      fc.property(plain, (template) => fillTemplate(template, { a: "x" }) === template && fillTemplate(template, () => "y") === template),
      { numRuns: 500, seed: seedOf("text/template/no-variable") },
    );
  });

  it("gives the template back when no variable has a value", async () => {
    await fc.assert(
      fc.property(fc.array(fc.oneof(plain, fc.constantFrom("${a}", "${b:raw}", "${c.d:x:y}")), { maxLength: 8 }), (pieces) => {
        const template = pieces.join("");
        return fillTemplate(template, {}) === template && fillTemplate(template, () => undefined) === template;
      }),
      { numRuns: 500, seed: seedOf("text/template/no-value") },
    );
  });

  it("fills each variable with the text of the function, and keeps the text between the variables", async () => {
    await fc.assert(
      fc.property(fc.array(fc.oneof(plain, fc.constantFrom("${a}", "${b:raw}")), { maxLength: 8 }), fc.string({ maxLength: 5 }), (pieces, value) => {
        const template = pieces.join("");
        let expected = "";
        let at = 0;
        for (const variable of templateVariables(template)) {
          expected += template.slice(at, variable.start) + value;
          at = variable.end;
        }
        expected += template.slice(at);
        return fillTemplate(template, () => value) === expected;
      }),
      { numRuns: 500, seed: seedOf("text/template/fill") },
    );
  });
});

describe("the format percentencode", () => {
  it("does not throw for a lone surrogate", () => {
    expect(fillTemplate("?q=${q:percentencode}", { q: "a\ud800b" })).toBe("?q=a%EF%BF%BDb");
    expect(fillTemplate("?q=${q:percentencode}", { q: "\u{1F600}" })).toBe("?q=%F0%9F%98%80");
  });
});
