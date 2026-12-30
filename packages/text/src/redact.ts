/**
 * This module removes secrets from a text, for an error message or a log line. A secret goes into a text in more than
 * one form. The forms are the raw form and the forms of a URL, of a JSON string and of Base64, for example an HTTP
 * Basic credential. The module removes each form. It also finds the shapes of the tokens of known
 * services, for a token that you do not know. `redactValue` does the same in each text of a value. The module also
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

/** The span of a part of a text to remove. */
interface Span {
  readonly start: number;
  readonly end: number;
}

/** This function puts the mark in place of each span. The spans are in the order of their start. Spans that overlap give one mark. */
function maskSpans(text: string, spans: readonly Span[], mark: string): string {
  let out = "";
  let at = 0;
  for (const { start, end } of spans) {
    if (end <= at) continue;
    if (start >= at) out += `${text.slice(at, start)}${mark}`;
    at = end;
  }
  return out + text.slice(at);
}

// The encoder of each host. The package has no type library of a browser or of Node.js. It gives the bytes of U+FFFD for a
// lone surrogate.
const { TextEncoder } = globalThis as unknown as { readonly TextEncoder: new () => { readonly encode: (text: string) => Uint8Array } };

/** This function gives the pattern of a percent escape, for example of `%2F`. The case is free, and `%252F` is an escape of the escape. */
function escapePattern(escape: string): string {
  return escape.replace(/[A-Fa-f]/g, (digit) => `[${digit.toUpperCase()}${digit.toLowerCase()}]`).replaceAll("%", "%(?:25)*");
}

/**
 * This function gives the pattern of a text in a URL. Each character is raw or a percent escape, and a space can be `+`.
 * Thus the pattern agrees with the raw text, `encodeURIComponent`, `URLSearchParams` and each part of the `href` of a
 * `URL`. No encoder changes a letter, a digit, `_`, `-` or `.`. A lone surrogate is not in a URL, so its escape is U+FFFD.
 */
function urlPattern(text: string): string {
  return text.replace(/[^\w-]/gu, (char) => {
    const raw = escapeRegExp(char);
    if (char === ".") return raw;
    const encoded = encodeURIComponent(char.toWellFormed());
    const escape = encoded.startsWith("%") ? encoded : `%${char.charCodeAt(0).toString(16)}`;
    return `(?:${escapePattern(escape)}|${raw}${char === " " ? "|\\+" : ""})`;
  });
}

/** This function gives the pattern of a Base64 text with no padding, in the standard alphabet or the alphabet of a URL. */
function base64Pattern(text: string): string {
  return text.replaceAll("+", `(?:[+-]|${escapePattern("%2B")})`).replaceAll("/", `(?:[/_]|${escapePattern("%2F")})`);
}

/** The padding of a Base64 text. */
const PADDING = `(?:=|${escapePattern("%3D")}){0,2}`;

/** The fewest bytes of a secret that the module finds in the Base64 form of a longer text. A shorter one agrees with other texts. */
const INNER_BYTES = 8;

/**
 * This function gives the patterns of a text in the Base64 form of a longer text, for example of `x-access-token:<token>`.
 * The text starts at one of three places in a group of three bytes. Each place gives other characters. The pattern has the
 * characters that hold only bits of the text. The last one, with some of its bits, is optional.
 */
function innerPatterns(bytes: Uint8Array): string[] {
  if (bytes.length < INNER_BYTES) return [];
  return [0, 1, 2].map((offset) => {
    const moved = new Uint8Array(offset + bytes.length);
    moved.set(bytes, offset);
    const bits = moved.length * 8;
    const whole = encodeBase64(moved).slice(Math.ceil((offset * 8) / 6), Math.floor(bits / 6));
    return base64Pattern(whole) + (bits % 6 === 0 ? "" : `(?:[\\w+/-]${PADDING})?`);
  });
}

/** The patterns of the forms of a secret. */
interface SecretPatterns {
  /** The user of a pair. */
  readonly user: string | undefined;
  readonly password: string;
  readonly forms: RegExp;
  /** The secret in the Base64 form of a longer text. One more character before a match has some bits of the secret. */
  readonly inner: RegExp | undefined;
}

