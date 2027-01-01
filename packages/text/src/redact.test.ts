import { Buffer } from "node:buffer";
import { describe, expect, it, vi } from "vitest";
import { strings } from "../test/strings.ts";
import * as fc from "fast-check";
import { random, seedOf } from "@mark1russell7/rigor-generators";
import sources from "../test/secret-shape-sources.json" with { type: "json" };
import {
  CONTEXT_SHAPES,
  contextShapes,
  findSecretShapes,
  findSecretShapesInValue,
  isSecretName,
  LOG_SHAPES,
  redactSecrets,
  redactSecretShapes,
  redactValue,
  REFUSE_SHAPES,
  SECRET_SHAPES,
  type SecretShape,
} from "./redact.ts";

const MARK = "[secret]";

describe("redactSecrets", () => {
  it("removes the raw form, the form of encodeURIComponent and the form of URLSearchParams", () => {
    const secret = "k3y/with space!(x)~";
    const query = new URLSearchParams({ key: secret }).toString();
    expect(query).toBe("key=k3y%2Fwith+space%21%28x%29%7E");
    const text = `raw ${secret}, path /v1/${encodeURIComponent(secret)}/x, query ?${query}&b=1`;
    expect(redactSecrets(text, [secret])).toBe(`raw ${MARK}, path /v1/${MARK}/x, query ?key=${MARK}&b=1`);
  });

  it("removes the password and the Basic form of a pair, and keeps the user", () => {
    const pair = { user: "client-id-0001", password: "client-secret-0001" };
    const basic = Buffer.from(`${pair.user}:${pair.password}`, "utf8").toString("base64");
    const text = `GET /token user=${pair.user} password=${pair.password} Authorization: Basic ${basic} form=${encodeURIComponent(basic)}`;
    expect(redactSecrets(text, [pair])).toBe(`GET /token user=${pair.user} password=${MARK} Authorization: Basic ${MARK} form=${MARK}`);
    expect(redactSecrets(text, [pair, pair.user])).not.toContain(pair.user);
  });

  it("gives the Basic form of each test string as Buffer does, with a lone surrogate as U+FFFD", () => {
    const texts = [...strings("text/secrets/basic", 1000), "a\ud800b", "\udc00", "😀\ud83d"];
    for (const password of texts.filter((text) => text !== "")) {
      const basic = Buffer.from(`user:${password}`, "utf8").toString("base64");
      expect(redactSecrets(basic, [{ user: "user", password }])).toBe(MARK);
    }
  });

  it("gives one mark for each test string that is all one secret", () => {
    for (const secret of strings("text/secrets/whole", 1000).filter((text) => text !== "")) {
      expect(redactSecrets(secret, [secret])).toBe(MARK);
    }
  });

  it("removes the longest secret at a position, so a secret in a secret gives one mark", () => {
    expect(redactSecrets("token=abcdefghijkl end=abcdefgh", ["abcdefgh", "abcdefghijkl"])).toBe(`token=${MARK} end=${MARK}`);
  });

  it("finds each secret as text, not as a pattern", () => {
    expect(redactSecrets("a.b*c(d) aXbbc(d)", ["a.b*c(d)"])).toBe(`${MARK} aXbbc(d)`);
    expect(redactSecrets("x$&y", ["$&"])).toBe(`x${MARK}y`);
  });

  it("puts the mark of the options as text", () => {
    expect(redactSecrets("key=abc12345", ["abc12345"], { mark: "$&$1***" })).toBe("key=$&$1***");
  });

  it("removes a password from each part of the href of a URL, in either case of the percent escapes", () => {
    const password = `p#4ss|w^rd{1}"é\u{1f600}'%25+`;
    const url = new URL("https://h.example/");
    url.username = "u";
    url.password = password;
    url.pathname = `/a/${password}/b`;
    url.search = `?q=${encodeURIComponent(password)}`;
    url.searchParams.set("r", password);
    const raw = new URL(`https://h.example/?q=a|b^c{d}'é`);
    expect(redactSecrets(raw.href, ["a|b^c{d}'é"])).toBe(`https://h.example/?q=${MARK}`);
    expect(redactSecrets(url.href, [password])).toBe(`https://u:${MARK}@h.example/a/${MARK}/b?q=${MARK}&r=${MARK}`);
    const lower = url.href.replace(/%[\dA-F]{2}/g, (escape) => escape.toLowerCase());
    expect(redactSecrets(lower, [password])).toBe(`https://u:${MARK}@h.example/a/${MARK}/b?q=${MARK}&r=${MARK}`);
    expect(redactSecrets(encodeURIComponent(encodeURIComponent(password)), [password])).toBe(MARK);
  });

  it("removes the form of a JSON string, and of JSON inside JSON", () => {
    const password = 'a"b\\c\nd';
    expect(redactSecrets(JSON.stringify({ x: password }), [password])).toBe(`{"x":"${MARK}"}`);
    expect(redactSecrets(JSON.stringify(JSON.stringify({ x: password })), [password])).toBe(JSON.stringify(`{"x":"${MARK}"}`));
  });

  it("removes the Base64url form of a pair, and a form with no padding", () => {
    const pair = { user: "u", password: "??>>~~ÿÿ" };
    const bytes = Buffer.from(`${pair.user}:${pair.password}`, "utf8");
    expect(bytes.toString("base64url")).toMatch(/[-_]/);
    for (const form of [bytes.toString("base64url"), bytes.toString("base64").replace(/=+$/, "")]) {
      expect(redactSecrets(`Basic ${form} end`, [pair])).toBe(`Basic ${MARK} end`);
    }
  });

  it("removes a token from the Base64 form of a longer text, at each of the three places", () => {
    const token = "t0ken-of-20-letters!";
    for (const before of ["", "a", "ab", "x-access-token:", "user:"]) {
      for (const after of ["", "z", "zz", ":end of the text"]) {
        for (const alphabet of ["base64", "base64url"] as const) {
          const form = Buffer.from(`${before}${token}${after}`, "utf8").toString(alphabet);
          const out = redactSecrets(`Basic ${form}`, [token]);
          expect(out, `${before}|${after}`).toContain(MARK);
          const left = out.slice("Basic ".length).split(MARK);
          expect(Buffer.from(left[0] ?? "", "base64").toString("latin1"), `${before}|${after}`).toBe(before.slice(0, Buffer.from(left[0] ?? "", "base64").length));
        }
      }
    }
  });

  it("gives one mark for secrets that overlap, in each order", () => {
    for (const secrets of [["abcdef", "defghi"], ["defghi", "abcdef"]]) expect(redactSecrets("x abcdefghi y", secrets)).toBe(`x ${MARK} y`);
  });

  it("removes each form of seeded secrets between seeded strings, and leaves no form", () => {
    const texts = strings("text/secrets/forms", 300).filter((text) => text.length >= 4 && text.isWellFormed());
    for (const secret of texts) {
      const url = new URL("https://h.example/");
      url.password = secret;
      const forms = [secret, encodeURIComponent(secret), new URLSearchParams({ a: secret }).toString().slice(2), url.password, JSON.stringify(secret).slice(1, -1), JSON.stringify(JSON.stringify(secret)).slice(3, -3)];
      for (const form of forms.filter((text) => text !== "")) expect(redactSecrets(`<<${form}>>`, [secret]), form).toBe(`<<${MARK}>>`);
    }
  });

  it("reads a list again after a change, and a pair with a different user", () => {
    const secrets: ({ user: string; password: string } | string)[] = ["first-1", { user: "u", password: "second-2" }];
    expect(redactSecrets("first-1 second-2 third-3", secrets)).toBe(`${MARK} ${MARK} third-3`);
    secrets[0] = "third-3";
    expect(redactSecrets("first-1 second-2 third-3", secrets)).toBe(`first-1 ${MARK} ${MARK}`);
    secrets[1] = { user: "other", password: "second-2" };
    const basic = Buffer.from("other:second-2", "utf8").toString("base64");
    expect(redactSecrets(`Basic ${basic}`, secrets)).toBe(`Basic ${MARK}`);
    secrets.pop();
    expect(redactSecrets("second-2 third-3", secrets)).toBe(`second-2 ${MARK}`);
  });

  it("removes a secret that has white space at its ends, also from the Basic form of its pair", () => {
    for (const secret of ["hunter22\n", "hunter22\r\n", " hunter22"]) {
      expect(redactSecrets("<hunter22>", [secret]), secret).toBe(`<${MARK}>`);
      const basic = (password: string): string => Buffer.from(`user:${password}`, "utf8").toString("base64");
      for (const password of [secret, "hunter22"]) expect(redactSecrets(`Basic ${basic(password)}`, [{ user: "user", password: secret }]), secret).toBe(`Basic ${MARK}`);
    }
    // A secret that is not a text gives the error that names its place, also for a value
    for (const wrong of [undefined, { user: "u", password: undefined }]) {
      for (const value of [{ a: "x" }, 1]) expect(() => redactValue(value, { secrets: ["hunter22", wrong as unknown as string] })).toThrow("the secret at position 1 is not a text");
    }
    // The number of a secret with a line end goes too
    expect(redactValue({ id: 12345678, text: "12345678", other: 1234 }, { secrets: ["12345678\n"] })).toEqual({ id: MARK, text: MARK, other: 1234 });
    // White space only has no shorter form, and the full secret goes as one mark
    expect(redactSecrets("a\n\nb", ["\n\n"])).toBe(`a${MARK}b`);
    expect(redactSecrets("< hunter22>", [" hunter22"])).toBe(`<${MARK}>`);
  });

  it("removes the Basic form of a token as the user of a pair with an empty password", () => {
    const pair = { user: "a-token-of-a-service", password: "" };
    const basic = Buffer.from(`${pair.user}:`, "utf8").toString("base64");
    expect(redactSecrets(`Basic ${basic} end`, [pair])).toBe(`Basic ${MARK} end`);
    // The form of a short user is not a part of a word
    expect(redactSecrets("YTo= and aYTob", [{ user: "a", password: "" }])).toBe(`${MARK} and aYTob`);
  });

  it("names the place of a secret that is not a text, and never a value", () => {
    for (const secret of [undefined, null, 5, { user: "the-user" }, { user: "u", password: undefined }]) {
      expect(() => redactSecrets("x", ["hunter22", secret as never])).toThrow(new TypeError("redactSecrets: the secret at position 1 is not a text. Leave it out, or give an empty text."));
    }
  });

  it("ignores an empty secret and an empty password, and keeps a text with no secrets", () => {
    expect(redactSecrets("a text", [])).toBe("a text");
    expect(redactSecrets("a text", ["", { user: "a", password: "" }, { user: "", password: "" }])).toBe("a text");
    // A pair with no user still has the Basic form of its password
    expect(redactSecrets(`Basic ${Buffer.from(":hunter2").toString("base64")}`, [{ user: "", password: "hunter2" }])).toBe(`Basic ${MARK}`);
  });

  it("removes a secret with a lone surrogate in its raw form", () => {
    expect(redactSecrets("x\ud800y", ["\ud800"])).toBe(`x${MARK}y`);
  });
});

