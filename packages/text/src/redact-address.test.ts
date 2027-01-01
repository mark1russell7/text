import { seedOf } from "@mark1russell7/rigor-generators";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ANONYMOUS_HOME_NAMES, redactAddressUsers } from "./redact.ts";

describe("redactAddressUsers", () => {
  it("puts <user> in place of the user of each form of an address", () => {
    expect(redactAddressUsers("ssh alex@server.example")).toBe("ssh <user>@server.example");
    expect(redactAddressUsers("scp a.txt alex.smith@10.0.0.7:/srv")).toBe("scp a.txt <user>@10.0.0.7:/srv");
    expect(redactAddressUsers("mail to: a.lex+tag@example.com, blair@example.org")).toBe("mail to: <user>@example.com, <user>@example.org");
    expect(redactAddressUsers("mailto:alex@example.com")).toBe("mailto:<user>@example.com");
    expect(redactAddressUsers("ssh://alex@host:22/x")).toBe("ssh://<user>@host:22/x");
    expect(redactAddressUsers("ssh jörg@host")).toBe("ssh <user>@host");
  });

  it("finds a user with a special character or a combining mark, a host in brackets and the form %40", () => {
    expect(redactAddressUsers("mail o'brien@example.com")).toBe("mail <user>@example.com");
    for (const user of ["a!b", "a#b", "a*b", "a^b", "a~b", "jo\u0308rg"]) expect(redactAddressUsers(`to ${user}@host`), user).toBe("to <user>@host");
    expect(redactAddressUsers("alex@[192.0.2.1] alex@[IPv6:2001:db8::1]")).toBe("<user>@[192.0.2.1] <user>@[IPv6:2001:db8::1]");
    expect(redactAddressUsers("ssh alex@_gateway")).toBe("ssh <user>@_gateway");
    expect(redactAddressUsers("https://h.example/u?mail=alex%40example.com&x=1")).toBe("https://h.example/u?mail=<user>%40example.com&x=1");
  });

  it("keeps a quote or a mark before a user, and each character that separates the words of a command", () => {
    for (const before of ["'", "!", "#", "*", "~", "/", "=", "&", "?", "{", "|", "`", "$"]) {
      expect(redactAddressUsers(`x ${before}alex@host`), before).toBe(`x ${before}<user>@host`);
    }
    expect(redactAddressUsers("ssh 'alex'@host")).toBe("ssh 'alex'@host");
  });

  it("gives one mark for the name and the password of a URL", () => {
    expect(redactAddressUsers("https://alex:hunter2@example.com/r")).toBe("https://<user>@example.com/r");
    expect(redactAddressUsers("https://alex:@example.com")).toBe("https://<user>@example.com");
    // The password goes to the last @ before the host.
    expect(redactAddressUsers("https://alex:hun@ter2@example.com/r")).toBe("https://<user>@example.com/r");
    // The name git names no person, but its password is not a name
    expect(redactAddressUsers("https://git:hunter2@example.com")).not.toContain("hunter2");
  });

  it("keeps git, each name that names no person, and each name of the caller, in each case", () => {
    for (const name of ["git", ...ANONYMOUS_HOME_NAMES.filter((one) => !one.includes(" "))]) {
      for (const user of [name, name.toUpperCase()]) expect(redactAddressUsers(`ssh ${user}@host`)).toBe(`ssh ${user}@host`);
    }
    expect(redactAddressUsers("ssh deploy@host")).toBe("ssh <user>@host");
    expect(redactAddressUsers("ssh Deploy@host", { anonymous: ["deploy"] })).toBe("ssh Deploy@host");
  });

  it("changes no text with no user before the @", () => {
    for (const text of ["", "@types/node", "npm i @scope/name", "a @ b", "alex@", "alex@-host", "git@github.com:a/b.git", "http://host:80/x", "user:@"]) {
      expect(redactAddressUsers(text)).toBe(text);
    }
  });

  it("takes the mark as text, also with a dollar sign", () => {
    expect(redactAddressUsers("ssh alex@host and https://a:b@host", { mark: "$&" })).toBe("ssh $&@host and https://$&@host");
  });

  it("keeps the host and the rest of the text, and a second redaction changes nothing", async () => {
    const user = fc.stringMatching(/^[a-z][a-z0-9._+-]{0,8}$/).filter((name) => name !== "git" && !ANONYMOUS_HOME_NAMES.includes(name));
    const host = fc.stringMatching(/^[a-z0-9][a-z0-9.-]{0,8}$/);
    await fc.assert(
      fc.property(user, host, (name, at) => {
        const once = redactAddressUsers(`run "${name}@${at}" now`);
        expect(once).toBe(`run "<user>@${at}" now`);
        expect(redactAddressUsers(once)).toBe(once);
      }),
      { seed: seedOf("text/redact-address/host") },
    );
    await fc.assert(
      fc.property(fc.string({ unit: fc.constantFrom("a", "@", "/", ":", ".", " ", "<", ">", "é", "'", "!", "%40", "[", "_") }), (text) => {
        const once = redactAddressUsers(text);
        expect(redactAddressUsers(once)).toBe(once);
      }),
      { seed: seedOf("text/redact-address/twice"), numRuns: 1000 },
    );
  });

  it("takes linear time for a long run with no @", () => {
    const long = "a".repeat(200_000);
    expect(redactAddressUsers(long)).toBe(long);
    expect(redactAddressUsers(`//${long}:${long}`)).toHaveLength(400_003);
    for (const part of ["a'", "a%40", "%40", "'", "//a:@", "@a", "a\u0308!"]) expect(redactAddressUsers(part.repeat(50_000)).length, part).toBeGreaterThan(0);
  });
});
