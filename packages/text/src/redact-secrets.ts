/**
 * This module removes the known secrets from a text. A secret goes into a text in more than one form. The forms are the
 * raw form and the forms of a URL, of a JSON string and of Base64, for example an HTTP Basic credential.
 */
import { encodeBase64 } from "./base64.ts";
import { escapeRegExp } from "./escape.ts";
import { maskSpans, type RedactOptions, type Span } from "./redact-spans.ts";

/**
 * A secret to remove from a text. A string is a key, a token or a password. A pair of a user and a password is an HTTP
 * Basic credential: the function also removes the password and the Base64 form of `user:password`. With an empty password,
 * it removes only the Base64 form, because some services take a token as the user.
 */
export type Secret = string | { readonly user: string; readonly password: string };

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
  return text.replaceAll("+", () => `(?:[+-]|${escapePattern("%2B")})`).replaceAll("/", () => `(?:[/_]|${escapePattern("%2F")})`);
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
  /** The value is `undefined` for an empty secret, because it has no form. */
  readonly forms: RegExp | undefined;
  /** The secret in the Base64 form of a longer text. One more character before a match has some bits of the secret. */
  readonly inner: RegExp | undefined;
}

/**
 * This function makes the patterns of a password, and of the Base64 form of its pair when there is a user. A password from a
 * file can have a line end that no text has. So the function also takes the password with no white space at its ends.
 */
function patternsOf(user: string | undefined, password: string): SecretPatterns {
  const encoder = new TextEncoder();
  const trimmed = password.trim();
  const texts = trimmed === password || trimmed === "" ? [password] : [password, trimmed];
  // With no user and no password, the pair is the text `:` only. Its Base64 form `Og` agrees with other texts.
  const pairs = user === undefined || (user === "" && password === "") ? [] : texts.map((text) => base64Pattern(encodeBase64(encoder.encode(`${user}:${text}`)).replace(/=+$/, "")) + PADDING);
  // The pair of an empty password can be short. Thus it must be a whole Base64 text, not a part of a word.
  if (password === "") return { user, password, forms: pairs[0] === undefined ? undefined : new RegExp(`(?<![\\w+/-])${pairs[0]}(?![\\w+/=-])`, "g"), inner: undefined };
  const forms = texts.flatMap((text) => {
    // A JSON string has other escapes. JSON in JSON has the escapes of the escapes. The longest form comes first.
    const json = JSON.stringify(text).slice(1, -1);
    const escaped = json === text ? [] : [JSON.stringify(json).slice(1, -1), json].map(escapeRegExp);
    return [...escaped, urlPattern(text)];
  });
  const inner = innerPatterns(encoder.encode(texts.at(-1)!));
  return {
    user,
    password,
    forms: new RegExp([...pairs, ...forms].join("|"), "g"),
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
    const { user, password } = typeof secret === "string" ? { user: undefined, password: secret } : (secret ?? {});
    // A variable of the environment that is not set gives `undefined`. The message names the place, and never the value.
    if (typeof password !== "string") throw new TypeError(`redactSecrets: the secret at position ${index} is not a text. Leave it out, or give an empty text.`);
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
 * that contains a second secret goes as one mark. The user of a pair stays, because a user name is not a secret. To remove
 * the user, give it as a string also.
 *
 * - White space at the ends of a secret is not significant, for example the line end of a file with a token.
 * - The function ignores an empty secret. For a pair with an empty password, it removes the Base64 form of `user:`.
 * - A short secret agrees with many texts, and each of them goes. The function does not refuse it.
 *
 * A second call with the same secrets is fast, because the module keeps the patterns of the last call. It keeps them only
 * until the next garbage collection.
 *
 * @param text - The text, for example an error message.
 * @param secrets - The secrets to remove.
 * @param options - The mark in place of each secret.
 * @returns The text with a mark in place of each form of each secret.
 * @throws TypeError when a secret is not a text or a pair, for example `undefined`. The message does not hold a secret.
 */
export function redactSecrets(text: string, secrets: readonly Secret[], options: RedactOptions = {}): string {
  const spans: Span[] = [];
  for (const { forms, inner } of patternsOfList(secrets)) {
    if (forms === undefined) continue;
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