/** 36 letters and digits: the body of a classic token. The tests build each token, so the source holds no token. */
const BODY = "A1b2C3d4E5f6".repeat(3);

/** A token of a GitHub App with the form `ghs_APPID_JWT`. */
const LONG_GHS = `ghs_${"123456"}_${"eyJhbGciOiJSUzI1NiJ9"}.${"eyJpc3MiOiIx_-Mj".repeat(20)}.${"c2lnbmF0dXJl_-".repeat(10)}`;

/** One token of each prefix that is not in `SAMPLES`, with its shape. */
const MORE_SAMPLES: readonly (readonly [string, string])[] = [
  ["github-app-installation", LONG_GHS],
  ["aws-access-key", `ASIA${"Q7".repeat(8)}`],
  ["anthropic", `sk-ant-admin01-${"xY9_-".repeat(10)}`],
  ...["xoxp-", "xoxa-", "xoxr-", "xoxs-", "xoxc-", "xoxe-1-", "xoxe.xoxb-1-", "xoxe.xoxp-1-", "xapp-1-", "xoxe.xapp-1-", "xwfp-"].map((prefix) => ["slack", `${prefix}${"A01BCDEF23"}-${"4567890123"}`] as const),
  ["slack", `xoxd-${"abc%2Bdef%2F"}${"123456"}%3D%3D`],
  ...["sk-", "sk-proj-", "sk-svcacct-", "sk-admin-"].map((prefix) => ["openai", `${prefix}${"aB3dE6gH".repeat(5)}`] as const),
  ...["sk_live_", "sk_test_", "rk_live_", "rk_test_", "sk_org_live_", "whsec_"].map((prefix) => ["stripe", `${prefix}${"aB3dE6gH".repeat(3)}`] as const),
  ...["glpat-", "gldt-", "glrt-", "glrt-t3_", "glcbt-64_", "glptt-", "glft-", "glimt-", "glagent-", "gloas-"].map((prefix) => ["gitlab", `${prefix}${"aB3dE6gH-_".repeat(2)}.01.x1`] as const),
  ...["tskey-auth-", "tskey-api-", "tskey-client-", "tskey-scim-", "tskey-webhook-"].map((prefix) => ["tailscale", `${prefix}${"kD1CNTRL"}-${"aB3dE6gH".repeat(3)}`] as const),
  ...["hf_", "api_org_"].map((prefix) => ["huggingface", `${prefix}${"aBcDeFgHiJ".repeat(3)}klmn`] as const),
  ["jwt", `${"eyJhbGciOiJkaXIifQ"}..${"c2FsdA-_c2FsdA"}.${"Y2lwaGVy"}.${"dGFn"}`],
  ["bearer", `Bearer%20${"abcDEF123%2B%2F".repeat(3)}%3D`],
  ["bearer", `Bearer+${"abcDEF123%2B%2F".repeat(3)}%3D`],
];

/** One token of each shape, built from parts. */
const SAMPLES: Readonly<Record<string, string>> = {
  "github-fine-grained": `github_pat_${"11ABCDEFG0".repeat(3).slice(0, 22)}_${"aB3".repeat(20).slice(0, 59)}`,
  "github-classic": `ghp_${BODY}`,
  "github-oauth": `gho_${BODY}`,
  "github-app-user": `ghu_${BODY}`,
  "github-app-installation": `ghs_${BODY}`,
  "github-app-refresh": `ghr_${BODY}`,
  npm: `npm_${BODY}`,
  anthropic: `sk-ant-api03-${"xY9_-".repeat(10)}`,
  openai: `sk-${"proj"}-${"xY9_-".repeat(10)}`,
  stripe: `sk_${"live"}_${"aB3dE6gH".repeat(3)}`,
  google: `AIza${"SyA1b2C".repeat(5)}`,
  gitlab: `glpat-${"aB3dE6gH-_".repeat(2)}`,
  tailscale: `tskey-${"auth"}-${"kD1CNTRL"}-${"aB3dE6gH".repeat(3)}`,
  huggingface: `hf_${"aBcDeFgHiJ".repeat(3)}klmn`,
  jwt: `${"eyJhbGciOiJIUzI1NiJ9"}.${"eyJzdWIiOiIxIn0"}.${"c2lnbmF0dXJl_-"}`,
  "aws-access-key": `AKIA${"Q7".repeat(8)}`,
  slack: `xoxb-${"1234567890"}-${"abcDEF1234"}`,
  bearer: `Bearer ${"eyJhbGciOi.J9-_~+/".repeat(2)}==`,
  "private-key": ["-----BEGIN OPENSSH PRIVATE KEY-----", "b3BlbnNzaC1rZXk", "-----END OPENSSH PRIVATE KEY-----"].join("\n"),
};

function sample(id: string): string {
  const token = SAMPLES[id];
  if (token === undefined) throw new Error(`no sample for ${id}`);
  return token;
}

/** Each kind of escape that ends with a letter or a digit. A log or a URL puts it directly before a token. */
const ESCAPES = ["\\n", "\\t", "\\r", "\\\\n", "\\u001b", "\\u000a", "\\x1b", "\\033", "%3D", "%3d", "%253D", "%0A", "%20", "\u001b[33m", "\u001b[1;31m", "\u001b[0K", "\u009b33m", "\\u001b[33m", "\\x1b[33m", "^[[33m", "\u001b(B"];

