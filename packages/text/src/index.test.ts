import { describe, expect, it } from "vitest";
import * as entry from "./index.ts";
import * as base64 from "./base64.ts";
import * as nameCase from "./case.ts";
import * as english from "./english.ts";
import * as englishSearch from "./english-search.ts";
import * as html from "./html.ts";
import * as length from "./length.ts";
import * as lines from "./lines.ts";
import * as links from "./links.ts";
import * as memo from "./memo.ts";
import * as template from "./template.ts";
import * as order from "./order.ts";
import * as parts from "./parts.ts";
import * as passage from "./passage.ts";
import * as plain from "./plain-text.ts";
import * as chain from "./chain.ts";
import * as classNames from "./class-names.ts";
import * as join from "./join.ts";
import * as plural from "./plural.ts";
import * as print from "./print.ts";
import * as redact from "./redact.ts";
import * as references from "./references.ts";
import * as search from "./search.ts";
import * as shell from "./shell.ts";
import * as slug from "./slug.ts";
import * as typo from "./typo.ts";
import * as wordPairs from "./word-pairs.ts";

describe("the entries", () => {
  it("export the names of the API report", () => {
    expect(Object.keys(entry).sort()).toEqual([
      "countOf",
      "errorMessage",
      "escapeAttribute",
      "escapeHtml",
      "escapeMarkdown",
      "escapeRegExp",
      "escapeWorkflowData",
      "escapeWorkflowProperty",
      "searchKey",
      "wordSearch",
    ]);
    expect(Object.keys(redact).sort()).toEqual([
      "ANONYMOUS_HOME_NAMES",
      "CONTEXT_SHAPES",
      "LOG_SHAPES",
      "REFUSE_SHAPES",
      "SECRET_SHAPES",
      "contextShapes",
      "findHomeFolders",
      "findSecretShapes",
      "findSecretShapesInValue",
      "isSecretName",
      "redactAddressUsers",
      "redactHomeFolders",
      "redactSecretShapes",
      "redactSecrets",
      "redactValue",
    ]);
    expect(Object.keys(length).sort()).toEqual(["pad", "textLength", "truncate"]);
    expect(Object.keys(parts).sort()).toEqual(["partsAt", "partsOf"]);
    expect(Object.keys(order).sort()).toEqual(["compareCodePoints", "compareCodeUnits"]);
    expect(Object.keys(html).sort()).toEqual(["HTML_SKIP", "scanHtml"]);
    expect(Object.keys(references).sort()).toEqual(["decodeReferences"]);
    expect(Object.keys(plain).sort()).toEqual(["plainText"]);
    expect(Object.keys(english).sort()).toEqual(["agoOf", "countOf", "durationOf", "listOf"]);
    expect(Object.keys(englishSearch).sort()).toEqual(["ENGLISH_STOP_WORDS", "sStem"]);
    expect(Object.keys(shell).sort()).toEqual(["escapeShell"]);
    expect(Object.keys(print).sort()).toEqual(["createPrinter"]);
    expect(Object.keys(chain).sort()).toEqual(["ERROR_CHAIN_DEPTH", "errorChain", "errorCode"]);
    expect(Object.keys(nameCase).sort()).toEqual(["camelCase", "caseWords", "kebabCase", "lowerFirst", "pascalCase", "sentenceCase", "snakeCase", "titleCase", "upperFirst"]);
    expect(Object.keys(plural)).toEqual(["pluralOf"]);
    expect(Object.keys(classNames)).toEqual(["classNames"]);
    expect(Object.keys(join)).toEqual(["joinPresent"]);
    expect(Object.keys(links)).toEqual(["textLinks"]);
    expect(Object.keys(base64).sort()).toEqual(["base64Size", "decodeBase64", "decodeBase64Url", "encodeBase64", "encodeBase64Url"]);
    expect(Object.keys(template).sort()).toEqual(["fillTemplate", "templateVariables"]);
    expect(Object.keys(passage).sort()).toEqual(["findPassage", "passageFinder", "passageKey", "splitPassages"]);
    expect(Object.keys(search).sort()).toEqual(["cosineSimilarity", "inverseDocumentFrequency", "matchKey", "rankDocuments", "rankerOf", "searchKey", "searchWords", "termVector", "wordSearch"]);
    expect(Object.keys(typo).sort()).toEqual(["editDistance", "typoEdits", "typoSearch"]);
    expect(Object.keys(lines).sort()).toEqual(["DEFAULT_MAX_LINE_LENGTH", "placeAt", "textLines"]);
    expect(Object.keys(slug)).toEqual(["slugOf"]);
    expect(Object.keys(memo).sort()).toEqual(["TEXT_MEMO_MAX", "graphemeCut", "textMemo"]);
    expect(Object.keys(wordPairs).sort()).toEqual(["NO_PAIR_SCORE", "wordPairs"]);
  });
});