/** This function makes the patterns of a password, and of the Base64 form of its pair when there is a user. */
function patternsOf(user: string | undefined, password: string): SecretPatterns {
  const encoder = new TextEncoder();
  // A JSON string has other escapes. JSON in JSON has the escapes of the escapes. The longest form comes first.
  const json = JSON.stringify(password).slice(1, -1);
  const escaped = json === password ? [] : [JSON.stringify(json).slice(1, -1), json].map(escapeRegExp);
  const pair = user === undefined ? [] : [base64Pattern(encodeBase64(encoder.encode(`${user}:${password}`)).replace(/=+$/, "")) + PADDING];
  const inner = innerPatterns(encoder.encode(password));
  return {
    user,
    password,
    forms: new RegExp([...pair, ...escaped, urlPattern(password)].join("|"), "g"),
    inner: inner.length === 0 ? undefined : new RegExp(inner.join("|"), "g"),
  };
}

/** The patterns of the last list of secrets. The reference is weak, so the module does not keep a secret after a garbage collection. */
let lastPatterns: WeakRef<SecretPatterns[]> | undefined;

/** This function gives the patterns of each secret of a list. It makes only the patterns of the secrets that the last call did not have at the same place. */
function patternsOfList(secrets: readonly Secret[]): readonly SecretPatterns[] {
  const last = lastPatterns?.deref();
  let isSame = last?.length === secrets.length;
  const patterns = secrets.map((secret, index) => {
    const { user, password } = typeof secret === "string" ? { user: undefined, password: secret } : secret;
    const old = last?.[index];
    if (old?.user === user && old?.password === password) return old;
    isSame = false;
    return patternsOf(user, password);
  });
  if (!isSame) lastPatterns = new WeakRef(patterns);
  return patterns;
}

/**
 * This function removes each secret from a text, and puts a mark in its place. It removes these forms of each secret:
 *
 * - The raw form.
 * - The forms of a URL. `encodeURIComponent` and `URLSearchParams` write two of them. `URL` writes others for the user,
 *   the path and the query. The case of a percent escape is free, and an escape of an escape agrees too.
 * - The form in a JSON string, and the form in JSON inside JSON.
 * - For a pair of a user and a password, the forms of the password and of the Base64 form of `user:password`. This
 *   form is the value of an HTTP `Authorization: Basic` header. The alphabet of Base64url agrees too.
 * - For a secret of 8 bytes or more, its part of the Base64 form of a longer text, for example of `x-access-token:<token>`.
 *
 * At each position, the function removes the longest form that agrees. Forms that overlap go as one mark. Thus a secret
 * that contains a second secret goes as one mark. The function ignores an empty secret and an empty password. The user
 * of a pair stays, because a user name is not a secret. To remove the user, give it as a string also.
 *
 * A second call with the same secrets is fast, because the module keeps the patterns of the last call. It keeps them only
 * until the next garbage collection.
 *
 * @param text - The text, for example an error message.
 * @param secrets - The secrets to remove.
 * @param options - The mark in place of each secret.
 * @returns The text with a mark in place of each form of each secret.
 */