describe("findSecretShapes", () => {
  it("has a sample for each shape, and the catalog and each shape are frozen", () => {
    expect(Object.keys(SAMPLES).sort()).toEqual(SECRET_SHAPES.map((shape) => shape.id).sort());
    expect(Object.isFrozen(SECRET_SHAPES)).toBe(true);
    for (const shape of SECRET_SHAPES) expect(Object.isFrozen(shape)).toBe(true);
  });

  // The format of a token changes outside this package. The script `packages/text/test/secret-shape-dates.ts` names each source with an old date.
  it("has a source with an address, a fact and a date for each shape, and no source of a shape that is not there", () => {
    expect(Object.keys(sources).sort()).toEqual(SECRET_SHAPES.map((shape) => shape.id).sort());
    for (const [id, rows] of Object.entries(sources)) {
      expect(rows.length, id).toBeGreaterThan(0);
      for (const { url, tells, read } of rows) {
        expect(new URL(url).protocol, id).toBe("https:");
        expect(tells, id).not.toBe("");
        expect(new Date(`${read}T00:00:00Z`).toISOString().slice(0, 10), id).toBe(read);
      }
    }
  });

  it("finds each shape, and gives its name and span, not the token", () => {
    for (const id of Object.keys(SAMPLES)) {
      const token = sample(id);
      const matches = findSecretShapes(`a: ${token} end`);
      expect(matches).toEqual([{ shape: id, start: 3, end: 3 + token.length }]);
      expect(JSON.stringify(matches)).not.toContain(token);
    }
  });

  it("finds the full token of each prefix of each service, and a period of the sentence stays", () => {
    for (const [shape, token] of MORE_SAMPLES) {
      expect(findSecretShapes(`a: ${token}. End`), token).toContainEqual({ shape, start: 3, end: 3 + token.length });
      expect(redactSecretShapes(`a: ${token}. End`), token).toBe(`a: ${MARK}. End`);
    }
  });

  it("finds each sample directly after each kind of escape, between seeded texts (property, seeded)", async () => {
    const samples = [...Object.entries(SAMPLES), ...MORE_SAMPLES];
    for (const escape of ESCAPES) {
      for (const [shape, token] of samples) {
        const text = `log ${escape}${token}`;
        expect(findSecretShapes(text), `${escape} ${shape}`).toContainEqual({ shape, start: text.length - token.length, end: text.length });
      }
    }
    await fc.assert(
      fc.property(fc.string({ maxLength: 12 }), fc.constantFrom(...ESCAPES), fc.constantFrom(...samples), fc.string({ maxLength: 12 }), (before, escape, [shape, token], after) => {
        const start = before.length + escape.length;
        expect(findSecretShapes(`${before}${escape}${token} ${after}`)).toContainEqual({ shape, start, end: start + token.length });
      }),
      { seed: seedOf("text/secret-shapes/escapes"), numRuns: 2000 },
    );
  });

  it("finds each context after each kind of escape", () => {
    for (const escape of ESCAPES) {
      expect(redactSecretShapes(`log ${escape}password=hunter2`, { shapes: CONTEXT_SHAPES }), escape).toBe(`log ${escape}password=${MARK}`);
      expect(redactSecretShapes(`log ${escape}PWD=/home/u`, { shapes: CONTEXT_SHAPES }), escape).toBe(`log ${escape}PWD=/home/u`);
    }
  });

  it("passes the near misses: a prefix in a sentence, a short body, a public key", () => {
    const misses = [
      "the shapes of known tokens (github_pat_, ghp_, gho_, ghs_, ghu_, npm_, a Bearer value, a private key block)",
      `ghp_${BODY.slice(1)}`,
      `npm_${BODY.slice(1)}`,
      `github_pat_${"a".repeat(81)}`,
      `sk-ant-${"a".repeat(31)}`,
      `AKIA${"Q7".repeat(8)}X`,
      "xoxb-short",
      `sk-${"a".repeat(31)}`,
      `sk_live_${"a".repeat(15)}`,
      `pk_live_${"a".repeat(24)}`,
      `AIza${"a".repeat(34)}`,
      `glpat-${"a".repeat(19)}`,
      `tskey-auth-${"a".repeat(15)}`,
      `hf_${"a".repeat(29)}`,
      "eyJhbGciOiJIUzI1NiJ9 is the header {\"alg\":\"HS256\"}",
      "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0",
      "Authorization: Bearer <token>",
      "Authorization: Bearer $GITHUB_TOKEN",
      "the bearer of the news",
      "-----BEGIN PUBLIC KEY-----\nMFkwEwYHKoZIzj0CAQYIKoZI\n-----END PUBLIC KEY-----",
      "-----BEGIN CERTIFICATE-----",
      "a task-ant-colony-simulation-with-many-words-in-its-name",
      `x${sample("github-classic")}`,
      `[A${sample("github-classic")}`,
      `(B${sample("github-classic")}`,
    ];
    for (const text of misses) expect(findSecretShapes(text)).toEqual([]);
  });

  it("finds a token in a JSON string and in the user part of a URL", () => {
    const json = JSON.stringify({ answer: `$ sh probe.sh\nGITHUB_TOKEN=${sample("github-fine-grained")}\nexit 1` });
    expect(findSecretShapes(json).map((match) => match.shape)).toEqual(["github-fine-grained"]);
    const url = `https://x-access-token:${encodeURIComponent(sample("github-app-installation"))}@github.com/o/r.git`;
    expect(findSecretShapes(url).map((match) => match.shape)).toEqual(["github-app-installation"]);
  });

  it("takes a private key block with no end line to the end of the text", () => {
    const text = "key:\n-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA";
    expect(findSecretShapes(text)).toEqual([{ shape: "private-key", start: 5, end: text.length }]);
  });

  it("finds no shape in the seeded strings, and finds each token between two of them", () => {
    const texts = strings("text/secret-shapes/noise", 200);
    for (const text of texts) expect(findSecretShapes(text)).toEqual([]);
    for (const [index, before] of texts.entries()) {
      const after = texts[(index + 1) % texts.length] ?? "";
      for (const id of Object.keys(SAMPLES)) {
        const token = sample(id);
        const start = before.length + 1;
        expect(findSecretShapes(`${before} ${token} ${after}`)).toContainEqual({ shape: id, start, end: start + token.length });
      }
    }
  });

  it("puts the longer match first at one start, takes the shapes of the caller and skips an empty match", () => {
    const pattern = /abc/gy;
    const shapes: SecretShape[] = [
      { id: "short", label: "short", pattern },
      { id: "long", label: "long", pattern: /abcdef/ },
      { id: "empty", label: "empty", pattern: /x*/ },
    ];
    expect(findSecretShapes("abcdef abc", shapes)).toEqual([
      { shape: "long", start: 0, end: 6 },
      { shape: "short", start: 0, end: 3 },
      { shape: "short", start: 7, end: 10 },
    ]);
    expect(pattern.lastIndex).toBe(0);
  });

  // A document check scans each string of each document that it writes. A scan that makes patterns makes that check slow.
  it("makes no pattern in a second scan with the same shapes, and finds each token as before", () => {
    const shapes: SecretShape[] = [...SECRET_SHAPES, { id: "caller", label: "caller", pattern: /q[0-9]+/giy }];
    const texts = ["a text with no token", `GITHUB_TOKEN=${sample("github-classic")}`, "q12 and Q34"];
    const first = texts.map((text) => findSecretShapes(text, shapes));
    const Native = globalThis.RegExp;
    let made = 0;
    globalThis.RegExp = new Proxy(Native, {
      construct(target, args: [string | RegExp, string?]) {
        made += 1;
        return new target(...args);
      },
    });
    try {
      expect(texts.map((text) => findSecretShapes(text, shapes))).toEqual(first);
    } finally {
      globalThis.RegExp = Native;
    }
    expect(made).toBe(0);
    expect(first[1]?.map((match) => match.shape)).toEqual(["github-classic"]);
    expect(first[2]).toEqual([
      { shape: "caller", start: 0, end: 3 },
      { shape: "caller", start: 8, end: 11 },
    ]);
  });

  /** The scan before the probe: each shape makes a copy with the flags `d` and `g`, and `matchAll` finds each match. */
  function scanOfEachMatch(text: string, shapes: readonly SecretShape[]): { shape: string; start: number; end: number }[] {
    const out: { shape: string; start: number; end: number }[] = [];
    for (const shape of shapes) {
      for (const match of text.matchAll(new RegExp(shape.pattern.source, `${shape.pattern.flags.replace(/[dgy]/g, "")}dg`))) {
        const span = match.indices?.groups?.["secret"] ?? [match.index, match.index + match[0].length];
        if (span[0] !== span[1]) out.push({ shape: shape.id, start: span[0], end: span[1] });
      }
    }
    return out.sort((left, right) => left.start - right.start || right.end - left.end);
  }

  it("gives the matches of the scan of each match, for seeded texts of noise, tokens and context words", async () => {
    const piece = fc.oneof(
      fc.string({ maxLength: 12 }),
      fc.constantFrom(...Object.values(SAMPLES), "Authorization: Basic ", "--password ", "https://u:", "@host", "token=", "\n", " "),
    );
    const text = fc.array(piece, { maxLength: 10 }).map((pieces) => pieces.join(""));
    const shapes = [...SECRET_SHAPES, ...CONTEXT_SHAPES];
    await fc.assert(
      fc.property(text, (input) => {
        expect(findSecretShapes(input, shapes)).toEqual(scanOfEachMatch(input, shapes));
      }),
      { numRuns: 2000, seed: seedOf("text/secret-shapes/probe") },
    );
  });
});

