/**
 * The committed list of the differences between the copies of `case-copies.json` and the entry `./case`.
 *
 * A copy that is not in this list gives the output of its home function on each text of the test. A copy in this list
 * gives `to(home)` on each text where `when(text)` is true. The test also finds at least one text where the copy and the
 * home give different output, so no entry is out of date.
 */

/** One difference: its reason, and the relation between the output of the copy and the output of the home. */
export interface CaseDifference {
  /** The ids of the copies (`repo/path:line`) that have this difference. */
  readonly copies: readonly string[];
  /** The difference and its reason, in plain words. */
  readonly reason: string;
  /** The output of the copy, from the output of the home. The default is the same output. */
  readonly to?: (home: string) => string;
  /** The texts where the relation holds. */
  readonly when: (text: string) => boolean;
}

/** The first code point is one code unit, so `charAt(0)` gives the full letter. */
const startsInOneUnit = (text: string): boolean => (text.codePointAt(0) ?? 0) <= 0xffff;

/** The text is a small word, then words with a capital first letter: `fooBarX2`. */
const isPlainCamel = (text: string): boolean => /^[a-z][a-z0-9]*(?:[A-Z][a-z0-9]+)*$/.test(text);

/** The text is ASCII with a letter or a digit, and it has no two capital letters side by side. */
const isAsciiWithNoAcronym = (text: string): boolean => /^[\0-\x7f]*$/.test(text) && /[A-Za-z0-9]/.test(text) && !/[A-Z]{2}/.test(text);

export const caseDifferences: readonly CaseDifference[] = [
  {
    copies: [
      "client/packages/client-procedure/src/procedures/procedure/new.ts:59",
      "coeval/packages/core/src/errors.ts:150",
      "headroom/packages/core/src/reboot.ts:263",
      "rigor/packages/bench/src/gate-line.ts:193",
      "rigor/packages/bench/src/process-verdict.ts:241",
      "room-view/packages/site/src/level.ts:209",
      "visuals/packages/visuals/src/scenes/shell.ts:141",
    ],
    reason: "The copy reads one code unit, so a small letter above U+FFFF stays small. The home reads one code point.",
    when: startsInOneUnit,
  },
  {
    copies: ["scheduler/packages/scheduler/src/hybrid.ts:151"],
    reason: "The copy also puts a full stop at the end. It reads one code unit, so a small letter above U+FFFF stays small.",
    to: (home) => `${home}.`,
    when: startsInOneUnit,
  },
  {
    copies: ["client/packages/cli-kit/src/fields.ts:380"],
    reason: "The copy keeps each separator that is not a capital letter, and it does not divide an acronym from the word after it: `HTMLParser` gives `htmlparser`.",
    when: (text) => /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/.test(text) && !/[A-Z]{2}[a-z]/.test(text),
  },
  {
    copies: ["client/packages/workflow/bench/speed.ts:118"],
    reason: "The copy puts a hyphen before each capital letter, also in an acronym and at the start. It keeps each separator.",
    when: isPlainCamel,
  },
  {
    copies: ["client/packages/client-server/src/host/log-records.ts:22"],
    reason: "The copy puts its prefix at the start. It puts a low line before each capital letter, also in an acronym, and it keeps each separator.",
    to: (home) => `procedure.log.${home}`,
    when: isPlainCamel,
  },
  {
    copies: ["client/packages/cli-kit/src/fields.ts:387"],
    reason: "The copy reads only a hyphen as a separator, and it does not change the first word or the case of the other letters.",
    when: (text) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(text),
  },
  {
    copies: ["client/packages/client-lib/src/procedures/lib/new.ts:130"],
    reason: "The copy keeps the capital letters of an acronym, reads only ASCII letters, and throws for a text with no word.",
    when: isAsciiWithNoAcronym,
  },
  {
    copies: ["client/packages/compiler/src/typescript-sdk.ts:133"],
    reason: "The copy puts `P` before a name that starts with a digit. It keeps the capital letters of an acronym and reads only ASCII letters.",
    to: (home) => (/^[0-9]/.test(home) ? `P${home}` : home),
    when: isAsciiWithNoAcronym,
  },
  {
    copies: ["client/packages/client-server/src/manifest/typescript.ts:135", "client/packages/client-server/src/manifest/typescript.ts:145"],
    reason: "The copy starts a word only after a hyphen, a low line or white space. Thus `fooBar` gives `Foobar`.",
    when: (text) => /^(?:[A-Za-z][a-z0-9]*(?:[-_\s]+[A-Za-z][a-z0-9]*)*)?$/.test(text),
  },
  {
    copies: ["template/packages/site-pages/src/react/content.ts:174", "template/packages/site-pages/src/site/routes.ts:98"],
    reason: "The copy reads only a hyphen and a low line as separators, and it does not change the capital letter of a word after the first.",
    when: (text) => /^[-_]*(?:[a-z0-9]+|[A-Z]{2,})(?:[-_]+(?:[a-z0-9]+|[A-Z]{2,}))*[-_]*$/.test(text),
  },
  {
    copies: ["template/packages/conventions/src/rules/gate-trigger.ts:71"],
    reason: "The copy puts the word `OK` at the end, and it does not change the capital letter of a word after the first. It gives `Gate OK` for a text with no word.",
    to: (home) => `${home} OK`,
    when: (text) => /^[^A-Za-z0-9\x80-\u{10ffff}]*(?:[a-z0-9]+|[A-Z]{2,})(?:[^A-Za-z0-9\x80-\u{10ffff}]+(?:[a-z0-9]+|[A-Z]{2,}))*[^A-Za-z0-9\x80-\u{10ffff}]*$/u.test(text),
  },
];
