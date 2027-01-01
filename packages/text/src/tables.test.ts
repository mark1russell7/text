import { describe, expect, it } from "vitest";
import { bm25Index, bm25Rank, bm25RankTerms } from "./bm25.ts";
import { scanHtml } from "./html.ts";
import { pad, truncate } from "./length.ts";
import { textLines } from "./lines.ts";
import { splitPassages } from "./passage.ts";
import { pluralOf } from "./plural.ts";
import { ANONYMOUS_HOME_NAMES, CONTEXT_SHAPES, findHomeFolders, isSecretName, redactAddressUsers, redactHomeFolders, redactSecretShapes, redactSecrets, redactValue } from "./redact.ts";
import { slugOf } from "./slug.ts";

/**
 * The rows of each table, written again by hand. A property test reads the rows of the source, so it stays green when a row
 * goes away. These tests do not.
 */
const words = (text: string): string[] => text.split(" ");
const hidden = (text: string): string => redactSecretShapes(text, { shapes: CONTEXT_SHAPES });

describe("the rows of the names of secrets", () => {
  it.each(words("token secret secrets password passwords passwd passphrase passcode dbpass smtppass userpass credential credentials signature sig auth cookie jwt bearer token_value secret_value password_value"))(
    "reads %s after any other word",
    (word) => {
      for (const name of [word, `my_${word}`, `x${word}`, `${word}_2`, word.toUpperCase()]) expect(isSecretName(name), name).toBe(true);
      expect(hidden(`${word}=v4lue`)).toBe(`${word}=[secret]`);
    },
  );

  it.each(words("pass pat pin session"))("reads %s alone or after a separator, and not as the end of a word", (word) => {
    for (const name of [word, `my_${word}`, `my-${word}`, `my.${word}`]) expect(isSecretName(name), name).toBe(true);
    expect(isSecretName(`com${word}`)).toBe(false);
  });

  it.each(words("api access account admin auth client decryption deploy encryption hmac license master private secret service session shared signing ssh storage webhook"))("reads %s before key", (word) => {
    for (const name of [`${word}_key`, `${word}Key`, `${word}-keys`, `my_${word}_key`]) expect(isSecretName(name), name).toBe(true);
  });

  it.each(words("access api app auth bearer bot refresh secret session"))("reads %s before tokens", (word) => {
    expect(isSecretName(`${word}_tokens`)).toBe(true);
  });

  it("reads key, tokens and pwd with a prefix by their own rules", () => {
    expect(["key", "tokens", "my_pwd", "DBPWD"].map((name) => isSecretName(name))).toEqual([true, true, true, true]);
    expect(["sort_key", "monkey", "max_tokens", "pwd", "PWD", "keyboard", "tokenizer"].filter((name) => isSecretName(name))).toEqual([]);
    expect(hidden("tokens: 1200")).toBe("tokens: 1200");
  });
});

describe("the rows of the schemes of a credential", () => {
  it.each(words("Basic Bearer Token Negotiate NTLM ApiKey Api-Key Key GenieKey Bot SSWS Splunk DPoP"))("keeps %s and removes the credential", (scheme) => {
    expect(hidden(`Authorization: ${scheme} v4lue.abc-123`)).toBe(`Authorization: ${scheme} [secret]`);
    expect(hidden(`Proxy-Authorization: ${scheme} v4lue.abc-123`)).toBe(`Proxy-Authorization: ${scheme} [secret]`);
  });

  it.each(words("Digest OAuth Hawk AWS4-HMAC-SHA256"))("keeps %s and removes its parameters", (scheme) => {
    expect(hidden(`Authorization: ${scheme} a="v4lue", b="w5"`)).toBe(`Authorization: ${scheme} [secret]`);
  });
});

describe("the rows of the home folders", () => {
  it.each(words("runner runneradmin user username you me name yourname your-name example node ubuntu vscode codespace public default shared"))("names no person with %s", (name) => {
    expect(findHomeFolders(["", "home", name, "x"].join("/"))).toEqual([]);
  });

  it("has no other name", () => {
    expect(ANONYMOUS_HOME_NAMES).toHaveLength(18);
    expect(ANONYMOUS_HOME_NAMES).toContain("all users");
    expect(Object.isFrozen(ANONYMOUS_HOME_NAMES)).toBe(true);
  });
});