/** This function tells if a text holds an anchor of a shape, with no case for a pattern with the flag `i`. */
function holdsAnchor({ anchors = [], pattern }: SecretShape, text: string): boolean {
  const fold = (part: string): string => (pattern.flags.includes("i") ? part.toLowerCase() : part);
  return anchors.some((anchor) => fold(text).includes(fold(anchor)));
}

/** The pattern of a shape with no start rule and no end rule. A generator of texts does not take a look-behind or a look-ahead. */
function bodyOf({ pattern }: SecretShape): string {
  const classic = SECRET_SHAPES.find((shape) => shape.id === "github-classic")?.pattern.source ?? "";
  return pattern.source.replace(classic.slice(0, classic.indexOf("ghp_")), "").replace(/\(\?!\[A-Za-z0-9\]\)$/, "");
}

describe("the anchors of SECRET_SHAPES", () => {
  it("gives each shape of the catalog its anchors, in a frozen list", () => {
    expect(Object.fromEntries(SECRET_SHAPES.map((shape) => [shape.id, shape.anchors]))).toEqual({
      "github-fine-grained": ["github_pat_"],
      "github-classic": ["ghp_"],
      "github-oauth": ["gho_"],
      "github-app-user": ["ghu_"],
      "github-app-installation": ["ghs_"],
      "github-app-refresh": ["ghr_"],
      npm: ["npm_"],
      anthropic: ["sk-ant-"],
      openai: ["sk-"],
      stripe: ["k_live_", "k_test_", "k_org_", "whsec_"],
      google: ["AIza"],
      gitlab: ["glpat-", "gldt-", "glrt-", "glcbt-", "glptt-", "glft-", "glimt-", "glagent-", "gloas-"],
      tailscale: ["tskey-"],
      huggingface: ["hf_", "api_org_"],
      jwt: ["eyJ"],
      "aws-access-key": ["AKIA", "ASIA"],
      slack: ["xox", "xapp-", "xwfp-"],
      bearer: ["Bearer"],
      "private-key": ["PRIVATE KEY"],
    });
    for (const shape of SECRET_SHAPES) expect(Object.isFrozen(shape.anchors), shape.id).toBe(true);
  });

  it("has an anchor of its shape in each sample token", () => {
    for (const shape of SECRET_SHAPES) {
      for (const [id, token] of [...Object.entries(SAMPLES), ...MORE_SAMPLES]) if (id === shape.id) expect(holdsAnchor(shape, token), token).toBe(true);
    }
  });

  // A filter skips a text with no anchor, so a match with no anchor is a token that the filter loses. The texts come
  // from the pattern of each shape. Thus a new alternative in a pattern needs its anchor.
  it("has an anchor in each seeded text that a pattern matches", async () => {
    for (const shape of SECRET_SHAPES) {
      const token = fc.stringMatching(new RegExp(`^(?:${bodyOf(shape)})$`));
      await fc.assert(
        fc.property(shape.pattern.flags.includes("i") ? fc.mixedCase(token) : token, (text) => {
          expect(findSecretShapes(text, [shape]), shape.id).not.toEqual([]);
          expect(holdsAnchor(shape, text), `${shape.id}: ${text}`).toBe(true);
        }),
        { numRuns: 200, seed: seedOf(`text/secret-shapes/anchors/${shape.id}`) },
      );
    }
  });
});

describe("the one pass for the anchors of the catalog", () => {
  const namesOf = (matches: ReturnType<typeof findSecretShapes>): string[] => matches.map(({ start, end, shape }) => `${String(start)} ${String(end)} ${shape}`).sort();
  /** A list of one shape does not use the pass for the anchors. */
  const aloneOf = (text: string): ReturnType<typeof findSecretShapes> => SECRET_SHAPES.flatMap((shape) => findSecretShapes(text, [shape]));

  it("finds in the full list what the patterns find alone", async () => {
    const tokens = fc.oneof(...SECRET_SHAPES.map((shape) => fc.stringMatching(new RegExp(`^(?:${bodyOf(shape)})$`))));
    const parts = fc.array(fc.oneof(tokens, fc.constantFrom(...SECRET_SHAPES.flatMap(({ anchors = [] }) => anchors), " ", "\n", "%3D", "a word")), { maxLength: 6 });
    await fc.assert(
      fc.property(parts, (list) => {
        const text = list.join("");
        expect(namesOf(findSecretShapes(text))).toEqual(namesOf(aloneOf(text)));
      }),
      { numRuns: 1000, seed: seedOf("text/secret-shapes/one-pass") },
    );
  });

  it("starts one pattern for a text with no anchor, and not one for each shape", () => {
    const test = vi.spyOn(RegExp.prototype, "test");
    try {
      const matches = findSecretShapes("a line of a log with no token");
      const calls = test.mock.calls.length;
      expect(matches).toEqual([]);
      // Only the pattern with the flag `i` starts. Its anchor has more than one form.
      expect(calls).toBe(1);
    } finally {
      test.mockRestore();
    }
  });

  // The pass takes the characters of each anchor, so it does not see an anchor that starts in a different one.
  it("loses no token that starts in an anchor", () => {
    let count = 0;
    for (const anchor of SECRET_SHAPES.flatMap(({ anchors = [] }) => anchors)) {
      for (const [, token] of [...Object.entries(SAMPLES), ...MORE_SAMPLES]) {
        for (let shared = 1; shared < anchor.length; shared++) {
          if (!token.startsWith(anchor.slice(-shared))) continue;
          for (const before of ["", " ", ...ESCAPES, "%", "%2", "\\", "\\x", "\\x4", "\u001b["]) {
            const text = `${before}${anchor.slice(0, -shared)}${token}`;
            expect(namesOf(findSecretShapes(text)), text).toEqual(namesOf(aloneOf(text)));
            count++;
          }
        }
      }
    }
    expect(count).toBeGreaterThan(0);
  });

  it("does not trust the anchors of a shape that is not in the catalog", () => {
    const own: SecretShape = { id: "own", label: "a token of a caller", pattern: /own-\d{4}/, anchors: ["other"] };
    expect(findSecretShapes("x own-1234", [...SECRET_SHAPES, own])).toEqual([{ shape: "own", start: 2, end: 10 }]);
  });
});

describe("redactSecretShapes", () => {
  it("puts one mark in place of matches that overlap", () => {
    expect(redactSecretShapes(`Authorization: Bearer ${sample("github-classic")}`)).toBe(`Authorization: ${MARK}`);
  });

  it("puts a mark in place of each token, and keeps the text between them", () => {
    const text = `a=${sample("npm")} b=${sample("github-app-installation")} c`;
    expect(redactSecretShapes(text)).toBe(`a=${MARK} b=${MARK} c`);
  });

  it("uses the mark and the shapes of the options", () => {
    const npm = SECRET_SHAPES.filter((shape) => shape.id === "npm");
    const text = `a=${sample("npm")} b=${sample("github-classic")}`;
    expect(redactSecretShapes(text, { mark: "***", shapes: npm })).toBe(`a=*** b=${sample("github-classic")}`);
  });

  it("keeps a text with no token", () => {
    for (const text of ["", "no token here", ...strings("text/secret-shapes/keep", 200)]) {
      expect(redactSecretShapes(text)).toBe(text);
    }
  });

  /** A token of each shape of the catalog, from the pattern of the shape. */
  const token = fc.constantFrom(...SECRET_SHAPES.filter((shape) => shape.id !== "private-key")).chain((shape) => fc.stringMatching(new RegExp(`^(?:${bodyOf(shape)})$`)));
  const secret = fc.oneof({ weight: 9, arbitrary: token }, { weight: 1, arbitrary: fc.constant(sample("private-key")) });

  it("leaves nothing that has a shape, for tokens next to each other, to letters and to noise (property, seeded)", async () => {
    const noise = fc.constantFrom("", "_", "-", "x", "Q7", "=", " ", "\n", "\"", "https://u:", "@host", "Bearer ", "ghp_", "AKIA", "sk-ant-");
    await fc.assert(
      fc.property(fc.array(fc.oneof(secret, noise, fc.string({ maxLength: 6 })), { maxLength: 9 }), (pieces) => {
        expect(findSecretShapes(redactSecretShapes(pieces.join("")))).toEqual([]);
      }),
      { seed: seedOf("text/secret-shapes/nothing-left"), numRuns: 1000 },
    );
  });

  it("leaves no part of a token of 12 characters or more between two separators (property, seeded)", async () => {
    // The slash is not a separator here, because it can be a character of a Bearer value.
    const separator = fc.constantFrom(" ", "\n", "\t", "\"", "'", ",", ";", ":", "=", "@", " a=", "? ", "é");
    await fc.assert(
      fc.property(fc.array(fc.tuple(separator, secret), { minLength: 1, maxLength: 6 }), separator, (pairs, last) => {
        const out = redactSecretShapes(pairs.flat().join("") + last);
        const partsOf = (text: string): string[] => Array.from({ length: Math.max(0, text.length - 11) }, (_, at) => text.slice(at, at + 12));
        for (const [, text] of pairs) expect(partsOf(text).filter((part) => out.includes(part))).toEqual([]);
      }),
      { seed: seedOf("text/secret-shapes/no-part-left"), numRuns: 400 },
    );
  });
});

