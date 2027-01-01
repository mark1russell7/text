import { runInNewContext } from "node:vm";
import { random } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { strings } from "../test/strings.ts";
import { ERROR_CHAIN_DEPTH, errorChain, errorCode } from "./chain.ts";
import { errorMessage } from "./index.ts";

describe("errorMessage", () => {
  it("gives the message of an Error and of its subclasses", () => {
    expect(errorMessage(new Error("boom"))).toBe("boom");
    expect(errorMessage(new TypeError("bad type"))).toBe("bad type");
    expect(errorMessage(new AggregateError([], "all failed"))).toBe("all failed");
  });

  it("gives the name of an error with an empty message", () => {
    expect(errorMessage(new Error(""))).toBe("Error");
    expect(errorMessage(new TypeError())).toBe("TypeError");
    expect(errorMessage(new AggregateError([new Error("inner")]))).toBe("AggregateError");
    expect(errorMessage(Object.assign(new AggregateError([]), { code: "ECONNREFUSED" }))).toBe("AggregateError");
    expect(errorMessage(runInNewContext("new RangeError()"))).toBe("RangeError");
    expect(errorMessage(new DOMException("", "AbortError"))).toBe("AbortError");
    expect(errorMessage({ message: "" })).toBe("");
    expect(errorMessage({ message: "", name: null })).toBe("");
    expect(errorMessage("")).toBe("");
  });

  it("gives the message of an Error from another realm", () => {
    const error: unknown = runInNewContext("new Error('boom')");
    // The test is of the structural check only when instanceof is false.
    expect(error instanceof Error).toBe(false);
    expect(errorMessage(error)).toBe("boom");
    expect(errorMessage(runInNewContext("new RangeError('far')"))).toBe("far");
  });

  it("gives the message text of an object that is not an Error", () => {
    expect(errorMessage({ message: "plain" })).toBe("plain");
    expect(errorMessage({ message: 42 })).toBe("[object Object]");
  });

  it("gives String(message) for an Error with a message that is not a text", () => {
    expect(errorMessage(Object.assign(new Error("x"), { message: 42 }))).toBe("42");
    expect(errorMessage(Object.assign(new Error("x"), { message: undefined }))).toBe("undefined");
  });

  it("gives String(message) for an Error from another realm with a message that is not a text", () => {
    const error: unknown = runInNewContext("const e = new Error('x'); e.message = 42; e");
    expect(error instanceof Error).toBe(false);
    expect(errorMessage(error)).toBe("42");
    expect(errorMessage(runInNewContext("const e = new TypeError('x'); e.message = null; e"))).toBe("null");
  });

  it("gives String(value) for each other value", () => {
    expect(errorMessage("text")).toBe("text");
    expect(errorMessage(42)).toBe("42");
    expect(errorMessage(10n)).toBe("10");
    expect(errorMessage(true)).toBe("true");
    expect(errorMessage(undefined)).toBe("undefined");
    expect(errorMessage(null)).toBe("null");
    expect(errorMessage(Symbol("s"))).toBe("Symbol(s)");
    expect(errorMessage({ toString: () => "custom" })).toBe("custom");
    expect(errorMessage([1, 2])).toBe("1,2");
  });

  it("does not throw when String throws", () => {
    expect(errorMessage(Object.create(null))).toBe("[object Object]");
    expect(
      errorMessage({
        toString() {
          throw new Error("no");
        },
      }),
    ).toBe("[object Object]");
    const getter = new Error("x");
    Object.defineProperty(getter, "message", {
      get() {
        throw new Error("no");
      },
    });
    expect(errorMessage(getter)).toBe("[object Error]");
    const message = Object.assign(new Error("x"), { message: Object.create(null) as unknown });
    expect(errorMessage(message)).toBe("[object Error]");
  });

  it("gives [object] for a revoked Proxy", () => {
    const { proxy, revoke } = Proxy.revocable({}, {});
    revoke();
    expect(errorMessage(proxy)).toBe("[object]");
  });

  it("gives each text, and the message of an Error of each text", () => {
    for (const text of strings("errorMessage", 500)) {
      expect(errorMessage(text)).toBe(text);
      expect(errorMessage(new Error(text))).toBe(text === "" ? "Error" : text);
    }
  });
});