describe("the rows of the irregular nouns", () => {
  const FORMS =
    "person people,child children,man men,foot feet,tooth teeth,goose geese,mouse mice,ox oxen,criterion criteria,phenomenon phenomena,datum data," +
    "matrix matrices,vertex vertices,quiz quizzes,leaf leaves,half halves,shelf shelves,self selves,wolf wolves,calf calves,loaf loaves,thief thieves," +
    "knife knives,life lives,wife wives,series series,species species,news news,means means,chassis chassis,aircraft aircraft,sheep sheep,fish fish," +
    "epoch epochs,stomach stomachs,monarch monarchs,potato potatoes,tomato tomatoes,hero heroes,echo echoes,veto vetoes," +
    // The words with a plain "s", and the last part of a longer word
    "human humans,german germans,roman romans,norman normans,ottoman ottomans,talisman talismans,shaman shamans,caiman caimans,tech techs,czech czechs," +
    "grandchild grandchildren,policeman policemen,salesperson salespeople";
  it.each(FORMS.split(",").map((pair) => pair.split(" ") as [string, string]))("gives the plural of %s", (noun, plural) => {
    expect(pluralOf(noun)).toBe(plural);
  });
});

describe("the rows of the elements of HTML", () => {
  it.each(words("script style title textarea xmp iframe noembed noframes"))("reads the content of %s as text with no tags", (name) => {
    const { text, elements } = scanHtml(`<${name}>a<b>c</b></${name}>d<i>e</i>`, { skip: [] });
    expect(elements.map((element) => element.name)).toEqual([name, "i"]);
    expect(text).toContain("a<b>c</b>");
  });

  it.each(words("script style template"))("gives no text of %s by default", (name) => {
    expect(scanHtml(`<${name}>a</${name}>b`).text.trim()).toBe("b");
  });
});

describe("the defaults", () => {
  it("has the marks of the redaction", () => {
    const home = ["", "home", "alex", "x"].join("/");
    expect(redactSecrets("a k3y b", ["k3y"])).toBe("a [secret] b");
    expect(hidden("token=v4lue")).toBe("token=[secret]");
    expect(redactValue(["k3y"], { secrets: ["k3y"] })).toEqual(["[secret]"]);
    expect(redactHomeFolders(home)).toBe("/home/<user>/x");
    expect(redactAddressUsers("alex@example.com git@example.com")).toBe("<user>@example.com git@example.com");
  });

  it("has the lengths of a cut, a slug, a passage and a line", async () => {
    expect(truncate("abcdef", 4)).toBe("abc…");
    expect(pad("a", 3)).toBe("a  ");
    expect(slugOf("a".repeat(61))).toBe("a".repeat(60));
    const words121 = Array.from({ length: 121 }, (_, at) => `w${String(at)}`);
    // No word is in two passages, because the default has no overlap.
    expect(splitPassages(words121.join(" ")).map((passage) => passage.words)).toEqual([120, 1]);
    const read = async (length: number): Promise<number> => {
      let count = 0;
      for await (const line of textLines([new Uint8Array(length).fill(97)])) count += line.length;
      return count;
    };
    expect(await read(1_048_576)).toBe(1_048_576);
    await expect(read(1_048_577)).rejects.toThrow(RangeError);
  });

  it("has the parameters of BM25, and the weight and the least length of a start of a word", () => {
    const corpus = [["apple", "pie"], ["apple", "apple", "tart", "cake"]];
    expect(bm25Rank(bm25Index(corpus), ["apple"])).toEqual(bm25Rank(bm25Index(corpus, { k1: 1.2, b: 0.75 }), ["apple"]));
    const index = bm25Index(corpus);
    const ranked = (prefix: object): unknown => bm25RankTerms(index, [[{ word: "app" }]], { prefix });
    expect(ranked({})).toEqual(ranked({ weight: 0.5, min: 3 }));
    expect(ranked({})).not.toEqual(ranked({ weight: 1, min: 3 }));
    expect(ranked({})).not.toEqual(ranked({ min: 4 }));
  });
});
