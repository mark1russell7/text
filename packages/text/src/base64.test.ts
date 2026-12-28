import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { base64Size, decodeBase64, decodeBase64Url, encodeBase64, encodeBase64Url } from "./base64.ts";

// A fixed seed: each run draws the same bytes, so a change of a result is a change of the code.
const RUNS = { numRuns: 500, seed: 20_261_222 };
const bytesArb = fc.uint8Array({ maxLength: 80 });
const list = (bytes: Uint8Array | undefined): number[] | undefined => (bytes === undefined ? undefined : Array.from(bytes));

describe("base64", () => {
  it("gives the vectors of RFC 4648, section 10", () => {
    const vectors = { "": "", f: "Zg==", fo: "Zm8=", foo: "Zm9v", foob: "Zm9vYg==", fooba: "Zm9vYmE=", foobar: "Zm9vYmFy" };
    for (const [plain, text] of Object.entries(vectors)) {
      const bytes = new TextEncoder().encode(plain);
      expect(encodeBase64(bytes)).toBe(text);
      expect(list(decodeBase64(text))).toEqual(list(bytes));
      expect(base64Size(text)).toBe(bytes.length);
      expect(encodeBase64Url(bytes)).toBe(text.replaceAll("=", ""));
    }
  });

  it("agrees with Buffer of Node.js on each list of bytes, and the decode gives the bytes", async () => {
    await fc.assert(
      fc.property(bytesArb, (bytes) => {
        const text = encodeBase64(bytes);
        const url = encodeBase64Url(bytes);
        expect(text).toBe(Buffer.from(bytes).toString("base64"));
        expect(url).toBe(Buffer.from(bytes).toString("base64url"));
        expect(list(decodeBase64(text))).toEqual(list(bytes));
        expect(list(decodeBase64Url(url))).toEqual(list(bytes));
        expect(base64Size(text)).toBe(bytes.length);
      }),
      RUNS,
    );
  });

  it("accepts a text only when it is the text of its bytes", async () => {
    // Buffer decodes almost each text. A text is canonical when Buffer encodes the decoded bytes to the same text.
    const near = fc.string({ unit: fc.constantFrom(..."ABQgwZz019+/-_= \n"), maxLength: 9 });
    let accepted = 0;
    await fc.assert(
      fc.property(near, (text) => {
        const standard = Buffer.from(text, "base64");
        const url = Buffer.from(text, "base64url");
        expect(list(decodeBase64(text))).toEqual(standard.toString("base64") === text ? list(standard) : undefined);
        expect(list(decodeBase64Url(text))).toEqual(url.toString("base64url") === text ? list(url) : undefined);
        if (decodeBase64(text) !== undefined && text !== "") accepted += 1;
      }),
      { ...RUNS, numRuns: 5000 },
    );
    expect(accepted).toBeGreaterThan(50);
  });

  it("refuses the other forms of a text", () => {
    for (const text of ["A", "AB", "ABC", "AB=", "A===", "AB==AB==", "ab-_", "AB C", "AB\n==", "QR==", "QUJ=", "é", "QQ==\0"]) {
      expect(decodeBase64(text), JSON.stringify(text)).toBeUndefined();
    }
    for (const text of ["A", "QQ==", "QQ=", "ab+/", "QR", "QUJ", "Q Q", "é"]) {
      expect(decodeBase64Url(text), JSON.stringify(text)).toBeUndefined();
    }
    expect(list(decodeBase64("QQ=="))).toEqual([65]);
    expect(list(decodeBase64Url("QQ"))).toEqual([65]);
  });

  it("encodes and decodes more bytes than one block", () => {
    const bytes = new Uint8Array(0x8000 * 3 + 5).map((_, at) => (at * 7) % 256);
    const text = encodeBase64(bytes);
    expect(text).toBe(Buffer.from(bytes).toString("base64"));
    expect(Buffer.from(decodeBase64(text)!).equals(Buffer.from(bytes))).toBe(true);
  });

  it("reads a view of a larger buffer, and gives bytes with their own buffer", () => {
    const view = new Uint8Array([1, 2, 3, 4, 5]).subarray(1, 4);
    expect(encodeBase64(view)).toBe("AgME");
    expect(decodeBase64("AgME")!.buffer.byteLength).toBe(3);
  });
});