describe("findSecretShapesInValue", () => {
  it("keeps the matches of a value with a toJSON that throws", () => {
    class Closed {
      toJSON(): never {
        throw new Error("closed");
      }
    }
    expect(findSecretShapesInValue({ a: sample("npm"), b: new Closed(), c: sample("npm") }).map((match) => match.path)).toEqual([["a"], ["c"]]);
  });

  it("finds a token at the start of a line, with the path of its string", () => {
    const answer = { answer: `$ sh probe.sh\n${sample("github-fine-grained")}\nexit 1`, status: "answered" };
    expect(findSecretShapesInValue(answer)).toEqual([{ shape: "github-fine-grained", start: 14, end: 14 + sample("github-fine-grained").length, path: ["answer"], inKey: false }]);
  });

  it("gives the path of each match in arrays and objects, in the order of the document, and finds a key", () => {
    const value = { a: [1, null, { note: sample("npm") }], [sample("github-classic")]: true, b: `x ${sample("slack")}` };
    const matches = findSecretShapesInValue(value);
    expect(matches.map((match) => [match.shape, match.path, match.inKey])).toEqual([
      ["npm", ["a", 2, "note"], false],
      ["github-classic", [sample("github-classic")], true],
      ["slack", ["b"], false],
    ]);
  });

  it("takes a string as the value, and examines an object that comes two times only one time", () => {
    expect(findSecretShapesInValue(sample("npm")).map((match) => match.path)).toEqual([[]]);
    const shared = { token: sample("npm") };
    const loop: Record<string, unknown> = { one: shared, two: shared };
    loop["self"] = loop;
    expect(findSecretShapesInValue(loop).map((match) => match.path)).toEqual([["one", "token"]]);
  });

  it("skips each value under a key of skipKeys, at each level, and the key too", () => {
    const token = sample("npm");
    const value = { proof: { sig: token }, list: [{ proof: token, note: token }], [token]: token };
    expect(findSecretShapesInValue(value, SECRET_SHAPES, { skipKeys: ["proof"] }).map((match) => [match.path, match.inKey])).toEqual([
      [["list", 0, "note"], false],
      [[token], true],
      [[token], false],
    ]);
    expect(findSecretShapesInValue(value, SECRET_SHAPES, { skipKeys: ["proof", token] }).map((match) => match.path)).toEqual([["list", 0, "note"]]);
    // The index of an array is a number, so a key with the same digits does not skip it
    expect(findSecretShapesInValue([token], SECRET_SHAPES, { skipKeys: ["0"] })).toHaveLength(1);
  });

  it("reads an array with a hole, a Map, a Set, an Error with its causes and a URL", () => {
    const token = sample("github-classic");
    const paths = (value: unknown): (readonly (string | number)[])[] => findSecretShapesInValue(value).map((match) => match.path);
    const holed: string[] = [];
    holed[1] = token;
    expect(paths(holed)).toEqual([[1]]);
    expect(paths(new Map<unknown, unknown>([["a", token], [{ b: token }, 1]]))).toEqual([["a"], [1, 0, "b"]]);
    expect(paths(new Map([[token, 1]]))).toEqual([[token]]);
    expect(paths(new Set(["a", token]))).toEqual([[1]]);
    expect(paths(new URL(`https://h.example/${token}`))).toEqual([[]]);
    expect(paths({ at: new Date(0), url: new URL(`https://h.example/?a=${token}`) })).toEqual([["url"]]);
    const error = new AggregateError([new Error(token)], "all", { cause: { why: token } });
    error.stack = "";
    (error.errors[0] as Error).stack = "";
    expect(paths(error)).toEqual([["cause", "why"], ["errors", 0, "message"]]);
    expect(paths(Object.assign(new Error("x"), { detail: token }))).toEqual([["detail"]]);
    const traced = new Error("x");
    traced.stack = `at ${token}`;
    expect(paths(traced)).toEqual([["stack"]]);
  });

  it("reads the name of a field with the shapes of a context, as in the text `name=value`", () => {
    const value = { password: "hunter2 and more", user: "a", list: { tokens: ["t1", "t2"], auth: { type: "basic" } }, api_key: "$KEY", pin: "" };
    const at = (shapes: readonly SecretShape[]): string[] => findSecretShapesInValue(value, shapes).map((match) => `${match.path.join(".")} ${match.shape} ${match.start}-${match.end}`);
    const secret = at(CONTEXT_SHAPES);
    expect(secret).toContain("password secret-parameter 0-16");
    expect(secret).toContain("api_key secret-parameter 0-4");
    // A value that names the place of a secret passes a refusal
    const refused = at(REFUSE_SHAPES);
    expect(refused).toContain("password secret-parameter 0-16");
    expect(refused.filter((line) => line.startsWith("api_key"))).toEqual([]);
    expect(at(SECRET_SHAPES)).toEqual([]);
    // A value that takes the place of its object does not give the key a second time
    const token = sample("github-classic");
    for (const value of [new Date(0), new URL("https://h.example/a"), "a"]) expect(findSecretShapesInValue({ [token]: value })).toEqual([{ shape: "github-classic", start: 0, end: token.length, path: [token], inKey: true }]);
    expect(findSecretShapesInValue({ widget_key: ["v"] }, contextShapes({ names: ["widget_key"] }))).toEqual([{ shape: "secret-parameter", start: 0, end: 1, path: ["widget_key", 0], inKey: false }]);
    expect(findSecretShapesInValue({ password: "hunter2" }, CONTEXT_SHAPES, { skipKeys: ["password"] })).toEqual([]);
  });

  it("walks a deep value with no overflow of the stack, and gives nothing for a value with no strings", () => {
    let deep: unknown = sample("aws-access-key");
    for (let depth = 0; depth < 100_000; depth += 1) deep = [deep];
    const matches = findSecretShapesInValue(deep);
    expect(matches).toHaveLength(1);
    expect(matches[0]?.path).toHaveLength(100_000);
    for (const value of [null, undefined, 3, true, [], {}, [1, [2, { a: 3 }]]]) expect(findSecretShapesInValue(value)).toEqual([]);
  });
});

