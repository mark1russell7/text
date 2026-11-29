import { describe, expect, it } from "vitest";
import { DEFAULT_MAX_LINE_LENGTH, textLines } from "./lines.ts";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

/** This helper gives the lines of the chunks. */
async function linesOf(chunks: Iterable<Uint8Array> | AsyncIterable<Uint8Array>, options = {}): Promise<string[]> {
  const out: string[] = [];
  for await (const line of textLines(chunks, options)) out.push(line);
  return out;
}

/** This helper cuts bytes into chunks of `size` bytes. */
function cut(all: Uint8Array, size: number): Uint8Array[] {
  const out: Uint8Array[] = [];
  for (let at = 0; at < all.length; at += size) out.push(all.subarray(at, at + size));
  return out;
}

describe("textLines", () => {
  it("gives each line with no line end, for \\n and \\r\\n", async () => {
    expect(await linesOf([bytes("a,b\r\nc\n\nd")])).toEqual(["a,b", "c", "", "d"]);
  });

  it("gives no empty last line after a final line end, and no line for an empty stream", async () => {
    expect(await linesOf([bytes("a\nb\n")])).toEqual(["a", "b"]);
    expect(await linesOf([])).toEqual([]);
    expect(await linesOf([bytes("")])).toEqual([]);
  });

  it("keeps a \\r with no \\n after it in the line", async () => {
    expect(await linesOf([bytes("a\rb\nc\r")])).toEqual(["a\rb", "c\r"]);
  });

  it("removes a byte order mark at the start only", async () => {
    expect(await linesOf([bytes("﻿id\n﻿x")])).toEqual(["id", "﻿x"]);
  });

  it("gives the same lines for each size of chunk, with characters and line ends cut in two", async () => {
    const text = "stop_id,name\r\nš1,Žižkov — nádraží\r\n東京,駅 🚉\n\nlast";
    const all = bytes(text);
    const expected = text.split("\n").map((line) => line.replace(/\r$/, ""));
    for (let size = 1; size <= all.length; size += 1) expect(await linesOf(cut(all, size))).toEqual(expected);
  });

  it("reads an async stream and stops the read at a break", async () => {
    let read = 0;
    async function* stream(): AsyncGenerator<Uint8Array> {
      for (let index = 0; index < 100; index += 1) {
        read += 1;
        yield bytes(`row ${String(index)}\n`);
      }
    }
    const first: string[] = [];
    for await (const line of textLines(stream())) {
      first.push(line);
      if (first.length === 3) break;
    }
    expect(first).toEqual(["row 0", "row 1", "row 2"]);
    expect(read).toBe(3);
  });

  it("stops at a line longer than the limit, also when the line has no end", async () => {
    await expect(linesOf([bytes("abc\nabcdef\n")], { maxLineLength: 5 })).rejects.toThrow(RangeError);
    await expect(linesOf(cut(bytes("x".repeat(20)), 3), { maxLineLength: 5 })).rejects.toThrow("A line is longer than 5 code units.");
    expect(await linesOf(cut(bytes("abcde\r\nabcde\r\n"), 6), { maxLineLength: 5 })).toEqual(["abcde", "abcde"]);
    await expect(linesOf([bytes("a")], { maxLineLength: 0 })).rejects.toThrow(RangeError);
    expect(DEFAULT_MAX_LINE_LENGTH).toBe(1_048_576);
  });

  it("puts U+FFFD in place of bytes that are not UTF-8, or stops with fatal", async () => {
    const bad = new Uint8Array([0x61, 0xff, 0x0a, 0x62]);
    expect(await linesOf([bad])).toEqual(["a�", "b"]);
    await expect(linesOf([bad], { fatal: true })).rejects.toThrow(TypeError);
    // A character cut at the end of the stream is not UTF-8.
    expect(await linesOf([new Uint8Array([0x61, 0xc5])])).toEqual(["a�"]);
  });
});
