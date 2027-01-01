/**
 * This module finds the shapes of secrets in a text: the tokens of known services, and the values with the name of a secret.
 */
import { escapeRegExp } from "./escape.ts";
import { maskSpans, type RedactOptions } from "./redact-spans.ts";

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
  readonly shapes?: readonly SecretShape[] | undefined;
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
 * The source of each prefix and the date of its last read are data: `test/secret-shape-sources.json`. A new shape needs its
 * row there. Most sources give no length, so the least length is a rule of this package.
 */
export const SECRET_SHAPES: readonly SecretShape[] = Object.freeze([
  shapeOf("github-fine-grained", "a fine-grained personal access token of GitHub", ["github_pat_"], /github_pat_[A-Za-z0-9_]{82,}/),
  shapeOf("github-classic", "a classic personal access token of GitHub", ["ghp_"], /ghp_[A-Za-z0-9]{36,}/),
  shapeOf("github-oauth", "an OAuth access token of GitHub", ["gho_"], /gho_[A-Za-z0-9]{36,}/),
  shapeOf("github-app-user", "a user access token of a GitHub App", ["ghu_"], /ghu_[A-Za-z0-9]{36,}/),
  shapeOf("github-app-installation", "an installation access token of a GitHub App", ["ghs_"], /ghs_[A-Za-z0-9._-]{35,}[A-Za-z0-9_-]/),
  shapeOf("github-app-refresh", "a refresh token of a GitHub App", ["ghr_"], /ghr_[A-Za-z0-9]{36,}/),
  shapeOf("npm", "an access token of npm", ["npm_"], /npm_[A-Za-z0-9]{36,}/),
  shapeOf("anthropic", "an API key of Anthropic", ["sk-ant-"], /sk-ant-[A-Za-z0-9_-]{32,}/),
  shapeOf("openai", "an API key of OpenAI or of a service with the same form", ["sk-"], /sk-(?:(?:proj|svcacct|admin)-[A-Za-z0-9_-]{32,}|[A-Za-z0-9]{32,})/),
  shapeOf("stripe", "a secret key of Stripe or the signing secret of a webhook", ["k_live_", "k_test_", "k_org_", "whsec_"], /(?:[sr]k_(?:org_)?(?:live|test)_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9+/]{24,}=*)/),
  shapeOf("google", "an API key of Google", ["AIza"], /AIza[A-Za-z0-9_-]{35,}/),
  shapeOf("gitlab", "a token of GitLab", ["glpat-", "gldt-", "glrt-", "glcbt-", "glptt-", "glft-", "glimt-", "glagent-", "gloas-"], /gl(?:pat|dt|rt|cbt|ptt|ft|imt|agent|oas)-[A-Za-z0-9_.-]{19,}[A-Za-z0-9_-]/),
  shapeOf("tailscale", "a key of Tailscale", ["tskey-"], /tskey-(?:auth|api|client|scim|webhook)-[A-Za-z0-9-]{16,}/),
  shapeOf("huggingface", "an access token of Hugging Face", ["hf_", "api_org_"], /(?:hf|api_org)_[A-Za-z0-9]{30,}/),
  // The limit of the first part keeps the time of a long text small. An encrypted token has five parts, and its second part can be empty.
  shapeOf("jwt", "a JSON Web Token", ["eyJ"], /eyJ[A-Za-z0-9_-]{10,1024}\.[A-Za-z0-9_-]*\.[A-Za-z0-9_-]{10,}(?:\.[A-Za-z0-9_-]+){0,2}/),
  shapeOf("aws-access-key", "an access key ID of AWS", ["AKIA", "ASIA"], /(?:AKIA|ASIA)[A-Z0-9]{16}(?![A-Za-z0-9])/),
  shapeOf("slack", "a token of Slack", ["xox", "xapp-", "xwfp-"], /(?:xoxd-[A-Za-z0-9%+/=_-]{10,}|(?:xoxe\.)?(?:xox[a-z]|xapp|xwfp)-[A-Za-z0-9-]{10,})/),
  shapeOf("bearer", "the value of an HTTP Bearer credential", ["Bearer"], /Bearer(?:[ \t+]|%20)+(?:[A-Za-z0-9_.~+/-]|%2[BF]){20,}(?:=|%3D)*/i),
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
  readonly names?: readonly string[] | undefined;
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

/**
 * The space between a name, its separator and its value. It can hold color codes, as in the output of `jq -C`. It holds no
 * line end. The next line of a text is usually not the value of a name at the end of a line.
 */
const SPACE = String.raw`(?:[^\S\r\n]|(?:\x1b|\\u001b)\[[\d;:]*m)`;

/**
 * The line end and the indentation before a value that stands alone on the next line, as in YAML and in code with long lines. The
 * value is one text in quotes that is not a name, or one word with no `:` or open bracket at its end. The last look is for speed: a
 * lookbehind reads this pattern from its end, and then it refuses most places before it reads the word.
 */
const NEXT_LINE = String.raw`[^\S\r\n]*\r?\n[ \t]+(?=(?:"[^"\r\n]*"|'[^'\r\n]*')(?!\s*:)|[^\s"']+(?<![:{([])[ \t]*(?:[\r\n]|$))(?<=[ \t])`;

/** The separator between a name and its value: `:`, `=`, `:=`, `==` or `=>`, or the percent escape of `:` or `=` in a URL. No space stays after it. */
const SEPARATOR = `${SPACE}*(?:[:=]{1,3}>?|%(?:25)*3[AD])(?:${SPACE}*(?!${SPACE})|${NEXT_LINE})`;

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

/** The text before the user part of a URL. The match starts at `://`, and the pattern reads the scheme before it. A match from the scheme takes quadratic time on `a+a+a+`. */
const URL_HEAD = `://(?<=${NAME_START}[a-z][a-z0-9+.-]*://)`;

/**
 * The password of a URL. It goes to the last `@` before the host, so an `@` in the password is a part of it. A password
 * with a `/`, `?` or `#` is an error in the URL, but a tool can print it. Then the host is after the next `@`. A port and a path are not a password.
 */
const URL_PASSWORD = `[^\\s/?#@]+(?:@[^\\s/?#@"'<>\\\\]*(?=@))*|(?!\\d+(?:[/?#]))(?:[^\\s"'<>@:\\\\]|:(?!//))+(?:@[^\\s/?#@"'<>\\\\]*(?=@))*`;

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
    contextShapeOf("url-password", "the password in the user part of a URL", `${URL_HEAD}(?!\\[)[^\\s/?#@:]*:${place}(?<secret>${URL_PASSWORD})@`, "i", ""),
    contextShapeOf("url-user", "a token as the user of a URL", `${URL_HEAD}${place}(?<secret>(?=[^\\s/?#@:]*\\d)(?=[^\\s/?#@:]*[a-z])[\\w.~%+-]{16,})(?=(?::[^\\s/?#@]*)?@)`, "i", ""),
    headerShapeOf("authorization", "the credential of an HTTP Authorization header", "(?:Proxy-)?Authorization", `(?:${SCHEMES}[ \\t]+)?`, place, `${ONE_CREDENTIAL}|[^\\n]+`),
    // The limit of the name of a cookie keeps the time of a long run of header names small
    headerShapeOf("cookie", "the cookies of an HTTP Cookie or Set-Cookie header", "(?:Set-)?Cookie", "", place, "[^\\s=;,]{1,1000}=[^\\n]*"),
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
 * - `url-password`: the password of the user part of a URL, for example `https://user:v@host`. It goes to the last `@` before the host.
 * - `url-user`: a user of a URL with the form of a token: 16 or more characters, with a letter and a digit.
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

/** The shapes of the catalog with no flag `i`. The anchors in a text tell if the text can have them. */
const SCANNED = new Set(SECRET_SHAPES.filter(({ pattern }) => !pattern.ignoreCase));

/**
 * Each anchor of the catalog in a text. One pass finds them, and without it each shape costs one more pass over each text. At one
 * place, `sk-ant-` comes before `sk-`, and it holds `sk-` too. An anchor that starts in a different anchor starts no token.
 */
const ANCHORS = new RegExp(SECRET_SHAPES.flatMap(({ anchors = [] }) => anchors).join("|"), "g");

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
  // For a short list, the passes of its patterns cost less than the pass for the anchors.
  const found = shapes.length < SECRET_SHAPES.length ? undefined : (text.match(ANCHORS)?.join() ?? "");
  for (const shape of shapes) {
    if (found !== undefined && SCANNED.has(shape) && !(found && shape.anchors?.some((anchor) => found.includes(anchor)))) continue;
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