describe("errorChain", () => {
  it("gives the cause of a failed fetch after its message", () => {
    const cause = Object.assign(new Error("getaddrinfo ENOTFOUND files.example.test"), { code: "ENOTFOUND" });
    expect(errorChain(new TypeError("fetch failed", { cause }))).toBe("fetch failed: getaddrinfo ENOTFOUND files.example.test");
    const tls = Object.assign(new Error("unable to verify the first certificate"), { code: "UNABLE_TO_VERIFY_LEAF_SIGNATURE" });
    expect(errorChain(new TypeError("fetch failed", { cause: tls }))).toBe("fetch failed: unable to verify the first certificate (UNABLE_TO_VERIFY_LEAF_SIGNATURE)");
  });

  it("gives the code and the errors of an AggregateError with no message", () => {
    const errors = [new Error("connect ETIMEDOUT 192.0.2.1:443"), new Error("connect ENETUNREACH 2001:db8::1:443"), new Error("c"), new Error("d")];
    const cause = Object.assign(new AggregateError(errors, ""), { code: "ETIMEDOUT" });
    expect(errorChain(new TypeError("fetch failed", { cause }))).toBe("fetch failed: (ETIMEDOUT) [connect ETIMEDOUT 192.0.2.1:443, connect ENETUNREACH 2001:db8::1:443, c, and 1 more]");
  });

  it("gives the message alone for a value with no cause, and does not repeat a link", () => {
    expect(errorChain(new Error("boom"))).toBe("boom");
    expect(errorChain("timeout")).toBe("timeout");
    expect(errorChain(null)).toBe("null");
    expect(errorChain(undefined)).toBe("undefined");
    expect(errorChain(new Error("same", { cause: new Error("same") }))).toBe("same");
  });

  it("gives no name for an empty link, and the name for a chain with no text", () => {
    expect(errorChain(new Error("", { cause: new Error("why") }))).toBe("why");
    expect(errorChain(new Error("outer", { cause: new Error("") }))).toBe("outer");
    expect(errorChain(new AggregateError([new Error("a"), new Error(""), new Error("b")]))).toBe("[a, b]");
    expect(errorChain(new TypeError("", { cause: new Error("") }))).toBe("TypeError");
    expect(errorChain("")).toBe("");
  });

  it("stops at a cycle and after the depth limit", () => {
    const a = new Error("a");
    const b = new Error("b", { cause: a });
    Object.assign(a, { cause: b });
    expect(errorChain(a)).toBe("a: b");
    let deep: Error = new Error("0");
    for (let index = 1; index <= ERROR_CHAIN_DEPTH + 3; index += 1) deep = new Error(String(index), { cause: deep });
    expect(errorChain(deep)).toBe("8: 7: 6: 5: 4: 3: and more causes");
    let exact: Error = new Error("0");
    for (let index = 1; index <= ERROR_CHAIN_DEPTH; index += 1) exact = new Error(String(index), { cause: exact });
    expect(errorChain(exact)).toBe("5: 4: 3: 2: 1: 0");
  });

  it("gives the causes and the code of each error of an AggregateError, and tells how many more there are", () => {
    const inner = Object.assign(new Error("connect", { cause: new Error("no route") }), { code: "EHOSTUNREACH" });
    expect(errorChain(new AggregateError([inner, new Error("b")], "all failed"))).toBe("all failed [connect (EHOSTUNREACH): no route, b]");
    const many = ["a", "b", "c", "d", "e"].map((text) => new Error(text));
    expect(errorChain(new AggregateError(many, "all failed", { cause: new Error("why") }))).toBe("all failed [a, b, c, and 2 more]: why");
    expect(errorChain(new AggregateError(many.slice(0, 3)))).toBe("[a, b, c]");
    expect(errorChain(new AggregateError([undefined, null, "text"]))).toBe("[undefined, null, text]");
  });

  it("ends for errors that hold each other, and for a deep tree of errors", () => {
    const outer = new AggregateError([], "outer");
    outer.errors = [Object.assign(new Error("inner"), { cause: outer }), outer];
    expect(errorChain(outer)).toBe("outer [inner]");
    let tree: Error = new Error("leaf");
    for (let index = 0; index < 50; index += 1) tree = new AggregateError([tree], String(index));
    expect(errorChain(tree)).toBe("49 [48 [47 [46 [45 [44 [and more causes]]]]]]");
  });

  it("does not throw for a cause getter that throws or for a revoked Proxy", () => {
    const bad = new Error("outer");
    Object.defineProperty(bad, "cause", {
      get() {
        throw new Error("no");
      },
    });
    expect(errorChain(bad)).toBe("outer");
    const { proxy, revoke } = Proxy.revocable({}, {});
    revoke();
    expect(errorChain(proxy)).toBe("[object]");
  });
});