export function redactSecrets(text: string, secrets: readonly Secret[], options: RedactOptions = {}): string {
  const spans: Span[] = [];
  for (const { password, forms, inner } of patternsOfList(secrets)) {
    if (password === "") continue;
    for (const { index, 0: form } of text.matchAll(forms)) spans.push({ start: index, end: index + form.length });
    if (inner === undefined) continue;
    for (const { index, 0: form } of text.matchAll(inner)) {
      const start = /[\w+/-]/.test(text.charAt(index - 1)) ? index - 1 : index;
      spans.push({ start, end: index + form.length });
    }
  }
  if (spans.length === 0) return text;
  return maskSpans(text, spans.sort((left, right) => left.start - right.start || right.end - left.end), options.mark ?? "[secret]");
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

/**
 * The end of an escape that has a letter or a digit as its last character. A token or a name can start directly after it.
 * The escapes are a percent escape of a URL (`%3D`, also `%253D`) and an escape of a JSON string or a program (`\n`,
 * `\u001b`, `\x1b`). A color code of a terminal is one too (`ESC[33m`, also with a written `ESC`).
 */
const ESCAPE_END = String.raw`%(?:25){0,4}[\dA-Fa-f]{2}|\\(?:[abefnrtv]|x[\dA-Fa-f]{2}|u[\dA-Fa-f]{4}|[0-7]{1,3})|(?:[\x1b[bBe3]\[|\x9b)[\d;:?]*[A-Za-z]|[\x1b[bBe3]\(B`;

/** A token starts at the start of the text, after a character that is not a letter or a digit, or after an escape. */
const START = `(?<![A-Za-z0-9](?<!${ESCAPE_END}))`;

/** This function makes a frozen shape. The pattern is `start` and then `body`, with the flags of `body`. */
function shapeOf(id: string, label: string, anchors: readonly string[], body: RegExp, start: string = START): SecretShape {
  return Object.freeze({ id, label, pattern: new RegExp(`${start}${body.source}`, body.flags), anchors: Object.freeze(anchors) });
}

/**
 * The shapes of the tokens that `findSecretShapes` knows. Each pattern needs the full length of a token, so a prefix
 * alone in a sentence is not a match. A private key block goes to its end line, or to the end of the text.
 *
 * The comment at each shape names the source of the prefix and the date of the read. Most sources give no length, so the
 * least length is a rule of this package.
 */
export const SECRET_SHAPES: readonly SecretShape[] = Object.freeze([
  // The prefixes of GitHub: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-authentication-to-github (read 2026-12-30)
  shapeOf("github-fine-grained", "a fine-grained personal access token of GitHub", ["github_pat_"], /github_pat_[A-Za-z0-9_]{82,}/),
  shapeOf("github-classic", "a classic personal access token of GitHub", ["ghp_"], /ghp_[A-Za-z0-9]{36,}/),
  shapeOf("github-oauth", "an OAuth access token of GitHub", ["gho_"], /gho_[A-Za-z0-9]{36,}/),
  shapeOf("github-app-user", "a user access token of a GitHub App", ["ghu_"], /ghu_[A-Za-z0-9]{36,}/),
  // The form `ghs_APPID_JWT` of about 520 characters, and the old form of 40 characters. The last character is not a dot.
  // Source: https://github.blog/changelog/2026-10-02-stateless-github-app-installation-tokens-rolled-out/ (read 2026-12-30)
  shapeOf("github-app-installation", "an installation access token of a GitHub App", ["ghs_"], /ghs_[A-Za-z0-9._-]{35,}[A-Za-z0-9_-]/),
  shapeOf("github-app-refresh", "a refresh token of a GitHub App", ["ghr_"], /ghr_[A-Za-z0-9]{36,}/),
  // Source: https://github.blog/changelog/2021-09-23-npm-has-a-new-access-token-format/ (read 2026-12-30)
  shapeOf("npm", "an access token of npm", ["npm_"], /npm_[A-Za-z0-9]{36,}/),
  // Anthropic publishes no format. Source: https://openrouter.ai/docs/guides/features/guardrails/secret-formats (read 2026-12-30)
  shapeOf("anthropic", "an API key of Anthropic", ["sk-ant-"], /sk-ant-[A-Za-z0-9_-]{32,}/),
  // Source: https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_identifiers.html (read 2026-12-30)
  shapeOf("aws-access-key", "an access key ID of AWS", ["AKIA", "ASIA"], /(?:AKIA|ASIA)[A-Z0-9]{16}(?![A-Za-z0-9])/),
  // The prefixes `xoxb-`, `xoxp-`, `xapp-`, `xoxe.xapp-` and `xwfp-`: https://docs.slack.dev/authentication/tokens/ (read 2026-12-30)
  // The prefixes `xoxe-`, `xoxe.xoxb-` and `xoxe.xoxp-`: https://docs.slack.dev/authentication/using-token-rotation/ (read 2026-12-30)
  // Slack does not document the token `xoxc-` of a browser and its cookie `xoxd-`, which has percent escapes.
  // Source: https://securityboulevard.com/2023/11/abusing-slack-for-offensive-operations-part-2/ (read 2026-12-30)
  shapeOf("slack", "a token of Slack", ["xox", "xapp-", "xwfp-"], /(?:xoxd-[A-Za-z0-9%+/=_-]{10,}|(?:xoxe\.)?(?:xox[a-z]|xapp|xwfp)-[A-Za-z0-9-]{10,})/),
  // The syntax is `b64token` of RFC 6750: https://www.rfc-editor.org/info/rfc6750/ (read 2026-12-30). In a URL it has percent escapes.
  shapeOf("bearer", "the value of an HTTP Bearer credential", ["Bearer"], /Bearer(?:[ \t+]|%20)+(?:[A-Za-z0-9_.~+/-]|%2[BF]){20,}(?:=|%3D)*/i),
  // Source: https://www.rfc-editor.org/info/rfc7468/ (read 2026-12-30). OpenPGP adds the word `BLOCK`.
  shapeOf(
    "private-key",
    "a private key block",
    ["PRIVATE KEY"],
    /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----[\s\S]*?(?:-----END (?:[A-Z0-9]+ )*PRIVATE KEY(?: BLOCK)?-----|$)/,
    // The five hyphens start the block, so a block directly after a letter is a match too.
    "",
  ),
]);

/** A name starts at the start of the text, after a character that is not in a name, or after an escape. */
const NAME_START = `(?<![\\w.-](?<!${ESCAPE_END}))`;

/** The words before `key` that make the name of a secret key. */
const KEY_WORDS = "api|access|account|admin|auth|client|decryption|deploy|encryption|hmac|license|master|private|secret|service|session|shared|signing|ssh|storage|webhook";

/** The words before `tokens` that make the name of secrets. The name `max_tokens` is a count. */
const TOKENS_WORDS = "access|api|app|auth|bearer|bot|refresh|secret|session";

/** The options of `contextShapes` and of `isSecretName`. */
export interface SecretNameOptions {
  /**
   * More names of secrets, for example `["widget_key"]`. They add to the names that the module knows. Case is not
   * significant, `_`, `-` and `.` are the same, and any letters can come before a name. An empty name has no effect.
   */
  readonly names?: readonly string[];
}

/**
 * This function gives the pattern of a name that holds a secret, for `isSecretName` and `CONTEXT_SHAPES`. The rule reads the
 * last words of a name, with no case. A number can follow them.
 *
 * - Any letters, digits, `_`, `.` or `-` can come before most of the words. Thus `GITHUB_TOKEN`, `PGPASSWORD`,
 *   `accessToken`, `X-Api-Key` and `client_secret` are names of secrets.
 * - The words `pass`, `pat`, `pin` and `session` are short, so they need a separator or nothing before them. Thus
 *   `bypass` is not a name of a secret.
 * - The word `key` needs a word that names a secret key before it, or nothing. The same is true for `tokens`.
 * - The name `tokens` before a number is a count, for example `tokens: 1200`, so that number is not a match.
 * - The word `pwd` needs one character before it, because the variable `PWD` holds a folder.
 */
function nameOf({ names = [] }: SecretNameOptions = {}): string {
  const more = names.filter((name) => name !== "").map((name) => `|${name.split(/[_.-]/).map(escapeRegExp).join("[_.-]?")}`);
  const words = `(?:token|secret|password)[_.-]?values?|token|secrets?|pass(?:words?|wd|phrase|code)|(?:db|smtp|user)pass|credentials?|signature|sig|auth|cookie|jwt|bearer|(?:${KEY_WORDS})[_.-]?keys?|(?:${TOKENS_WORDS})[_.-]?tokens${more.join("")}`;
  return `(?:[\\w.-]*(?:(?:${words}|${START}(?:pass|pat|pin|session)|(?<=[\\w.-](?<!${ESCAPE_END}))pwd)(?:[_.-]?\\d+)?|${NAME_START}(?:key|tokens(?!(?:\\\\*["'])?${SEPARATOR}\\d+(?![\\w.-])))))`;
}

/** The space between a name, its separator and its value. It can hold color codes, as in the output of `jq -C`. */
const SPACE = String.raw`(?:\s|(?:\x1b|\\u001b)\[[\d;:]*m)`;

/** The separator between a name and its value: `:`, `=`, `:=`, `==` or `=>`, or the percent escape of `:` or `=` in a URL. No space stays after it. */
const SEPARATOR = `${SPACE}*(?:[:=]{1,3}>?|%(?:25)*3[AD])${SPACE}*(?!${SPACE})`;

/** The open quote of a value. In JSON inside JSON, it has one or more backslashes before it. */
const QUOTE = String.raw`(?:(?<esc>\\*)(?<quote>["']))?`;

/**
 * This function gives the pattern of the text up to the end quote on the line. `esc` and `quote` are the groups of the open quote.
 * The end quote has the same count of backslashes. A quote with more of them is a part of the value, unless they are
 * escaped backslashes. With no such quote, the value goes to the last quote of the line.
 */
function quotedOf(esc: string, quote: string): string {
  // With no open quote the two groups are empty. Then this pattern does not agree with an empty text.
  const end = `(?=\\k<${esc}>\\k<${quote}>(?<=["']))`;
  return `(?:[^\\n]*?(?<!\\\\)(?:\\k<${esc}>\\\\\\k<${esc}>\\\\)*${end}|[^\\n]*${end})`;
}

/** A value directly after its open quote. With no end quote, for example in a text that a limit cut, it goes to the end of the line. */
const QUOTED = `(?<=["'])(?:${quotedOf("esc", "quote")}|(?=[^\\s"'\\\\])[^\\n]+)`;

/** This function gives the pattern of a value with no quotes. It ends at a space, a quote or a character of `stops`. */
const bareOf = (stops: string): string => `(?:[^\\s"'\\\\${stops}]|\\\\+(?!["'\\\\]))+`;

/** A value of a flag: a text in quotes on one line, or the characters up to a space, a quote, `&` or `#`. */
const VALUE = `(?<secret>${QUOTED}|${bareOf("&#")})`;

/**
 * This function gives the pattern of a list or an object with its brackets, for `depth` more levels in it. A bracket in a
 * string is not an end. Each alternative starts with other characters, so a text with no end bracket costs one pass.
 */
function blockOf(depth: number): string {
  const items = String.raw`[^[\]{}"'\\]+(?=[[\]{}"'\\]|$)|\\+(?!["'\\])|\\+["'](?:[^\\]|\\+(?!["'\\]))*\\+["']|"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'`;
  return `[[{](?:${items}${depth > 0 ? `|${blockOf(depth - 1)}` : ""})*[\\]}]`;
}

/** A list or an object. With no end bracket, or with more than four levels, it goes to the end of the line. */
const BLOCK = `(?:${blockOf(3)}|[[{][^\\n]*)`;

/** The head of a YAML block (`|` or `>`) and its lines. In a JSON text, the block goes to the end of the text line. */
const YAML_BLOCK = String.raw`[|>][\d+-]*[ \t]*(?:\r?\n(?<pad>[ \t]+)[^\r\n]*(?:\r?\n(?:\k<pad>[^\r\n]*|[ \t]*(?=\r?\n|$)))*|(?:\\+r)?\\+n[^\n]*)`;

/** The place directly after a name in quotes and its separator, as in JSON. There, a bare value also ends at `,`, `}` or `]`. */
const JSON_PLACE = `["']${SEPARATOR}`;

/** A value of a parameter or a field: a text in quotes, a YAML block, a list, an object or a bare value. */
const FIELD_VALUE = `(?<secret>${QUOTED}|${YAML_BLOCK}|(?<=${JSON_PLACE})(?:${BLOCK}|${bareOf("&#,}\\]")})|(?<!${JSON_PLACE})(?![|>][\\d+-]*(?:\\s|$))(?:(?=[[{])${BLOCK}[^\\s"'&#]*|${bareOf("&#")}))`;

/** The schemes of the HTTP `Authorization` header with one text as the credential. */
const TOKEN_SCHEMES = "Basic|Bearer|Token|Negotiate|NTLM|Api-?Key|Key|GenieKey|Bot|SSWS|Splunk|DPoP";

/** The words of the schemes of the header. The other schemes have parameters. With an unknown word, the full value is the secret. */
const SCHEMES = `(?:${TOKEN_SCHEMES}|Digest|OAuth|Hawk|AWS4-HMAC-SHA256)`;

/** One text after a scheme, up to a space, a quote or a comma. A parameter with a quoted value is not one text. */
const ONE_CREDENTIAL = String.raw`(?<=(?:${TOKEN_SCHEMES})[ \t]+)(?!\w+=\\*["'][\w.~+/-])[^\s"',\\]+(?=[\s"',]|\\+[nrt"']|$)`;

/** The start of a run of the characters of a name. It is faster than `NAME_START`, for a body that takes the end of an escape too. */
const RUN_START = "(?<![\\w.-])";

/** The start of an option. The first look is for speed: it examines the text before a place only when there is a hyphen. */
const OPTION_START = `(?=-)${NAME_START}`;

/** This function makes a frozen context shape. The pattern is `start` and then `body`, with no case as the default. */
function contextShapeOf(id: string, label: string, body: string, flags = "i", start: string = NAME_START): SecretShape {
  return Object.freeze({ id, label, pattern: new RegExp(`${start}${body}`, flags) });
}

/**
 * This function makes the shape of an HTTP header. The value goes to the end of its quotes, to the end of the quotes around the
 * header, or to the end of the line. `scheme` is the pattern of the words that stay, and `rest` is a value with no quotes.
 */
function headerShapeOf(id: string, label: string, header: string, scheme: string, place: string, rest: string): SecretShape {
  const around = String.raw`(?<=(?<outerEsc>\\*)(?<outer>["'])|)`;
  const inQuotes = `(?<=["']${scheme})${quotedOf("esc", "quote")}`;
  const inOuter = `(?<=["']${header}${SEPARATOR}${scheme})${quotedOf("outerEsc", "outer")}`;
  return contextShapeOf(id, label, `${around}${header}(?:\\\\*["'])?${SEPARATOR}${QUOTE}${scheme}(?![ \\t]|${SCHEMES}(?![\\w=:.~+/-]))${place}(?<secret>${inQuotes}|${inOuter}|${rest})`);
}

/**
 * This function makes the shapes of a secret by its context. `place` is a pattern of no width directly before each
 * value: a value that it refuses is not a match. `CONTEXT_SHAPES` gives no pattern, and `REFUSE_SHAPES` gives `PLACE`.
 */
function shapesAt(place: string, options?: SecretNameOptions): SecretShape[] {
  const name = nameOf(options);
  // The words of a command before an option. A pipe, `;` or `&` ends the command. The limit keeps the time of a long line small.
  const words = `(?:[^\\n"'|;&]|"[^"\\n]*"|'[^'\\n]*'){0,1000}`;
  return [
    contextShapeOf(
      "secret-parameter",
      "the value of a parameter, a variable or a field with the name of a secret",
      // The first look is for speed: most words of a text have no separator after them. It reads each word one time, up to its end.
      `(?<!//)(?=[\\w.-]+(?![\\w.-])(?:\\\\*["'])?${SEPARATOR})${name}(?:\\\\*["'])?${SEPARATOR}${QUOTE}${place}${FIELD_VALUE}`,
      "i",
      RUN_START,
    ),
    contextShapeOf("secret-flag", "the value after a flag with the name of a secret", `-{1,2}${name}${SPACE}+(?![-<>|])${QUOTE}${place}${VALUE}`, "i", OPTION_START),
    // The match starts at "://", and the pattern reads the scheme before it. A match from the scheme takes quadratic time on "a+a+a+".
    contextShapeOf("url-password", "the password in the user part of a URL", `://(?<=${NAME_START}[a-z][a-z0-9+.-]*://)[^\\s/?#@:]*:${place}(?<secret>[^\\s/?#@]+)@`, "i", ""),
    headerShapeOf("authorization", "the credential of an HTTP Authorization header", "(?:Proxy-)?Authorization", `(?:${SCHEMES}[ \\t]+)?`, place, `${ONE_CREDENTIAL}|[^\\n]+`),
    headerShapeOf("cookie", "the cookies of an HTTP Cookie or Set-Cookie header", "(?:Set-)?Cookie", "", place, "[^\\s=;,]+=[^\\n]*"),
    contextShapeOf(
      "user-password",
      "the password of the user option of curl",
      `(?:(?:-u|--user|--proxy-user)(?:\\s+|=)|-[\\da-z#]*u\\s*(?<=curl\\s${words}))${QUOTE}(?:(?<=["'])[^:"'\\n]*|[^\\s:"']*):${place}(?<secret>(?<=-[\\w#-]*(?:\\s+|=)?\\\\*["'][^:"'\\n]*:)${quotedOf("esc", "quote")}|(?:"[^"\\n]*"|'[^'\\n]*')(?=\\s|$)|${bareOf("")})`,
      "i",
      OPTION_START,
    ),
    contextShapeOf("sshpass-password", "the password of the option -p of sshpass", `sshpass(?:\\s+-[A-Za-z]+)*?\\s+-p\\s*${QUOTE}${place}${VALUE}`),
    // The case is significant: `-P` is the port of `mysql`. After `-p` and a space, `mysql` asks for the password.
    contextShapeOf(
      "client-password",
      "the password of the option -p of mysql or of the option -a of redis-cli",
      `(?:(?:mysql|mariadb)[\\w-]*(?=\\s)${words}?\\s-p(?!\\d+:\\d)|redis-cli(?=\\s)${words}?\\s-a\\s+)${QUOTE}${place}${VALUE}`,
      "",
    ),
  ];
}

/**
 * The shapes of a secret by its context. The context is the name of a parameter, a flag, a field or a header, or the
 * user part of a URL. A match is the value only, so the name stays: `--password [secret]`. These shapes find a secret that has no
 * known form, for example a password. They can also match a text with no secret, for example `token: none`. Thus use
 * them to redact a log line or a command line, together with `SECRET_SHAPES`, and not to refuse a text. `LOG_SHAPES` is
 * the two lists together. To add names of secrets, use `contextShapes`.
 *
 * To refuse a text, use `REFUSE_SHAPES`.
 *
 * - `secret-parameter`: a name of a secret, then `=` or `:`, then the value. Examples are `?access_token=v`,
 *   `GITHUB_TOKEN=v`, `--password=v`, `"apiKey": "v"` and `X-Api-Key: v`. A name directly after `//` is the user
 *   of a URL, so it is not a match. The value can be in JSON inside JSON. A list, an object or a YAML block goes as one value.
 * - `secret-flag`: a flag with a name of a secret, a space and the value, for example `--token v`. A value can start
 *   with `-`, `<`, `>` or `|`. Then it is the next flag or a part of the shell, so it is not a match.
 * - `url-password`: the password of the user part of a URL, for example `https://user:v@host`.
 * - `authorization`: the value of an `Authorization` or `Proxy-Authorization` header, after its scheme. An example is
 *   `Authorization: Basic v`. An unknown scheme goes with the value, and a value with parameters goes to its end.
 * - `cookie`: the full value of a `Cookie` or `Set-Cookie` header.
 * - `user-password`: the password of a `user:password` after the flag `-u`, `--user` or `--proxy-user` of curl. After the
 *   word `curl`, the forms `-uuser:v` and `-su user:v` agree too.
 * - `sshpass-password`: the password after the option `-p` of `sshpass`.
 * - `client-password`: the password in `mysql -pv` and in `redis-cli -a v`.
 */
export const CONTEXT_SHAPES: readonly SecretShape[] = Object.freeze(shapesAt(""));

/**
 * This function gives the shapes of `CONTEXT_SHAPES` with more names of secrets. Call it one time, and keep the list.
 *
 * @example
 * ```ts
 * const shapes = [...SECRET_SHAPES, ...contextShapes({ names: ["widget_key"] })];
 * redactSecretShapes("ACME_WIDGET_KEY=v1", { shapes }); // "ACME_WIDGET_KEY=[secret]"
 * ```
 *
 * @param options - The names to add.
 * @returns The shapes, in a frozen list.
 */
export function contextShapes(options: SecretNameOptions = {}): readonly SecretShape[] {
  return Object.freeze(shapesAt("", options));
}

/** The shapes to redact a log line or a command line: `SECRET_SHAPES` and then `CONTEXT_SHAPES`. */
export const LOG_SHAPES: readonly SecretShape[] = Object.freeze([...SECRET_SHAPES, ...CONTEXT_SHAPES]);

/**
 * The first character of a value that names the place of a secret, not the secret. Examples are a variable (`$TOKEN`,
 * `${TOKEN}`, `%TOKEN%`), a placeholder (`<token>`, `{{token}}`), a file for curl (`@file`) and a path (`/run/t`,
 * `~/t`, `./t`). A quote can come before it.
 */
const PLACE = "(?![\"']?[$<%{@/~.])";

/**
 * The shapes of a check that refuses a text with a secret, for example a command that a person saves to copy later.
 * Use them together with `SECRET_SHAPES`. A report gives `id` and `label`, and not the secret.
 *
 * - The first shapes are the shapes of `CONTEXT_SHAPES`. But a value that names the place of a secret is not a match:
 *   `--password "$PASS"` and `--token <token>` pass, and `--password hunter2` is a match. The options `-f` and `-e`
 *   of `sshpass` name a file and a variable, so they pass.
 * - `opaque-token`: a string of 32 or more letters, digits, `_` and `-`, with an upper-case letter, a lower-case letter
 *   and a digit. It finds a token of a service that `SECRET_SHAPES` does not know. A hexadecimal hash has no upper-case
 *   letter, so it passes.
 *
 * These shapes can refuse a text with no secret, for example `token: none`. A check that refuses a text accepts that
 * cost. To redact a log line, use `CONTEXT_SHAPES`.
 */
export const REFUSE_SHAPES: readonly SecretShape[] = Object.freeze([
  ...shapesAt(PLACE),
  Object.freeze({
    id: "opaque-token",
    label: "a long string with the form of a token",
    pattern: /(?<![\w-])(?=[\w-]*[A-Z])(?=[\w-]*[a-z])(?=[\w-]*\d)[\w-]{32,}(?![\w-])/,
  }),
]);

/** This function gives the pattern of a full name of a secret. The header `Authorization` has its own shape, so it is a name here. */
const fullNameOf = (options?: SecretNameOptions): RegExp => new RegExp(`^(?:${nameOf(options)}|(?:proxy-)?authorization)$`, "i");

const SECRET_NAME = fullNameOf();

/**
 * This function tells if a name is the name of a secret, by the rule of `CONTEXT_SHAPES`. Use it on the key of a field
 * of a document or on the name of a variable. Then you can redact the value of each field with such a name.
 *
 * @param name - The name, for example `GITHUB_TOKEN` or `client_secret`.
 * @param options - More names of secrets.
 * @returns `true` if the last word of the name is the name of a secret.
 */
export function isSecretName(name: string, options?: SecretNameOptions): boolean {
  return (options === undefined ? SECRET_NAME : fullNameOf(options)).test(name);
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
  return maskSpans(text, findSecretShapes(text, options.shapes), options.mark ?? "[secret]");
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

/** What goes under a key: nothing (0), each text (1), or each text and each number (2). */
type Level = 0 | 1 | 2;

/** The options of `redactValue`. */
export interface RedactValueOptions extends RedactShapeOptions, ValueScanOptions {
  /** The known secrets, as for `redactSecrets`. */
  readonly secrets?: readonly Secret[];
}

/**
 * This function gives a copy of a value with a mark in place of each secret in each text and in each key. Use it before
 * `JSON.stringify`, for a log record or the JSON output of a tool. A redaction of the JSON text can miss a secret after an
 * escape, and it can break the JSON.
 *
 * - Each text and each key goes through `redactSecrets` with `secrets`, and then through `redactSecretShapes` with `shapes`.
 * - A shape of `CONTEXT_SHAPES` reads the name before a value. So with `LOG_SHAPES`, each text and each number under a
 *   key with the name of a secret goes. A list or an object under that key has no text and no number after that.
 *   `contextShapes({ names })` adds names.
 * - A number goes when it is the full text of a known secret. Each other number, `true`, `false` and `null` stay.
 * - Two keys that become the same text get a number, so no field goes away.
 * - The copy has the form that `JSON.stringify` reads. A `Date`, a `URL` and each other object with `toJSON` gives its
 *   JSON value, and an instance of a class gives its fields. A cycle and a bigint stay, so `JSON.stringify` throws for them.
 *
 * @param value - The value, for example the result of a command.
 * @param options - The mark, the shapes, the known secrets, and the keys to keep with the values under them.
 * @returns The copy. A JSON value with no secret gives an equal value.
 */
export function redactValue(value: unknown, options: RedactValueOptions = {}): unknown {
  const { mark = "[secret]", shapes = SECRET_SHAPES, secrets = [], skipKeys } = options;
  const skipped = new Set(skipKeys);
  const passwords = new Set(secrets.map((secret) => (typeof secret === "string" ? secret : secret.password)));
  const clean = (text: string): string => redactSecretShapes(redactSecrets(text, secrets, { mark }), { mark, shapes });

  const finds = (key: string, item: string): boolean => findSecretShapes(`${key}=${item}`, shapes).some((match) => match.start === key.length + 1);
  /** The level of each key: a shape finds no value after this name (0), only a text (1), or also a number (2). */
  const levels = new Map<string, Level>();
  const levelOf = (key: string): Level => {
    let level = levels.get(key);
    if (level === undefined) {
      level = finds(key, "x") ? (finds(key, "1") ? 2 : 1) : 0;
      levels.set(key, level);
    }
    return level;
  };

  // The copies of the objects at each level. An object that comes two times at a level gets one copy.
  const copies = [new Map<object, unknown>(), new Map<object, unknown>(), new Map<object, unknown>()] as const;
  const work: { readonly from: object; readonly to: Record<string, unknown> | unknown[]; readonly level: Level }[] = [];
  const convert = (item: unknown, level: Level): unknown => {
    const plain = item instanceof String || item instanceof Number || item instanceof Boolean ? item.valueOf() : item;
    if (typeof plain === "string") return level > 0 && plain !== "" ? mark : clean(plain);
    if (typeof plain === "number" || typeof plain === "bigint") return level === 2 || passwords.has(String(plain)) ? mark : plain;
    // `JSON.stringify` leaves a function out. In the copy, a function with the name `toJSON` gives the original again.
    if (typeof plain === "function") return undefined;
    if (typeof plain !== "object" || plain === null) return plain;
    const to = Array.isArray(plain) ? [] : {};
    work.push({ from: plain, to, level });
    return to;
  };
  const copyOf = (key: string, item: unknown, level: Level): unknown => {
    if ((typeof item !== "object" && typeof item !== "function") || item === null) return convert(item, level);
    const known = copies[level];
    if (known.has(item)) return known.get(item);
    const { toJSON } = item as { readonly toJSON?: unknown };
    const copy = convert(typeof toJSON === "function" ? toJSON.call(item, key) : item, level);
    known.set(item, copy);
    return copy;
  };

  const result = copyOf("", value, 0);
  for (let next = work.pop(); next !== undefined; next = work.pop()) {
    const { from, to, level } = next;
    if (Array.isArray(to)) {
      for (const [index, item] of (from as unknown[]).entries()) to.push(copyOf(String(index), item, level));
      continue;
    }
    for (const [key, item] of Object.entries(from)) {
      const isKept = skipped.has(key);
      const base = isKept ? key : clean(key);
      let name = base;
      // Only a key that changes can be equal to a different key of the object.
      for (let count = 2; name !== key && (Object.hasOwn(to, name) || Object.hasOwn(from, name)); count += 1) name = `${base} ${count}`;
      const copy = isKept ? item : copyOf(key, item, Math.max(level, levelOf(key)) as Level);
      // An assignment to `__proto__` makes no field.
      Object.defineProperty(to, name, { value: copy, configurable: true, enumerable: true, writable: true });
    }
  }
  return result;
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
