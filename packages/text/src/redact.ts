/**
 * This module removes secrets from a text, for an error message or a log line. A secret goes into a text in more than
 * one form. The forms are the raw form, the forms of a URL and the form of an HTTP Basic credential. The module removes
 * each form. It also finds the shapes of the tokens of known services, for a token that you do not know. It also
 * removes the name of the user from each home folder of a text.
 */
import { encodeBase64 } from "./base64.ts";
import { escapeRegExp } from "./escape.ts";

/**
 * A secret to remove from a text. A string is a key, a token or a password. A pair of a user and a password is an HTTP
 * Basic credential: the function also removes the password and the Base64 form of `user:password`.
 */
export type Secret = string | { readonly user: string; readonly password: string };

/** The options of `redactSecrets`. */
export interface RedactOptions {
  /** The text in place of each secret. The default is `[secret]`. */
  readonly mark?: string;
}

// The encoder of each host. The package has no type library of a browser or of Node.js. It gives the bytes of U+FFFD for a
// lone surrogate.
const { TextEncoder } = globalThis as unknown as { readonly TextEncoder: new () => { readonly encode: (text: string) => Uint8Array } };

/**
 * The forms of a text in a URL: the raw form, the form of `encodeURIComponent` and the form of `URLSearchParams`. The
 * last form goes into a query or the body of an HTML form. It also encodes `!'()~`, and it gives `+` for a space. A
 * lone surrogate is not in a URL, so the URL forms have U+FFFD in its place, as `URLSearchParams` does.
 */