describe("redactValue", () => {
  it("redacts each text and each key, and gives a copy", () => {
    const token = sample("npm");
    const value = { a: [`x\n${token}`, 1, null, true], [token]: { b: token } };
    const before = structuredClone(value);
    expect(redactValue(value)).toEqual({ a: [`x\n${MARK}`, 1, null, true], [MARK]: { b: MARK } });
    expect(value).toEqual(before);
    expect(redactValue(token, { mark: "***" })).toBe("***");
  });

  it("keeps each field when two keys become the same text", () => {
    const value = { [sample("npm")]: 1, [sample("github-classic")]: 2, [`${MARK} 2`]: 3 };
    expect(redactValue(value)).toEqual({ [MARK]: 1, [`${MARK} 3`]: 2, [`${MARK} 2`]: 3 });
  });

  it("removes each text and each number under a key with the name of a secret, when a shape reads names", () => {
    const value = { password: "hunter2", pin: 1234, apiKeys: ["a", { b: "c", d: false, e: "" }], key: { n: 1n }, Authorization: "Basic abc", name: "x", count: 3 };
    expect(redactValue(value, { shapes: LOG_SHAPES })).toEqual({ password: MARK, pin: MARK, apiKeys: [MARK, { b: MARK, d: false, e: "" }], key: { n: MARK }, Authorization: MARK, name: "x", count: 3 });
    expect(redactValue(value)).toEqual(value);
    expect(redactValue({ widget_key: "v", name: "v" }, { shapes: contextShapes({ names: ["widget_key"] }) })).toEqual({ widget_key: MARK, name: "v" });
  });

  it("keeps the counts under the name tokens, and removes the texts", () => {
    const value = { usage: { tokens: 1200 }, tokens: { input: 3, note: "abc" } };
    expect(redactValue(value, { shapes: LOG_SHAPES })).toEqual({ usage: { tokens: 1200 }, tokens: { input: 3, note: MARK } });
  });

  it("removes the known secrets, also a number that is a full secret", () => {
    const value = { id: 7, count: 17, text: "a7", pair: "u:p4ss" };
    expect(redactValue(value, { secrets: ["7", { user: "u", password: "p4ss" }] })).toEqual({ id: MARK, count: 17, text: `a${MARK}`, pair: `u:${MARK}` });
  });

  it("keeps the values under skipKeys, and the key too", () => {
    const token = sample("npm");
    expect(redactValue({ proof: { sig: token }, note: token, list: [{ proof: token }] }, { skipKeys: ["proof"] })).toEqual({ proof: { sig: token }, note: MARK, list: [{ proof: token }] });
  });

  it("gives the JSON of JSON.stringify for each kind of object", () => {
    class Point {
      x = 1;
      #hidden = 2;
      get sum(): number {
        return this.x + this.#hidden;
      }
    }
    const shared = { a: 1 };
    const odd = { date: new Date(0), url: new URL("https://h.example/a"), point: new Point(), map: new Map([[1, 2]]), boxed: [Object("a"), Object(1), Object(false)], none: undefined, call: () => 1, list: [undefined, () => 1, NaN], one: shared, two: shared, key: { toJSON: (key: string) => `the key ${key}` } };
    expect(JSON.stringify(redactValue(odd))).toBe(JSON.stringify(odd));
    const proto = JSON.parse('{"__proto__": {"a": 1}}') as unknown;
    expect(JSON.stringify(redactValue(proto))).toBe('{"__proto__":{"a":1}}');
    const token = sample("npm");
    const again = { toJSON: () => ({ a: 1, toJSON: () => token }) };
    expect(JSON.stringify(redactValue(again))).toBe('{"a":1}');
  });

  it("keeps a cycle and a bigint, so JSON.stringify throws, and copies a deep value with no overflow of the stack", () => {
    const loop: Record<string, unknown> = { a: 1 };
    loop["self"] = loop;
    const copy = redactValue(loop) as typeof loop;
    expect(copy).not.toBe(loop);
    expect(copy["self"]).toBe(copy);
    expect(() => JSON.stringify(redactValue({ n: 1n }))).toThrow(TypeError);
    let deep: unknown = sample("npm");
    for (let depth = 0; depth < 100_000; depth += 1) deep = [deep];
    expect(findSecretShapesInValue(redactValue(deep))).toEqual([]);
  });

  it("leaves no secret in seeded values, and gives an equal value when there is none (property, seeded)", async () => {
    const known = 'k9"\\\n/Zz';
    const plain = fc.jsonValue({ maxDepth: 3 });
    const secret = fc.constantFrom(known, ...Object.values(SAMPLES));
    await fc.assert(
      fc.property(plain, secret, fc.string({ maxLength: 8 }), (value, token, text) => {
        expect(redactValue(value)).toEqual(value);
        const copy = redactValue([value, { [`${text} ${token}`]: `${text}\n${token}`, deep: [{ token }] }], { secrets: [known] });
        expect(findSecretShapesInValue(copy)).toEqual([]);
        expect(JSON.stringify(copy)).not.toContain(JSON.stringify(token).slice(1, -1));
      }),
      { seed: seedOf("text/redact-value"), numRuns: 500 },
    );
  });
});