describe("errorCode", () => {
  const coded = (code: unknown, cause?: unknown): Error => Object.assign(new Error("x", { cause }), { code });
  /** This function puts `count` errors with no code before a value. */
  const under = (value: unknown, count: number): unknown => {
    let error = value;
    for (let index = 0; index < count; index += 1) error = new Error(String(index), { cause: error });
    return error;
  };

  it("gives the code of the value, of its cause and of the cause of its cause", () => {
    const refused = coded("ECONNREFUSED");
    expect(errorCode(refused)).toBe("ECONNREFUSED");
    expect(errorCode(new TypeError("fetch failed", { cause: refused }))).toBe("ECONNREFUSED");
    expect(errorCode(new Error("no answer", { cause: new TypeError("fetch failed", { cause: refused }) }))).toBe("ECONNREFUSED");
    expect(errorCode({ cause: { code: "PLAIN" } })).toBe("PLAIN");
    expect(errorCode(runInNewContext("new Error('x', { cause: { code: 'REALM' } })"))).toBe("REALM");
  });

  it("gives the first code of a chain with more than one", () => {
    expect(errorCode(coded("OUTER", coded("INNER")))).toBe("OUTER");
    expect(errorCode(under(coded("OUTER", coded("INNER")), 1))).toBe("OUTER");
  });

  it("goes past a code that is empty or is not a text", () => {
    for (const code of ["", 23, null, undefined, {}, ["E"]]) {
      expect(errorCode(coded(code))).toBeUndefined();
      expect(errorCode(coded(code, coded("INNER")))).toBe("INNER");
    }
  });

  it("gives no code for a chain with no code and for a value that is not an object", () => {
    for (const value of [new Error("boom"), under(new Error("end"), 2), new Error("x", { cause: "ECONNREFUSED" }), "ECONNREFUSED", 42, null, undefined, {}]) {
      expect(errorCode(value)).toBeUndefined();
    }
  });

  it("does not read the errors of an AggregateError", () => {
    expect(errorCode(new AggregateError([coded("INNER")], "all failed"))).toBeUndefined();
    expect(errorCode(Object.assign(new AggregateError([coded("INNER")]), { code: "OWN" }))).toBe("OWN");
  });

  it("stops at a loop of causes, and reads the code of each link of the loop", () => {
    const a = new Error("a");
    const b = new Error("b", { cause: a });
    Object.assign(a, { cause: b });
    expect(errorCode(a)).toBeUndefined();
    Object.assign(b, { code: "IN_LOOP" });
    expect(errorCode(a)).toBe("IN_LOOP");
    const self = new Error("self");
    let reads = 0;
    Object.defineProperty(self, "cause", { get: () => ((reads += 1), self) });
    expect(errorCode(self)).toBeUndefined();
    expect(reads).toBe(1);
  });

  it("gives the code of the last cause in the depth limit, and no code of a chain that is too deep", () => {
    expect(errorCode(under(coded("DEEP"), ERROR_CHAIN_DEPTH))).toBe("DEEP");
    expect(errorCode(under(coded("DEEP"), ERROR_CHAIN_DEPTH + 1))).toBeUndefined();
  });

  it("gives the code of a name in `names`, before the code of the same link", () => {
    const names = { TimeoutError: "TIMEOUT", Empty: "" };
    const timeout = new DOMException("The operation was aborted due to timeout", "TimeoutError");
    expect(errorCode(timeout)).toBeUndefined();
    expect(errorCode(timeout, names)).toBe("TIMEOUT");
    expect(errorCode(new Error("no answer", { cause: timeout }), names)).toBe("TIMEOUT");
    expect(errorCode({ name: "TimeoutError", code: "OWN" }, names)).toBe("TIMEOUT");
    expect(errorCode({ code: "OUTER", cause: timeout }, names)).toBe("OUTER");
    expect(errorCode({ name: "Empty", code: "OWN" }, names)).toBe("OWN");
    expect(errorCode(new Error("x"), names)).toBeUndefined();
  });

  it("does not read a name from the prototype of `names`", () => {
    for (const name of ["constructor", "toString", "__proto__", 0, undefined]) expect(errorCode({ name, code: "OWN" }, {})).toBe("OWN");
    expect(errorCode({ name: "toCode" }, Object.create({ toCode: "INHERITED" }) as Record<string, string>)).toBeUndefined();
  });

  it("does not throw for a getter that throws or for a revoked Proxy", () => {
    const bad = (name: string, value: object): object =>
      Object.defineProperty(value, name, {
        get() {
          throw new Error("no");
        },
      });
    expect(errorCode(bad("code", new Error("x", { cause: coded("INNER") })))).toBe("INNER");
    expect(errorCode(bad("name", coded("OWN")), { Error: "NAMED" })).toBe("OWN");
    expect(errorCode(bad("cause", new Error("x")))).toBeUndefined();
    const { proxy, revoke } = Proxy.revocable({}, {});
    revoke();
    expect(errorCode(proxy, { Error: "NAMED" })).toBeUndefined();
  });

  it("gives the first text code of each seeded chain, as a search in the list of its links", () => {
    const r = random("errorCode");
    for (let run = 0; run < 500; run += 1) {
      const codes = Array.from({ length: r.int(1, ERROR_CHAIN_DEPTH + 4) }, () => r.pick<unknown>(["", 7, undefined, undefined, undefined, "E_A", "E_B"]));
      const error = codes.reduceRight((cause: unknown, code) => coded(code, cause), undefined);
      const want = codes.slice(0, ERROR_CHAIN_DEPTH + 1).find((code) => typeof code === "string" && code !== "");
      expect(errorCode(error), JSON.stringify(codes)).toBe(want);
    }
  });
});
