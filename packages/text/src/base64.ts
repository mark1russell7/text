/**
 * The entry `@mark1russell7/text/base64`: a strict codec of base64 and base64url (RFC 4648, sections 4 and 5). It is a
 * separate entry, so the root entry keeps its size. The entry imports no module.
 *
 * A decoder accepts only the canonical text of its bytes. Thus each list of bytes has one text, and no two texts
 * give the same bytes. The functions use `btoa` and `atob`, which Node.js and each browser have.
 */

// The number of bytes that one call of `String.fromCharCode` gets. It keeps the argument list small.
const BLOCK = 0x8000;

// The two functions of each host. The package has no type library of a browser or of Node.js.
const { atob, btoa } = globalThis as unknown as { readonly atob: (text: string) => string; readonly btoa: (binary: string) => string };

/**
 * This function gives the base64 text of the bytes: the standard alphabet, with padding.
 *
 * @param bytes - The bytes. A `Buffer` of Node.js is also a `Uint8Array`.
 * @returns The canonical base64 text. No bytes give the empty text.
 */
export function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let at = 0; at < bytes.length; at += BLOCK) binary += String.fromCharCode(...bytes.subarray(at, at + BLOCK));
  return btoa(binary);
}

/**
 * This function gives the bytes of a canonical base64 text. It gives `undefined` for each other text:
 *
 * - a character outside the standard alphabet, for example white space or the `-` and `_` of base64url,
 * - padding that is absent, too long or not at the end,
 * - a last character with bits that are not zero, for example `QR==`, which some decoders read as the byte of `QQ==`.
 *
 * @param text - The text to decode.
 * @returns The bytes, or `undefined` when the text is not the text that `encodeBase64` gives for them.
 */
export function decodeBase64(text: string): Uint8Array<ArrayBuffer> | undefined {
  let binary: string;
  try {
    binary = atob(text);
  } catch {
    return undefined;
  }
  // `atob` ignores white space, absent padding and the last bits. The second encode finds each of these.
  if (btoa(binary) !== text) return undefined;
  const bytes = new Uint8Array(binary.length);
  for (let at = 0; at < binary.length; at += 1) bytes[at] = binary.charCodeAt(at);
  return bytes;
}

/**
 * This function gives the number of bytes of a canonical base64 text, with no decode. It does not examine the text: use
 * `decodeBase64` for a text that you do not trust.
 *
 * @param text - The canonical base64 text, for example a result of `encodeBase64`.
 * @returns The number of bytes that the text holds.
 */
export function base64Size(text: string): number {
  const padding = text.endsWith("==") ? 2 : text.endsWith("=") ? 1 : 0;
  return (text.length / 4) * 3 - padding;
}

/**
 * This function gives the base64url text of the bytes: `-` and `_` for `+` and `/`, with no padding. The text needs no
 * escape in a URL or a file name.
 *
 * @param bytes - The bytes.
 * @returns The canonical base64url text. No bytes give the empty text.
 */
export function encodeBase64Url(bytes: Uint8Array): string {
  return encodeBase64(bytes).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/**
 * This function gives the bytes of a canonical base64url text with no padding. It gives `undefined` for each other text,
 * also for a text with `+`, `/` or `=`.
 *
 * @param text - The text to decode.
 * @returns The bytes, or `undefined` when the text is not the text that `encodeBase64Url` gives for them.
 */
export function decodeBase64Url(text: string): Uint8Array<ArrayBuffer> | undefined {
  if (/[+/=]/.test(text)) return undefined;
  return decodeBase64(text.replaceAll("-", "+").replaceAll("_", "/") + "=".repeat((4 - (text.length % 4)) % 4));
}