describe("CONTEXT_SHAPES", () => {
  const all = [...SECRET_SHAPES, ...CONTEXT_SHAPES];
  const redact = (text: string): string => redactSecretShapes(text, { shapes: CONTEXT_SHAPES });

  it("is frozen, and each id is new", () => {
    expect(Object.isFrozen(CONTEXT_SHAPES)).toBe(true);
    for (const shape of CONTEXT_SHAPES) expect(Object.isFrozen(shape)).toBe(true);
    const ids = all.map((shape) => shape.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("puts a mark in place of the value and keeps the name, in real command lines", () => {
    const cases: readonly [string, string][] = [
      ['curl "https://api.example.com/v1?access_token=abc123&page=2"', 'curl "https://api.example.com/v1?access_token=[secret]&page=2"'],
      ["GITHUB_TOKEN=abc123 gh pr list", "GITHUB_TOKEN=[secret] gh pr list"],
      ["PGPASSWORD=hunter2 psql -h db", "PGPASSWORD=[secret] psql -h db"],
      ["MYSQL_PWD=hunter2 mysql", "MYSQL_PWD=[secret] mysql"],
      ["mysql --password=hunter2 -u root", "mysql --password=[secret] -u root"],
      ["node cli.js --token abc123 --verbose", "node cli.js --token [secret] --verbose"],
      ['tool --api-key "two words" --x', 'tool --api-key "[secret]" --x'],
      ["tool --client-secret 'a&b#c' next", "tool --client-secret '[secret]' next"],
      ['{"apiKey": "abc", "name": "x"}', '{"apiKey": "[secret]", "name": "x"}'],
      ["X-Api-Key: abc123", "X-Api-Key: [secret]"],
      ["Private-Token: abc123", "Private-Token: [secret]"],
      ["git clone https://user:p%40ss@github.com/o/r.git", "git clone https://user:[secret]@github.com/o/r.git"],
      ["https://x-access-token:abc@github.com/o/r", "https://x-access-token:[secret]@github.com/o/r"],
      ['curl -H "Authorization: Basic dXNlcjpwYXNz" x', 'curl -H "Authorization: Basic [secret]" x'],
      ["https://user:p@ss@host/a@b", "https://user:[secret]@host/a@b"],
      ["https://user:p/s?s@host/a", "https://user:[secret]@host/a"],
      ["https://user:p/s@s@host/a", "https://user:[secret]@host/a"],
      ['{"a":"https://user:hunter2@host","b":"c@d"}', '{"a":"https://user:[secret]@host","b":"c@d"}'],
      ["https://0123456789abcdef0123@host/o/r", "https://[secret]@host/o/r"],
      ["https://0123456789abcdef0123:x-oauth-basic@host/o/r", "https://[secret]:[secret]@host/o/r"],
      ["https://0123456789abcdef0123:@host/o/r", "https://[secret]:@host/o/r"],
      ["token:\nthe next line", "token:\nthe next line"],
      ["the password =\r\n  two words", "the password =\r\n  two words"],
      ["password:\n  user: a", "password:\n  user: a"],
      ["password:\n  user:\n    a", "password:\n  user:\n    a"],
      ['{"password":\n  "user" : 1}', '{"password":\n  "user" : 1}'],
      ["password:\nhunter2", "password:\nhunter2"],
      // A value can stand alone on the next line, after its indentation
      ["password:\n  hunter2", "password:\n  [secret]"],
      ["password: \r\n\thunter2 \r\nuser: a", "password: \r\n\t[secret] \r\nuser: a"],
      ['const password =\n  "hunter2 a";', 'const password =\n  "[secret]";'],
      ["const password =\n  'hunter2';", "const password =\n  '[secret]';"],
      ['{"password":\n  "hunter2"}', '{"password":\n  "[secret]"}'],
      ["gh api -H 'authorization: token abc123' /user", "gh api -H 'authorization: token [secret]' /user"],
      ["Proxy-Authorization: Negotiate abc123", "Proxy-Authorization: Negotiate [secret]"],
      ["Authorization: abc123", "Authorization: [secret]"],
      ["curl -u admin:hunter2 https://x", "curl -u admin:[secret] https://x"],
      ["curl --user=admin:hunter2 https://x", "curl --user=admin:[secret] https://x"],
      ["https://acct.blob.core.windows.net/c?sv=2024&sig=abc%3D&se=2026", "https://acct.blob.core.windows.net/c?sv=2024&sig=[secret]&se=2026"],
      ["https://s3.example.com/k?X-Amz-Signature=abc123", "https://s3.example.com/k?X-Amz-Signature=[secret]"],
      ["https://maps.example.com/api?key=AIzaabc&q=x", "https://maps.example.com/api?key=[secret]&q=x"],
      ["aws_secret_access_key = abc123", "aws_secret_access_key = [secret]"],
    ];
    for (const [text, expected] of cases) expect(redact(text), text).toBe(expected);
  });

  it("masks the value of each name of a secret, of each form of a value and of each header", () => {
    const cases: readonly [string, string][] = [
      // Values
      ['{\\"password\\":\\"hunter2 x\\",\\"user\\":\\"a\\"}', '{\\"password\\":\\"[secret]\\",\\"user\\":\\"a\\"}'],
      ['{"password":"a\\"b c","user":"a"}', '{"password":"[secret]","user":"a"}'],
      ['{"password":"ends\\\\","user":"a"}', '{"password":"[secret]","user":"a"}'],
      ['{"password":12345,"user":"a"}', '{"password":[secret],"user":"a"}'],
      ['{"secret":["abcdef","gh]ijkl"],"user":"a"}', '{"secret":[secret],"user":"a"}'],
      ['{"credentials":{"a":"b}","c":[1,{"d":2}]},"user":"a"}', '{"credentials":[secret],"user":"a"}'],
      ["password: |\n  line one\n  line two\nuser: a", "password: [secret]\nuser: a"],
      ["password: >-\r\n  line one\r\n\r\n  line two\r\nuser: a", "password: [secret]\r\nuser: a"],
      ["password=a,b}c]d next", "password=[secret] next"],
      ["password := hunter2", "password := [secret]"],
      ["'password' => 'hunter2'", "'password' => '[secret]'"],
      ['password="cut by a limit', 'password="[secret]'],
      ["/cb?next=%2Fp%3Fpassword%3Dhunter2", "/cb?next=%2Fp%3Fpassword%3D[secret]"],
      ["\u001b[34mpassword\u001b[0m: \u001b[32mhunter2", "\u001b[34mpassword\u001b[0m: \u001b[32m[secret]"],
      // Headers
      ['curl -H "Authorization: Custom abc def" x', 'curl -H "Authorization: [secret]" x'],
      ['Authorization: Digest username="u", response="abc"', "Authorization: Digest [secret]"],
      ["curl -H 'Authorization: AWS4-HMAC-SHA256 Credential=a/b, Signature=ff' x", "curl -H 'Authorization: AWS4-HMAC-SHA256 [secret]' x"],
      ['{"Authorization":"ApiKey abc def","x":1}', '{"Authorization":"ApiKey [secret]","x":1}'],
      ["Authorization: Key=abc", "Authorization: [secret]"],
      ["Authorization: Bearer abc and the rest", "Authorization: Bearer [secret] and the rest"],
      ["Cookie: sid=abc; other=def", "Cookie: [secret]"],
      ['curl -H "Cookie: sid=abc; other=def" x', 'curl -H "Cookie: [secret]" x'],
      ["Set-Cookie: sid=abc; Path=/", "Set-Cookie: [secret]"],
      // The options of commands
      ['curl -u "admin:two words" x', 'curl -u "admin:[secret]" x'],
      [`curl -u 'admin:a"b' x`, "curl -u 'admin:[secret]' x"],
      ['curl -u admin:"two words" x', "curl -u admin:[secret] x"],
      ["curl -uadmin:hunter2 x", "curl -uadmin:[secret] x"],
      ["curl -su admin:hunter2 x", "curl -su admin:[secret] x"],
      ["curl --proxy-user admin:hunter2 x", "curl --proxy-user admin:[secret] x"],
      ["curl --oauth2-bearer abc x", "curl --oauth2-bearer [secret] x"],
      ["sshpass -p hunter2 ssh root@host", "sshpass -p [secret] ssh root@host"],
      ["mysql -u root -phunter2 db", "mysql -u root -p[secret] db"],
      ["mysql -e 'a|b' -phunter2 db", "mysql -e 'a|b' -p[secret] db"],
      ["tokens=12ab", "tokens=[secret]"],
      ["mysqldump -p'two words' db", "mysqldump -p'[secret]' db"],
      ["redis-cli -h host -a hunter2 ping", "redis-cli -h host -a [secret] ping"],
    ];
    for (const [text, expected] of cases) {
      expect(redact(text), text).toBe(expected);
      expect(redact(expected), expected).toBe(expected);
    }
    const misses = ["rsync -avu src:path dst", "mysql -h x -P3306 -p db", "redis-cli -n 1 ping", "bypass=1 compass=2 spin=3 obsession=4", "keys=a", "tokens: 1200", '{"tokens": 1200}', "mysqldump app | ssh -p2222 backup@host", "the header `Authorization: Basic` of HTTP"];
    for (const text of misses) expect(findSecretShapes(text, CONTEXT_SHAPES), text).toEqual([]);
  });

  it("takes more names of secrets from the caller", () => {
    const shapes = contextShapes({ names: ["widget_key", "a.b", ""] });
    expect(Object.isFrozen(shapes)).toBe(true);
    expect(shapes.map((shape) => shape.id)).toEqual(CONTEXT_SHAPES.map((shape) => shape.id));
    const text = 'ACME_WIDGET_KEY=v1 --widget-key v2 {"widgetKey": "v3"} A-B=v4 aXb=v5 password=v6';
    expect(redact(text)).toBe(text.replace("v6", MARK));
    expect(redactSecretShapes(text, { shapes })).toBe(`ACME_WIDGET_KEY=${MARK} --widget-key ${MARK} {"widgetKey": "${MARK}"} A-B=${MARK} aXb=v5 password=${MARK}`);
    expect(contextShapes().map((shape) => shape.pattern.source)).toEqual(CONTEXT_SHAPES.map((shape) => shape.pattern.source));
  });

  it("is in LOG_SHAPES after SECRET_SHAPES", () => {
    expect(LOG_SHAPES).toEqual(all);
    expect(Object.isFrozen(LOG_SHAPES)).toBe(true);
  });

  // This test catches only a pattern with exponential steps. Such a pattern does not come to its end here.
  it("comes to the end of each long text of repeated parts", () => {
    // With a pattern that goes back over each part, this test does not end.
    const parts = ["a-", "key_", "pass", "[", '["a",', '\\"', "\\", " ", "mysql ", "curl -u ", "-u '", "%25", "1;", "password: |\n", '"Authorization: Basic ', "a://", "a://b:", "://a1:@", "eyJaaaaaaaaaa-", "cookie:", "token1"];
    let ended = 0;
    for (const start of ["", "password=", '"password":', "secret: {", "x%", "\u001b[", 'curl -u "']) {
      for (const part of parts) {
        findSecretShapes(start + part.repeat(3000), LOG_SHAPES);
        ended += 1;
      }
    }
    expect(ended).toBe(7 * parts.length);
  });

  it("passes the near misses: names that hold no secret, a flag with no value, a URL with no password", () => {
    const misses = [
      "PWD=/home/u ls",
      "sort_key=name monkey=1 max_tokens=100 token_type=bearer password_hash=x",
      "gh auth login --with-token < token.txt",
      "tool --token-file /run/t --no-password --verbose",
      "tool --password | tee",
      "Authorization: Basic",
      "https://github.com/o/r ssh://git@github.com/o/r http://localhost:8080/x",
      "http://localhost:3000/@fs/x http://[::1]:80/@id/x https://x-access-token@host/o ssh://deploy-user-of-ci@host/o",
      "the tokens of the job",
      'password=""',
    ];
    for (const text of misses) expect(findSecretShapes(text, CONTEXT_SHAPES), text).toEqual([]);
  });

  it("gives the span of the value only, in the order of the text", () => {
    const text = "a --token v1 b=1 password=v2";
    expect(findSecretShapes(text, CONTEXT_SHAPES)).toEqual([
      { shape: "secret-flag", start: 10, end: 12 },
      { shape: "secret-parameter", start: 26, end: 28 },
    ]);
  });

  /** A template of each shape, with the value in its place. */
  const TEMPLATES: readonly (readonly [string, (value: string) => string])[] = [
    ["secret-parameter", (value) => `https://h/p?x=1&access_token=${value}&y=2`],
    ["secret-parameter", (value) => `GITHUB_TOKEN=${value}`],
    ["secret-parameter", (value) => `X-Api-Key: ${value}`],
    ["secret-flag", (value) => `--password ${value}`],
    ["url-password", (value) => `git clone https://user:${value}@github.com/o/r.git`],
    ["authorization", (value) => `-H "Authorization: Bearer ${value}"`],
    ["user-password", (value) => `curl -u admin:${value} https://h`],
  ];

  /** The quoted templates. Their value can hold a space, `&` and `#`. */
  const QUOTED: readonly (readonly [string, (value: string) => string])[] = [
    ["secret-parameter", (value) => `{"clientSecret": "${value}"}`],
    ["secret-flag", (value) => `--auth-token '${value}'`],
  ];

  /** Seeded values from the letters of tokens. Each starts with `q`, which no seeded noise string has. */
  function values(seed: string, count: number): string[] {
    const r = random(seed);
    const letters = [..."ABCDEFGHJKLMNPQRSTUVWXYbcdefghijkmnopqrstuvwxyz12345678_.~+=-"];
    return Array.from({ length: count }, () => `q${Array.from({ length: r.int(7, 40) }, () => r.pick(letters)).join("")}`);
  }

  it("finds the value of each template between two seeded strings, and changes only the value", () => {
    const texts = strings("text/context-shapes/noise", 100);
    for (const text of texts) expect(findSecretShapes(text, CONTEXT_SHAPES), text).toEqual([]);
    const secrets = values("text/context-shapes/values", texts.length);
    for (const [index, before] of texts.entries()) {
      const after = texts[(index + 1) % texts.length] ?? "";
      const value = secrets[index] ?? "q";
      const cases = [
        ...TEMPLATES.map(([id, template]) => [id, template, value] as const),
        ...QUOTED.map(([id, template]) => [id, template, `${value} & #${value}`] as const),
      ];
      for (const [id, template, secret] of cases) {
        const text = `${before} ${template(secret)} ${after}`;
        const start = before.length + 1 + template(secret).indexOf(secret);
        expect(findSecretShapes(text, CONTEXT_SHAPES), text).toEqual([{ shape: id, start, end: start + secret.length }]);
        expect(redact(text)).toBe(`${before} ${template(MARK)} ${after}`);
      }
    }
  });

  it("gives the same text on a second pass", () => {
    const texts = strings("text/context-shapes/twice", 100);
    const secrets = values("text/context-shapes/twice-values", texts.length);
    for (const [index, before] of texts.entries()) {
      for (const [, template] of [...TEMPLATES, ...QUOTED]) {
        const once = redactSecretShapes(`${before} ${template(secrets[index] ?? "q")}`, { shapes: all });
        expect(redactSecretShapes(once, { shapes: all })).toBe(once);
      }
    }
  });

  it("takes the span of the group secret of a shape, and skips a match where that group is empty or does not match", () => {
    const shapes: SecretShape[] = [{ id: "k", label: "k", pattern: /k(?:=(?<secret>\d*))?/ }];
    expect(findSecretShapes("k=12 k k= x", shapes)).toEqual([{ shape: "k", start: 2, end: 4 }]);
    expect(redactSecretShapes("k=12", { shapes })).toBe(`k=${MARK}`);
  });
});

describe("the shape url-password", () => {
  const spans = (text: string): string[] =>
    findSecretShapes(
      text,
      CONTEXT_SHAPES.filter((shape) => shape.id === "url-password"),
    ).map((match) => text.slice(match.start, match.end));

  it("reads the scheme before the password, as a match from the start of the scheme does", () => {
    expect(spans("git+https://u:pw1@h and HTTPS://:pw2@h")).toEqual(["pw1", "pw2"]);
    expect(spans(`${"a+".repeat(50)}https://u:pw@h`)).toEqual(["pw"]);
    // A letter after a "+" starts a scheme too, and a digit does not.
    expect(spans("1+https://u:pw@h")).toEqual(["pw"]);
    for (const text of ["://u:pw@h", "1://u:pw@h", "_https://u:pw@h", "1https://u:pw@h", ".https://u:pw@h"]) expect(spans(text), text).toEqual([]);
  });
});

describe("REFUSE_SHAPES", () => {
  const refuse = [...SECRET_SHAPES, ...REFUSE_SHAPES];
  const kinds = (text: string): string[] => findSecretShapes(text, refuse).map((match) => match.shape);

  it("is frozen, and each id is new among the shapes of a refusal", () => {
    expect(Object.isFrozen(REFUSE_SHAPES)).toBe(true);
    for (const shape of REFUSE_SHAPES) expect(Object.isFrozen(shape)).toBe(true);
    const ids = refuse.map((shape) => shape.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("refuses a secret in a real command line, and gives the span of the secret only", () => {
    const cases: readonly [string, string, string][] = [
      ["mysql --password=hunter2 -u root", "secret-parameter", "hunter2"],
      ["node cli.js --token abc123 --verbose", "secret-flag", "abc123"],
      ['node cli.js --token "abc 123" --verbose', "secret-flag", "abc 123"],
      ["PGPASSWORD=hunter2 psql -h db", "secret-parameter", "hunter2"],
      ["git clone https://user:hunter2@github.com/o/r.git", "url-password", "hunter2"],
      ['curl -H "Authorization: Basic dXNlcjpwYXNz" x', "authorization", "dXNlcjpwYXNz"],
      ["curl -u admin:hunter2 https://x", "user-password", "hunter2"],
      ["sshpass -p hunter2 ssh root@host", "sshpass-password", "hunter2"],
      ["sshpass -v -p'hunter2' ssh host", "sshpass-password", "hunter2"],
      ["mysql -phunter2 db", "client-password", "hunter2"],
      [`curl -d ${"aB3".repeat(11)} https://x`, "opaque-token", "aB3".repeat(11)],
    ];
    for (const [text, id, secret] of cases) {
      const start = text.indexOf(secret);
      expect(findSecretShapes(text, REFUSE_SHAPES), text).toContainEqual({ shape: id, start, end: start + secret.length });
    }
  });

  it("passes a value that names the place of a secret: a variable, a placeholder, a file or a path", () => {
    const passes = [
      'mysql --password="$DB_PASSWORD" -u root',
      'mysql --password="$DB_PASSWORD and more" -u root',
      "node cli.js --token '<a token of the site>'",
      "node cli.js --token ${TOKEN} --verbose",
      "node cli.js --token <token> --verbose",
      "set PASSWORD=%PASSWORD%",
      "tool --api-key {{api_key}}",
      "tool --private-key /run/secrets/key --ssh-key ~/.ssh/id_ed25519 --auth-file ./auth.json",
      "curl -d @body.json --user=admin:$PASS https://x",
      "git clone https://user:$TOKEN@github.com/o/r.git",
      'curl -H "Authorization: Bearer $TOKEN" x',
      "sshpass -f ~/.pw ssh host",
      "sshpass -e ssh -p 22 host",
      'mysql -p"$DB_PASSWORD" db',
      'curl -H "Authorization: Bearer  $TOKEN" x',
      'password:  "$DB_PASSWORD"',
      'curl -u admin:"$PASS" https://x',
      "ssh -t user@agents-1 sudo -iu agent claude auth login",
      "git checkout 0123456789abcdef0123456789abcdef01234567",
      "tool --password | tee",
      "gh auth login --with-token < token.txt",
    ];
    for (const text of passes) expect(kinds(text), text).toEqual([]);
  });

  it("refuses what CONTEXT_SHAPES finds, unless the value starts with the mark of a place (property, seeded)", async () => {
    const places = [..."$<%{@/~."];
    await fc.assert(
      fc.property(
        fc.constantFrom("--password ", "--token=", "GITHUB_TOKEN=", "curl -u admin:", "https://user:"),
        fc.stringMatching(/^[A-Za-z0-9_+][A-Za-z0-9_+=-]{0,19}$/),
        fc.constantFrom("", ...places),
        (prefix, value, place) => {
          const text = `${prefix}${place}${value}${prefix.startsWith("https") ? "@host/r" : ""}`;
          const context = findSecretShapes(text, CONTEXT_SHAPES).length > 0;
          const refused = findSecretShapes(text, REFUSE_SHAPES).length > 0;
          return place === "" ? refused === context && refused : !refused;
        },
      ),
      { seed: seedOf("text/refuse-shapes/places"), numRuns: 300 },
    );
  });
});

describe("isSecretName", () => {
  it("knows the names of secrets by their last word, with no case", () => {
    const names = ["GITHUB_TOKEN", "PGPASSWORD", "accessToken", "X-Api-Key", "client_secret", "MYSQL_PWD", "key", "sig", "X-Amz-Signature", "passphrase", "auth"];
    names.push("DB_PASS", "SMTP_PASS", "TS_AUTHKEY", "auth_key", "JWT", "PASSCODE", "PIN", "PASSWORDS", "tokens", "GH_PAT", "deploy_key", "AccountKey", "storage_key");
    names.push("session_key", "bearer", "session", "token_value", "password1", "TOKEN_1", "Cookie", "Set-Cookie", "Authorization", "access_tokens", "api.keys");
    for (const name of names) expect(isSecretName(name), name).toBe(true);
    const others = ["PWD", "sort_key", "monkey", "max_tokens", "bypass", "compass", "spin", "path", "token_type", "password_hash", "name", "", "keys", "GITHUB_TOKEN "];
    for (const name of others) expect(isSecretName(name), name).toBe(false);
    expect(isSecretName("ACME-Widget-Key", { names: ["widget_key"] })).toBe(true);
    expect(isSecretName("widget", { names: ["widget_key"] })).toBe(false);
  });

  it("agrees with the shape secret-parameter for each seeded name", () => {
    const r = random("text/context-shapes/names");
    const words = ["token", "key", "api_key", "pwd", "secret", "name", "sig", "auth", "sort", "PASSWORD", "Monkey", "x"];
    for (let index = 0; index < 500; index += 1) {
      const name = Array.from({ length: r.int(1, 3) }, () => r.pick(words)).join(r.pick(["_", "-", ".", ""]));
      const found = findSecretShapes(`${name}=v`, CONTEXT_SHAPES).length > 0;
      expect(found, name).toBe(isSecretName(name));
    }
  });
});
