/**
 * This module removes the user of each address `user@host` from a text.
 */
import { ANONYMOUS_HOME_NAMES, type RedactHomeOptions } from "./redact-home.ts";

/** The user part of a URL with a password: `user:password` between `//` and the last `@` before the host. */
const URL_USER = /(?<=\/\/)[^\s/@:]+:[^\s/@]*(?:@[^\s/@"'<>]*(?=@))*(?=@)/gu;

/**
 * The user of an address `user@host`. In a URL, the `@` can be `%40`. The host starts with a letter, a digit, `_` or the `[` of an
 * address in brackets. The characters `!`, `#`, `'`, `*`, `^` and `~` are a part of the user only between two other characters,
 * because a quote or a mark can come before an address. The other characters that an email address permits (`/`, `=`, `&`, `?`,
 * `{`, `|`, `}`, `$` and the backtick) separate the words of a command or a URL, so they end a user.
 */
const ADDRESS_USER = /(?<![\p{L}\p{M}\p{N}._%+-][!#'*^~]?)[\p{L}\p{M}\p{N}._%+-]+(?:[!#'*^~][\p{L}\p{M}\p{N}._%+-]+)*(?=(?:@|%40)[\p{L}\p{N}_[])/gu;

/**
 * This function puts a mark in place of the user of each address `user@host` in a text. Examples are an email address, the
 * target of `ssh` or `scp`, and the user part of a URL. The host stays. Use it on a command or a log line before it
 * goes to a person outside the team.
 *
 * - The function keeps `git` and each name of `ANONYMOUS_HOME_NAMES`, because they name no person.
 * - The user part of a URL with a password gives one mark for the name and the password.
 * - The function also finds the form `user%40host` of a URL and a host in brackets. In a user, it reads letters, digits and the
 *   characters `._%+-!#'*^~`. Each other character ends the user.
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
