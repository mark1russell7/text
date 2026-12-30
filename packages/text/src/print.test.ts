import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { seedOf } from "@mark1russell7/rigor-generators";
import { createPrinter, type TextSink } from "./print.ts";
import { LOG_SHAPES, SECRET_SHAPES } from "./redact.ts";

/** A stream that keeps each write. */
function buffer(): TextSink & { readonly writes: string[]; readonly text: () => string } {
  const writes: string[] = [];
  return { writes, write: (text: string) => writes.push(text), text: () => writes.join("") };
}

// A token with the shape of a classic GitHub token: ghp_ and 36 letters and digits.
const TOKEN = `ghp_${"A1b2C3d4E5f6".repeat(3)}`;

describe("createPrinter", () => {
  it("writes each line with a new line, and an empty line with no text", () => {
    const out = buffer();
    const print = createPrinter({ out });
    print.line("ready");
    print.line();
    expect(out.writes).toEqual(["ready\n", "\n"]);
  });

  it("writes a table with its head, aligned columns and no spaces at the end of a line", () => {
    const out = buffer();
    createPrinter({ out }).table(
      [
        ["alerts", 82],
        ["fleet", 121],
        ["prep", 0],
      ],
      { head: ["repository", "src"], align: ["start", "end"] },
    );
    expect(out.text()).toBe(["repository  src", "alerts       82", "fleet       121", "prep          0", ""].join("\n"));
  });

  it("measures a cell in graphemes, and gives an empty cell for undefined and null", () => {
    const out = buffer();
    createPrinter({ out }).table([
      ["👍🏽", "a"],
      ["ab", undefined],
      [null, "c"],
    ]);
    expect(out.text()).toBe(["👍🏽   a", "ab", "    c", ""].join("\n"));
  });

  it("writes a failed status, a warning and an error to err, and the other states to out", () => {
    const out = buffer();
    const err = buffer();
    const print = createPrinter({ out, err });
    print.status("ok", "build");
    print.status("info", "3 files");
    print.status("warn", "slow");
    print.status("fail", "test: 2 errors");
    print.warn("the cache is old");
    print.error(new TypeError("bad input"), "read config");
    print.error("plain");
    expect(out.writes).toEqual(["OK   build\n", "INFO 3 files\n", "WARN slow\n"]);
    expect(err.writes).toEqual(["FAIL test: 2 errors\n", "warning: the cache is old\n", "read config: bad input\n", "plain\n"]);
  });

  it("writes errors to out when there is no err", () => {
    const out = buffer();
    createPrinter({ out }).error(new Error("boom"));
    expect(out.writes).toEqual(["boom\n"]);
  });

  it("does not throw for a thrown value whose text throws", () => {
    const err = buffer();
    const bad = Object.create(null) as object;
    expect(() => createPrinter({ out: buffer(), err }).error(bad)).not.toThrow();
    expect(err.writes).toEqual(["[object Object]\n"]);
  });

  it("writes JSON with two spaces", () => {
    const out = buffer();
    const print = createPrinter({ out });
    print.json({ a: [1] });
    print.json(undefined);
    expect(out.writes).toEqual(['{\n  "a": [\n    1\n  ]\n}\n', "undefined\n"]);
  });

  it("writes the causes of an error, and the code and the errors of an AggregateError", () => {
    const err = buffer();
    const print = createPrinter({ out: buffer(), err });
    const refused = Object.assign(new AggregateError([new Error("connect ECONNREFUSED ::1:9"), new Error("connect ECONNREFUSED 127.0.0.1:9")]), { code: "ECONNREFUSED" });
    print.error(refused);
    print.error(new TypeError("fetch failed", { cause: refused }), "the build record");
    print.error(new TypeError(""));
    print.error(new Error("outer", { cause: new Error(`401 for ${TOKEN}`) }));
    const text = "(ECONNREFUSED) [connect ECONNREFUSED ::1:9, connect ECONNREFUSED 127.0.0.1:9]";
    expect(err.writes).toEqual([`${text}\n`, `the build record: fetch failed: ${text}\n`, "TypeError\n", "outer: 401 for [secret]\n"]);
  });

  it("writes JSON with no secret after an escape, for a token and for a known secret with a quote and a backslash", () => {
    const out = buffer();
    const secret = 'pa"ss\\word';
    const print = createPrinter({ out, secrets: [secret, "7"] });
    print.json({ line: `first\n${TOKEN}`, tab: `a\t${TOKEN}`, known: `x ${secret} y`, [TOKEN]: 1, id: 7, count: 18 });
    expect(JSON.parse(out.text())).toEqual({ line: "first\n[secret]", tab: "a\t[secret]", known: "x [secret] y", "[secret]": 1, id: "[secret]", count: 18 });
  });

  it("writes JSON that a program reads, for the text of each shape in one field", () => {
    const texts = [TOKEN, "-----BEGIN RSA PRIVATE KEY----- is refused", 'password: "a', "secret: [1,", '{"token": {"a": 1', "Authorization: Digest a=\"b\", c", "Cookie: a=b", "password: |\n  a", "curl -u 'a:b"];
    for (const shapes of [SECRET_SHAPES, LOG_SHAPES]) {
      for (const text of texts) {
        const out = buffer();
        createPrinter({ out, shapes }).json({ text, second: 2, rows: [1, 2] });
        expect(JSON.parse(out.text()), text).toMatchObject({ second: 2, rows: [1, 2] });
      }
    }
  });

  it("writes JSON with no secret for seeded values, and the same value when it has no secret (property, seeded)", async () => {
    const known = 'k9"\\\n/Zz';
    const plain = fc.jsonValue({ maxDepth: 3 });
    const text = fc.tuple(fc.string(), fc.constantFrom(TOKEN, known), fc.string()).map(([before, secret, after]) => `${before}\n${secret} ${after}`);
    const withSecret = fc.letrec<{ node: unknown }>((tie) => ({
      node: fc.oneof({ maxDepth: 4 }, text, plain, fc.array(tie("node"), { maxLength: 4 }), fc.dictionary(fc.oneof(fc.string(), text), tie("node"), { maxKeys: 4 })),
    })).node;
    const written = (value: unknown): string => {
      const out = buffer();
      createPrinter({ out, secrets: [known] }).json(value);
      return out.text();
    };
    await fc.assert(
      fc.property(plain, withSecret, (same, value) => {
        expect(written(same)).toBe(`${JSON.stringify(same, null, 2)}\n`);
        const json = written(value);
        const strings: string[] = [];
        JSON.parse(json, (key, item: unknown) => {
          strings.push(key, String(item));
          return item;
        });
        for (const item of strings) for (const secret of [TOKEN, known]) expect(item).not.toContain(secret);
        expect(json).not.toContain(TOKEN);
      }),
      { seed: seedOf("text/print/json"), numRuns: 1000 },
    );
  });

  it("removes the shapes of the option in each kind of write", () => {
    const text = "connect postgres://app:hunter2@db/x with password=hunter2";
    const sinks = [buffer(), buffer()] as const;
    const [out, err] = sinks;
    const print = createPrinter({ out, err, shapes: LOG_SHAPES });
    print.line(text);
    print.table([[text]]);
    print.status("ok", text);
    print.warn(text);
    print.error(new Error(text));
    print.json({ text, password: "hunter2" });
    for (const sink of sinks) expect(sink.text()).not.toContain("hunter2");
    const all = buffer();
    createPrinter({ out: all }).line(text);
    expect(all.text()).toBe(`${text}\n`);
  });

  it("puts a mark in place of each known secret and each token shape, in each kind of write", () => {
    const out = buffer();
    const err = buffer();
    const print = createPrinter({ out, err, secrets: ["hunter22"] });
    print.line(`token ${TOKEN}`);
    print.table([["key", TOKEN]]);
    print.status("fail", `login hunter22`);
    print.warn(`the token ${TOKEN} ends soon`);
    print.error(new Error(`401 for ${TOKEN}`), "hunter22");
    print.json({ token: TOKEN });
    const all = out.text() + err.text();
    expect(all).not.toContain(TOKEN);
    expect(all).not.toContain("hunter22");
    expect(all.match(/\[secret\]/g)?.length).toBe(7);
  });
});
