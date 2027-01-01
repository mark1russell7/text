import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { seedOf } from "@mark1russell7/rigor-generators";
import { EventEmitter } from "node:events";
import { createPrinter, endOnClosedPipe, type TextSink } from "./print.ts";
import { LOG_SHAPES, SECRET_SHAPES } from "./redact.ts";

/** A stream that keeps each write. */
function buffer(): TextSink & { readonly writes: string[]; readonly text: () => string } {
  const writes: string[] = [];
  return { writes, write: (text: string) => writes.push(text), text: () => writes.join("") };
}

// A token with the shape of a classic GitHub token: ghp_ and 36 letters and digits.
const TOKEN = `ghp_${"A1b2C3d4E5f6".repeat(3)}`;

describe("endOnClosedPipe", () => {
  it("ends the process for EPIPE, and throws each other error", () => {
    const out = new EventEmitter();
    let ends = 0;
    endOnClosedPipe(out, () => (ends += 1));
    out.emit("error", Object.assign(new Error("write EPIPE"), { code: "EPIPE" }));
    expect(ends).toBe(1);
    const full = Object.assign(new Error("no space"), { code: "ENOSPC" });
    expect(() => out.emit("error", full)).toThrow(full);
    expect(ends).toBe(1);
  });

  it("has the type of the output stream of Node.js", () => {
    const listeners = process.stdout.listenerCount("error");
    endOnClosedPipe(process.stdout, () => process.exit(0));
    const listener = process.stdout.listeners("error").at(-1) as (error: unknown) => void;
    process.stdout.off("error", listener);
    expect(process.stdout.listenerCount("error")).toBe(listeners);
  });
});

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

  it("measures a cell after the redaction, so that the columns hold their place", () => {
    const out = buffer();
    createPrinter({ out, secrets: ["pass phrase\nwith two lines"] }).table([
      ["key", TOKEN, "a"],
      ["pair", "pass phrase\nwith two lines", "b"],
    ]);
    expect(out.text()).toBe("key   [secret]  a\npair  [secret]  b\n");
  });

  it("writes each cell on one line, and does not throw for a cell with no text", () => {
    const out = buffer();
    const throws = { toString: () => { throw new Error("no"); } };
    createPrinter({ out }).table([["a\nb", "c\r\n\r\nd", "e\u2028f"], [Object.create(null), throws, new TypeError("x")]]);
    expect(out.text().split("\n")).toEqual([`${"a b".padEnd(15)}  ${"c d".padEnd(15)}  e f`, "[object Object]  [object Object]  TypeError: x", ""]);
  });

  it("shows each control character as its escape, in each kind of write", () => {
    const out = buffer();
    const print = createPrinter({ out });
    const text = "a\u001b[2J\u001b[31mb\u0007\u0000\u007f\u009b1mc\rd\te\r\nf";
    const shown = "a\\x1b[2J\\x1b[31mb\\x07\\x00\\x7f\\x9b1mc\\x0dd\te";
    print.line(text);
    print.table([[text]]);
    print.status("ok", text);
    print.warn(text);
    print.error(new Error(text));
    expect(out.writes).toEqual([`${shown}\r\nf\n`, `${shown} f\n`, `OK   ${shown}\r\n  f\n`, `warning: ${shown}\r\n  f\n`, `${shown}\r\n  f\n`]);
    const json = buffer();
    createPrinter({ out: json }).json({ text });
    // eslint-disable-next-line no-control-regex
    expect(json.text()).not.toMatch(/(?!\n)\p{Cc}/u);
    expect(JSON.parse(json.text())).toEqual({ text });
  });

  it("keeps the colors of the caller with the option, and no other sequence", () => {
    const out = buffer();
    createPrinter({ out, colors: true }).line("\u001b[1;31mred\u001b[0m \u001b[38:5:9mx\u001b[m \u001b[2J");
    expect(out.text()).toBe("\u001b[1;31mred\u001b[0m \u001b[38:5:9mx\u001b[m \\x1b[2J\n");
  });

  it("indents each line after the first of a message, so that a text cannot make a status line", () => {
    const out = buffer();
    const print = createPrinter({ out });
    print.status("info", "one\nOK   two\n\nthree\n");
    print.warn("one\nwarning: two");
    print.error("one\nFAIL two", "read");
    print.line("one\ntwo");
    expect(out.writes).toEqual(["INFO one\n  OK   two\n\n  three\n\n", "warning: one\n  warning: two\n", "read: one\n  FAIL two\n", "one\ntwo\n"]);
  });

  it("writes a long list as JSON in groups, with the bytes of JSON.stringify, and nothing for a fault", () => {
    for (const length of [0, 1, 999, 1000, 1001, 2500]) {
      const out = buffer();
      const list = Array.from({ length }, (_, id) => (id % 7 === 0 ? undefined : { id, tags: ["a\nb"] }));
      createPrinter({ out }).json(list);
      expect(out.text()).toBe(`${JSON.stringify(list, null, 2)}\n`);
      expect(out.writes.length, String(length)).toBe(length > 1000 ? Math.ceil(length / 1000) + 1 : 1);
    }
    const out = buffer();
    expect(() => createPrinter({ out }).json([...Array.from({ length: 1500 }, () => 1), 1n])).toThrow(TypeError);
    expect(out.writes).toEqual([]);
    createPrinter({ out }).json(Symbol("s"));
    createPrinter({ out }).json(() => 1);
    expect(out.writes[0]).toBe("Symbol(s)\n");
    expect(out.writes).toHaveLength(2);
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