function urlForms(text: string): string[] {
  const encoded = encodeURIComponent(text.toWellFormed());
  const form = encoded.replace(/[!'()~]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`).replace(/%20/g, "+");
  return [text, encoded, form];
}

/** Each form of a secret. */
function formsOf(secret: Secret): string[] {
  if (typeof secret === "string") return urlForms(secret);
  const credential = encodeBase64(new TextEncoder().encode(`${secret.user}:${secret.password}`));
  return [...urlForms(secret.password), ...urlForms(credential)];
}

/**
 * This function removes each secret from a text, and puts a mark in its place. It removes these forms of each secret:
 *
 * - The raw form.
 * - The form of `encodeURIComponent`, for a secret in the path or the query of a URL.
 * - The form of `URLSearchParams`, for a secret in a query or in the body of an HTML form.
 * - For a pair of a user and a password, the forms of the password and of the Base64 form of `user:password`. This
 *   form is the value of an HTTP `Authorization: Basic` header.
 *
 * The function examines the text one time, from the start. At each position, it removes the longest form that agrees.
 * Thus a secret that contains a second secret goes as one mark. The function ignores an empty secret and an empty
 * password. The user of a pair stays, because a user name is not a secret. To remove the user, give it as a string also.
 *
 * @param text - The text, for example an error message.
 * @param secrets - The secrets to remove.
 * @param options - The mark in place of each secret.
 * @returns The text with a mark in place of each form of each secret.
 */
export function redactSecrets(text: string, secrets: readonly Secret[], options: RedactOptions = {}): string {
  const mark = options.mark ?? "[secret]";
  const forms = new Set<string>();
  for (const secret of secrets) {
    if ((typeof secret === "string" ? secret : secret.password) === "") continue;
    for (const form of formsOf(secret)) forms.add(form);
  }
  if (forms.size === 0) return text;
  const pattern = [...forms]
    .sort((left, right) => right.length - left.length)
    .map(escapeRegExp)
    .join("|");
  return text.replace(new RegExp(pattern, "g"), () => mark);
}

/**
 * A shape of a token of a known service. A match of the pattern is a token, also when you do not know the secret. A
 * report gives `id` and `label`. It does not give the token.
 */
export interface SecretShape {
  /** The name of the shape, for example `github-classic`. */
  readonly id: string;
  /** The words that tell a writer what the shape is. */
  readonly label: string;
  /**
   * The pattern of a token of the shape. The functions add the flags `d` and `g` to a copy of it. If the pattern has a
   * group with the name `secret`, a match is the span of that group, and the text around it stays. An example is the
   * name of a parameter before its value. If that group does not match, the match gives no span.
   */
  readonly pattern: RegExp;
  /**
   * The fixed texts of the shape, for example `ghp_`. Each text that the whole `pattern` matches holds one or more of
   * them. Thus a text with none of them has no match, and a filter can skip it before the patterns run. If the pattern
   * has the flag `i`, compare with no case. A shape with no anchors gives a filter nothing to use, so examine each
   * text for it.
   */
  readonly anchors?: readonly string[];
}

/** A match of a shape in a text: the name of the shape and the span of the match. It does not hold the token. */
export interface SecretShapeMatch {
  /** The `id` of the shape. */
  readonly shape: string;
  /** The index of the first code unit of the match. */
  readonly start: number;
  /** The index after the last code unit of the match. */
  readonly end: number;
}

/** The options of `redactSecretShapes`. */
export interface RedactShapeOptions extends RedactOptions {
  /** The shapes to remove. The default is `SECRET_SHAPES`. */
  readonly shapes?: readonly SecretShape[];
}

/** A token starts at the start of the text, or after a character that is not a letter or a digit. */
const START = "(?<![A-Za-z0-9])";

/** This function makes a frozen shape. The pattern is `start` and then `body`, with the flags of `body`. */
function shapeOf(id: string, label: string, anchors: readonly string[], body: RegExp, start: string = START): SecretShape {
  return Object.freeze({ id, label, pattern: new RegExp(`${start}${body.source}`, body.flags), anchors: Object.freeze(anchors) });
}

/**
 * The shapes of the tokens that `findSecretShapes` knows. Each pattern needs the full length of a token, so a prefix
 * alone in a sentence is not a match. A private key block goes to its end line, or to the end of the text.
 */
export const SECRET_SHAPES: readonly SecretShape[] = Object.freeze([
  shapeOf("github-fine-grained", "a fine-grained personal access token of GitHub", ["github_pat_"], /github_pat_[A-Za-z0-9_]{82,}/),
  shapeOf("github-classic", "a classic personal access token of GitHub", ["ghp_"], /ghp_[A-Za-z0-9]{36,}/),
  shapeOf("github-oauth", "an OAuth access token of GitHub", ["gho_"], /gho_[A-Za-z0-9]{36,}/),
  shapeOf("github-app-user", "a user access token of a GitHub App", ["ghu_"], /ghu_[A-Za-z0-9]{36,}/),
  shapeOf("github-app-installation", "an installation access token of a GitHub App", ["ghs_"], /ghs_[A-Za-z0-9]{36,}/),
  shapeOf("github-app-refresh", "a refresh token of a GitHub App", ["ghr_"], /ghr_[A-Za-z0-9]{36,}/),
  shapeOf("npm", "an access token of npm", ["npm_"], /npm_[A-Za-z0-9]{36,}/),
  shapeOf("anthropic", "an API key of Anthropic", ["sk-ant-"], /sk-ant-[A-Za-z0-9_-]{32,}/),
  shapeOf("aws-access-key", "an access key ID of AWS", ["AKIA", "ASIA"], /(?:AKIA|ASIA)[A-Z0-9]{16}(?![A-Za-z0-9])/),
  shapeOf("slack", "a token of Slack", ["xox"], /xox[abposr]-[A-Za-z0-9-]{10,}/),
  shapeOf("bearer", "the value of an HTTP Bearer credential", ["Bearer"], /Bearer[ \t]+[A-Za-z0-9_.~+/-]{20,}=*/i),
  shapeOf(
    "private-key",
    "a private key block",
    ["PRIVATE KEY"],
    /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----[\s\S]*?(?:-----END (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----|$)/,
    // The five hyphens start the block, so a block directly after a letter is a match too.
    "",
  ),
]);

/**
 * The last words of a name that holds a secret, for `isSecretName` and `CONTEXT_SHAPES`. The words are not case
 * sensitive. Any letters, digits, `_`, `.` or `-` can come before a word. Thus `GITHUB_TOKEN`, `PGPASSWORD`,
 * `accessToken`, `X-Api-Key` and `client_secret` are names of secrets. The word `pwd` needs one character before it,
 * because the variable `PWD` holds a folder. The word `key` needs a word that names a secret key before it, or nothing.
 */
const NAME =
  "(?:[\\w.-]*(?:token|secret|password|passwd|passphrase|credentials?|signature|sig|auth|(?:api|access|secret|private|signing|encryption|master|license|ssh|client)[_.-]?key)|[\\w.-]+pwd|(?<![\\w.-])key)";

/** A name of a context shape starts at the start of the text, or after a character that is not in a name. */
const NAME_START = "(?<![\\w.-])";

/**
 * A value is a text in double quotes or in single quotes on one line. Else it is the characters up to a space, a quote,
 * `&` or `#`. A value with an open quote and no end quote ends at a space. The group `secret` holds the value.
 */
const VALUE = `(?<secret>(?<=")[^"\\n]*(?=")|(?<=')[^'\\n]*(?=')|[^\\s"'&#]+)`;

/** The words of the schemes of the HTTP `Authorization` header. */
const SCHEMES = "(?:Basic|Bearer|Token|Digest|Negotiate|NTLM)";

/** This function makes a frozen context shape. The pattern is `NAME_START` and then `body`, with no case. */
function contextShapeOf(id: string, label: string, body: string): SecretShape {
  return Object.freeze({ id, label, pattern: new RegExp(`${NAME_START}${body}`, "i") });
}

/**
 * This function makes the five shapes of a secret by its context. `place` is a pattern of no width directly before each
 * value: a value that it refuses is not a match. `CONTEXT_SHAPES` gives no pattern, and `REFUSE_SHAPES` gives `PLACE`.
 */
function contextShapes(place: string): SecretShape[] {
  return [
    contextShapeOf("secret-parameter", "the value of a parameter, a variable or a field with the name of a secret", `(?<!//)${NAME}["']?\\s*[:=]\\s*["']?${place}${VALUE}`),
    contextShapeOf("secret-flag", "the value after a flag with the name of a secret", `-{1,2}${NAME}\\s+(?![-<>|])["']?${place}${VALUE}`),
    // The match starts at "://", and the pattern reads the scheme before it. A match from the scheme takes quadratic time on "a+a+a+".
    Object.freeze({ id: "url-password", label: "the password in the user part of a URL", pattern: new RegExp(`://(?<=${NAME_START}[a-z][a-z0-9+.-]*://)[^\\s/?#@:]*:${place}(?<secret>[^\\s/?#@]+)@`, "i") }),
    contextShapeOf(
      "authorization",
      "the credential of an HTTP Authorization header",
      `(?:Proxy-)?Authorization["']?\\s*[:=]\\s*["']?(?:${SCHEMES}\\s+)?(?!${SCHEMES}(?![A-Za-z0-9]))${place}(?<secret>[^\\s"',]+)`,
    ),
    contextShapeOf("user-password", "the password of the user option of curl", `(?:-u|--user|--proxy-user)(?:\\s+|=)["']?[^\\s:"']*:${place}(?<secret>[^\\s"']+)`),
  ];
}

/**
 * The shapes of a secret by its context. The context is the name of a parameter, a flag, a field or a header, or the
 * user part of a URL. A match is the value only, so the name stays: `--password [secret]`. These shapes find a secret that has no
 * known form, for example a password. They can also match a text with no secret, for example `token: none`. Thus use
 * them to redact a log line or a command line, together with `SECRET_SHAPES`, and not to refuse a text.
 *
 * To refuse a text, use `REFUSE_SHAPES`.
 *
 * - `secret-parameter`: a name of a secret, then `=` or `:`, then the value. Examples are `?access_token=v`,
 *   `GITHUB_TOKEN=v`, `--password=v`, `"apiKey": "v"` and `X-Api-Key: v`. A name directly after `//` is the user
 *   of a URL, so it is not a match.
 * - `secret-flag`: a flag with a name of a secret, a space and the value, for example `--token v`. A value can start
 *   with `-`, `<`, `>` or `|`. Then it is the next flag or a part of the shell, so it is not a match.
 * - `url-password`: the password of the user part of a URL, for example `https://user:v@host`.
 * - `authorization`: the value of an `Authorization` or `Proxy-Authorization` header, after its scheme. An example is
 *   `Authorization: Basic v`.
 * - `user-password`: the password of a `user:password` after the flag `-u`, `--user` or `--proxy-user` of curl.
 */
export const CONTEXT_SHAPES: readonly SecretShape[] = Object.freeze(contextShapes(""));

/**
 * The first character of a value that names the place of a secret, not the secret. Examples are a variable (`$TOKEN`,
 * `${TOKEN}`, `%TOKEN%`), a placeholder (`<token>`, `{{token}}`), a file for curl (`@file`) and a path (`/run/t`,
 * `~/t`, `./t`).
 */
const PLACE = "(?![$<%{@/~.])";

/**
 * The shapes of a check that refuses a text with a secret, for example a command that a person saves to copy later.
 * Use them together with `SECRET_SHAPES`. A report gives `id` and `label`, and not the secret.
 *
 * - The shapes `secret-parameter`, `secret-flag`, `url-password`, `authorization` and `user-password` are the shapes of
 *   `CONTEXT_SHAPES`. But a value that names the place of a secret is not a match: `--password "$PASS"` and
 *   `--token <token>` pass, and `--password hunter2` is a match.
 * - `sshpass-password`: the password after the option `-p` of `sshpass`. The options `-f` and `-e` name a file and a
 *   variable, so they pass.
 * - `opaque-token`: a string of 32 or more letters, digits, `_` and `-`, with an upper-case letter, a lower-case letter
 *   and a digit. It finds a token of a service that `SECRET_SHAPES` does not know. A hexadecimal hash has no upper-case
 *   letter, so it passes.
 *
 * These shapes can refuse a text with no secret, for example `token: none`. A check that refuses a text accepts that
 * cost. To redact a log line, use `CONTEXT_SHAPES`.
 */
export const REFUSE_SHAPES: readonly SecretShape[] = Object.freeze([
  ...contextShapes(PLACE),
  contextShapeOf("sshpass-password", "the password of the option -p of sshpass", `sshpass(?:\\s+-[A-Za-z]+)*?\\s+-p\\s*["']?${PLACE}${VALUE}`),
  Object.freeze({
    id: "opaque-token",
    label: "a long string with the form of a token",
    pattern: /(?<![\w-])(?=[\w-]*[A-Z])(?=[\w-]*[a-z])(?=[\w-]*\d)[\w-]{32,}(?![\w-])/,
  }),
]);

const SECRET_NAME = new RegExp(`^${NAME}$`, "i");

/**
 * This function tells if a name is the name of a secret, by the rule of `CONTEXT_SHAPES`. Use it on the key of a field
 * of a document or on the name of a variable. Then you can redact the value of each field with such a name.
 *
 * @param name - The name, for example `GITHUB_TOKEN` or `client_secret`.
 * @returns `true` if the last word of the name is the name of a secret.
 */
export function isSecretName(name: string): boolean {
  return SECRET_NAME.test(name);
}

/**
 * The two copies of a pattern. Each copy has the flags of the pattern, without the flags `d`, `g` and `y`.
 *
 * - `probe` has no more flags. One `test` of it tells if the text has a match. It does not read or change `lastIndex`.
 * - `all` also has the flags `d` and `g`, for `matchAll` with the spans of groups. `matchAll` uses a copy of it, so `all` does not change.
 */
interface PatternCopies {
  readonly probe: RegExp;
  readonly all: RegExp;
}

/** The copies of each pattern. A pattern gets its copies one time, so a scan makes no pattern. */
const COPIES = new WeakMap<RegExp, PatternCopies>();

/** This function gives the two copies of a pattern. It makes them at the first scan with the pattern. */
function copiesOf(pattern: RegExp): PatternCopies {
  let copies = COPIES.get(pattern);
  if (copies === undefined) {
    const flags = pattern.flags.replace(/[dgy]/g, "");
    copies = { probe: new RegExp(pattern.source, flags), all: new RegExp(pattern.source, `${flags}dg`) };
    COPIES.set(pattern, copies);
  }
  return copies;
}

/** The span of a match: the span of the group `secret` if the pattern has that group, or else the span of the match. */
function spanOf(match: RegExpExecArray): readonly [number, number] | undefined {
  const groups = match.indices?.groups;
  if (groups !== undefined && "secret" in groups) return groups["secret"];
  return [match.index, match.index + match[0].length];
}

/**
 * This function finds each match of each shape in a text. Use it to refuse a text that holds a token before you write
 * or send the text. The matches are in the order of their start. At one start, the longer match comes first.
 *
 * @param text - The text, for example the answer to a form.
 * @param shapes - The shapes to find. The default is `SECRET_SHAPES`.
 * @returns Each match, with the name of its shape and its span. A text with no token gives an empty list.
 */
export function findSecretShapes(text: string, shapes: readonly SecretShape[] = SECRET_SHAPES): SecretShapeMatch[] {
  const matches: SecretShapeMatch[] = [];
  for (const shape of shapes) {
    const copies = copiesOf(shape.pattern);
    // Most texts have no token. One test of the probe finds that, with no list of matches.
    if (!copies.probe.test(text)) continue;
    for (const match of text.matchAll(copies.all)) {
      const span = spanOf(match);
      if (span === undefined || span[0] === span[1]) continue;
      matches.push({ shape: shape.id, start: span[0], end: span[1] });
    }
  }
  return matches.sort((left, right) => left.start - right.start || right.end - left.end);
}

/**
 * This function puts a mark in place of each match of each shape. Matches that overlap give one mark. Use it on a log
 * line or a message that can hold a token that you do not know.
 *
 * @param text - The text, for example the output of a command.
 * @param options - The mark in place of each match, and the shapes to remove.
 * @returns The text with a mark in place of each match.
 */
export function redactSecretShapes(text: string, options: RedactShapeOptions = {}): string {
  const mark = options.mark ?? "[secret]";
  let out = "";
  let at = 0;
  for (const match of findSecretShapes(text, options.shapes)) {
    if (match.end <= at) continue;
    if (match.start >= at) out += `${text.slice(at, match.start)}${mark}`;
    at = match.end;
  }
  return out + text.slice(at);
}

/** A match of a shape in a string of a value. It does not hold the token. */
export interface ValueShapeMatch extends SecretShapeMatch {
  /** The keys and the indexes from the value to the string. For a match in a key, the last part is that key. */
  readonly path: readonly (string | number)[];
  /** The value is `true` for a match in a key of an object, and `false` for a match in a string. */
  readonly inKey: boolean;
}

/** A node of the walk of `findSecretShapesInValue`, with a link to its parent. */
interface WalkNode {
  readonly value: unknown;
  readonly key: string | number | undefined;
  readonly parent: WalkNode | undefined;
}

function pathOf(node: WalkNode): (string | number)[] {
  const path: (string | number)[] = [];
  for (let at: WalkNode | undefined = node; at?.key !== undefined; at = at.parent) path.push(at.key);
  return path.reverse();
}

/** The options of `findSecretShapesInValue`. */
export interface ValueScanOptions {
  /**
   * The keys that the scan skips at each level of the value, with each value under them. Use it for a field that holds
   * bytes in Base64, for example a signature. Such a text can have the shape of a token, and no person wrote it.
   */
  readonly skipKeys?: readonly string[];
}

/**
 * This function finds each match of each shape in each string of a value. The strings are the value itself, the items
 * of arrays, and the keys and the values of objects. Use it on a JSON document. A scan of the JSON text misses a token after an
 * escape, for example a token at the start of a line. The function examines each object one time, in the order of
 * the document.
 *
 * @param value - The value, for example the body of a JSON document.
 * @param shapes - The shapes to find. The default is `SECRET_SHAPES`.
 * @param options - The keys that the scan skips.
 * @returns Each match, with the path to its string. A value with no token gives an empty list.
 */
export function findSecretShapesInValue(value: unknown, shapes: readonly SecretShape[] = SECRET_SHAPES, options: ValueScanOptions = {}): ValueShapeMatch[] {
  const matches: ValueShapeMatch[] = [];
  const skipped = new Set<string | number>(options.skipKeys);
  const seen = new Set<object>();
  const stack: WalkNode[] = [{ value, key: undefined, parent: undefined }];
  while (stack.length > 0) {
    const node = stack.pop() as WalkNode;
    // A string key comes from an object. The index of an array is a number. The key comes before its value.
    if (typeof node.key === "string") {
      for (const match of findSecretShapes(node.key, shapes)) matches.push({ ...match, path: pathOf(node), inKey: true });
    }
    if (typeof node.value === "string") {
      for (const match of findSecretShapes(node.value, shapes)) matches.push({ ...match, path: pathOf(node), inKey: false });
      continue;
    }
    if (node.value === null || typeof node.value !== "object" || seen.has(node.value)) continue;
    seen.add(node.value);
    const entries: [string | number, unknown][] = Array.isArray(node.value) ? node.value.map((item, index) => [index, item]) : Object.entries(node.value);
    for (let index = entries.length - 1; index >= 0; index -= 1) {
      const [key, item] = entries[index] as [string | number, unknown];
      if (!skipped.has(key)) stack.push({ value: item, key, parent: node });
    }
  }
  return matches;
}

/**
 * The names in a home folder that name no person: the users of CI and of containers, and placeholders. The rule
 * `no-local-paths` of `@mark1russell7/conventions` has the same list.
 */
export const ANONYMOUS_HOME_NAMES: readonly string[] = Object.freeze([
  "runner",
  "runneradmin",
  "user",
  "username",
  "you",
  "me",
  "name",
  "yourname",
  "your-name",
  "example",
  "node",
  "ubuntu",
  "vscode",
  "codespace",
  "public",
  "default",
  "shared",
  "all users",
]);

/** The options of `findHomeFolders`. */
export interface HomeFolderOptions {
  /** More names that name no person, after `ANONYMOUS_HOME_NAMES`. Case is not significant. */
  readonly anonymous?: readonly string[];
}

/** The options of `redactHomeFolders`. */
export interface RedactHomeOptions extends HomeFolderOptions {
  /** The text in place of each name. The default is `<user>`. */
  readonly mark?: string;
}

/** A home folder in a text: the span of the folder and the span of the name of its user. */
export interface HomeFolderMatch {
  /** The index of the first code unit of the folder, for example of the drive letter. */
  readonly start: number;
  /** The index of the first code unit of the name. */
  readonly nameStart: number;
  /** The index after the last code unit of the name. The folder also ends here. */
  readonly end: number;
  /** The name of the user. */
  readonly name: string;
}

/**
 * A Windows home folder: a drive letter, `Users` and the name. The case of the letters is not significant. A separator
 * is `\`, `\\` or `/`. A name stops at a slash, a space, a quote or a character that a path does not have.
 */
const WINDOWS_HOME = /\b[A-Za-z]:(?:\\{1,2}|\/)[Uu][Ss][Ee][Rr][Ss](?:\\{1,2}|\/)(?<name>[^\\/\s"'`<>|:*?%$(){}[\],;]+)/dg;

/** A macOS home folder (`/Users/` and the name) or a Linux home folder (`/home/` and the name), at one position. */
const UNIX_HOME = /\/(?:Users|home)\/(?<name>[^\\/\s"'`<>|:*?%$(){}[\],;]+)/dy;

/** A character before a macOS or Linux home folder that makes it a part of a different path, for example `~/home/x`. */
const PATH_CHARACTER = /[\w.~-]/;

/**
 * The folders that hold the home folders of a Windows computer in WSL, Git Bash and Cygwin. They end directly before `/Users/`.
 * The longest one has 11 characters.
 */
const DRIVE_FOLDERS = [/\/[A-Za-z]$/, /\/(?:mnt|cygdrive)\/[A-Za-z]$/];
/** The folder that holds `/home/` on a Linux system with a read-only root, for example Fedora Silverblue. */
const VAR_FOLDERS = [/\/var$/];

/**
 * This function finds the home folders of the users of a text: Windows `C:\Users\<name>`, macOS `/Users/<name>` and
 * Linux `/home/<name>`. A Windows folder can have `\`, `\\` or `/` and a drive letter in either case. The function
 * skips a name that names no person. The forms are the forms of the rule `no-local-paths` of `@mark1russell7/conventions`,
 * and the forms of the next list.
 *
 * - A Windows home folder in WSL (`/mnt/c/Users/<name>`), Git Bash (`/c/Users/<name>`) and Cygwin (`/cygdrive/c/Users/<name>`).
 * - A Linux home folder below `/var`, as on Fedora Silverblue (`/var/home/<name>`).
 *
 * Some characters directly before a macOS or Linux folder make it a part of a different path. They are a letter, a
 * digit, `_`, `.`, `~` and `-`. A name that the function finds ends a path for this test. Thus in `/home/<a>/home/<b>`, the two names
 * are matches, and a second redaction changes nothing.
 *
 * @param text - The text, for example a log line or a crawled document.
 * @param options - More names that name no person.
 * @returns Each home folder with a name of a person, in the order of the text.
 */
export function findHomeFolders(text: string, options: HomeFolderOptions = {}): HomeFolderMatch[] {
  const anonymous = new Set([...ANONYMOUS_HOME_NAMES, ...(options.anonymous ?? [])].map((name) => name.toLowerCase()));
  const candidates: HomeFolderMatch[] = [];
  const add = (start: number, match: RegExpExecArray): void => {
    const [nameStart, end] = match.indices?.groups?.["name"] ?? [0, 0];
    candidates.push({ start, nameStart, end, name: match.groups?.["name"] ?? "" });
  };
  for (const match of text.matchAll(WINDOWS_HOME)) add(match.index, match);
  for (let at = text.indexOf("/"); at !== -1; at = text.indexOf("/", at + 1)) {
    UNIX_HOME.lastIndex = at;
    const match = UNIX_HOME.exec(text);
    if (match !== null) add(at, match);
  }
  candidates.sort((left, right) => left.start - right.start);
  const found: HomeFolderMatch[] = [];
  // The end of each name that the function found. The redaction puts a mark there, so the next folder starts a new path
  const nameEnds = new Set<number>();
  const nameStarts = new Set<number>();
  const isPathStart = (at: number): boolean => at === 0 || nameEnds.has(at) || !PATH_CHARACTER.test(text.charAt(at - 1));
  /** This function gives the start of the folder with its drive folder or `/var`, or undefined for a part of a different path. */
  const startOf = (at: number): number | undefined => {
    if (isPathStart(at)) return at;
    const before = text.slice(Math.max(0, at - 11), at);
    const starts = (text.startsWith("/h", at) ? VAR_FOLDERS : DRIVE_FOLDERS).map((folder) => at - (folder.exec(before)?.[0].length ?? 0));
    return starts.find((start) => start < at && isPathStart(start));
  };
  for (const candidate of candidates) {
    // A Windows folder `C:/Users/<name>` holds the macOS form `/Users/<name>` of the same name
    if (nameStarts.has(candidate.nameStart)) continue;
    const start = text.charAt(candidate.start) === "/" ? startOf(candidate.start) : candidate.start;
    if (start === undefined) continue;
    nameStarts.add(candidate.nameStart);
    if (anonymous.has(candidate.name.toLowerCase())) continue;
    nameEnds.add(candidate.end);
    found.push({ ...candidate, start });
  }
  return found;
}

/**
 * This function puts a mark in place of the name in each home folder of a text. The folder and the rest of its path
 * stay. Use it on a crawled document or a log line before a public file or a report holds it. `findHomeFolders`
 * tells which folders the function changes.
 *
 * @example
 * ```ts
 * redactHomeFolders("PS /home/" + "alex" + "/src> make"); // "PS /home/<user>/src> make"
 * redactHomeFolders("/home/runner/work"); // "/home/runner/work"
 * ```
 *
 * @param text - The text, for example a crawled document.
 * @param options - The mark in place of each name, and more names that name no person.
 * @returns The text with the mark in place of each name. With the default mark, a second redaction changes nothing.
 */
export function redactHomeFolders(text: string, options: RedactHomeOptions = {}): string {
  const mark = options.mark ?? "<user>";
  let out = "";
  let at = 0;
  for (const match of findHomeFolders(text, options)) {
    out += `${text.slice(at, match.nameStart)}${mark}`;
    at = match.end;
  }
  return out + text.slice(at);
}

/** The user part of a URL with a password: `user:password` between `//` and `@`. */
const URL_USER = /(?<=\/\/)[^\s/@:]+:[^\s/@]*(?=@)/gu;

/** The user of an address `user@host`. The host starts with a letter or a digit. */
const ADDRESS_USER = /(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]+(?=@[\p{L}\p{N}])/gu;

/**
 * This function puts a mark in place of the user of each address `user@host` in a text. Examples are an email address, the
 * target of `ssh` or `scp`, and the user part of a URL. The host stays. Use it on a command or a log line before it
 * goes to a person outside the team.
 *
 * - The function keeps `git` and each name of `ANONYMOUS_HOME_NAMES`, because they name no person.
 * - The user part of a URL with a password gives one mark for the name and the password.
 * - A name and a version of a package have the same form, so `vitest@5` also changes. A scope, for example `@types/node`, stays.
 * - With the default mark, a second redaction changes nothing.
 *
 * @param text - The text, for example a command.
 * @param options - The mark in place of each user, and more names that name no person.
 * @returns The text with a mark in place of each user.
 */
export function redactAddressUsers(text: string, options: RedactHomeOptions = {}): string {
  const mark = options.mark ?? "<user>";
  const kept = new Set(["git", ...ANONYMOUS_HOME_NAMES, ...(options.anonymous ?? [])].map((name) => name.toLowerCase()));
  return text.replace(URL_USER, () => mark).replace(ADDRESS_USER, (user) => (kept.has(user.toLowerCase()) ? user : mark));
}
