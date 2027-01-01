/**
 * This module finds and removes the name of the user in each home folder of a text.
 */

/**
 * The names in a home folder that name no person: the users of CI and of containers, and placeholders. This is
 * the one list: a rule that refuses a home folder in a file imports it.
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
  readonly anonymous?: readonly string[] | undefined;
}

/** The options of `redactHomeFolders`. */
export interface RedactHomeOptions extends HomeFolderOptions {
  /** The text in place of each name. The default is `<user>`. */
  readonly mark?: string | undefined;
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
 * is `\`, `\\` or `/`. A name stops at a slash, a quote or a character that a path does not have. It also stops at a space,
 * unless the same separator comes after at most three more words. Then the words are one name, as in `Ada Example`.
 */
const WINDOWS_HOME = /\b[A-Za-z]:(?:\\{1,2}|\/)[Uu][Ss][Ee][Rr][Ss](?<separator>\\{1,2}|\/)(?<name>(?<word>[^\\/\s"'`<>|:*?%$(){}[\],;]+)(?: [^\\/\s"'`<>|:*?%$(){}[\],;]+){1,3}(?=\k<separator>)|[^\\/\s"'`<>|:*?%$(){}[\],;]+)/dg;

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
 * skips a name that names no person. It also finds the forms of the next list.
 *
 * - A Windows home folder in WSL (`/mnt/c/Users/<name>`), Git Bash (`/c/Users/<name>`) and Cygwin (`/cygdrive/c/Users/<name>`).
 * - A Linux home folder below `/var`, as on Fedora Silverblue (`/var/home/<name>`).
 *
 * After a drive letter and a colon, a name can have spaces when the path goes on after it. In each other form, the name stops
 * at the first space. When the first word of a name with spaces names no person, the name is only that word. Thus
 * `C:\Users\User <last name>\src` is no match. Periods at the end of a name do not count for the names of no person, because they can end a sentence.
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
  /** This function tells if a name names no person. A name of periods only is no name. */
  const isAnonymous = (name: string): boolean => {
    let end = name.length;
    while (name.charAt(end - 1) === ".") end -= 1;
    return end === 0 || anonymous.has(name.slice(0, end).toLowerCase());
  };
  const candidates: HomeFolderMatch[] = [];
  const add = (start: number, match: RegExpExecArray): void => {
    const [nameStart, end] = match.indices?.groups?.["name"] ?? [0, 0];
    candidates.push({ start, nameStart, end, name: match.groups?.["name"] ?? "" });
  };
  for (const match of text.matchAll(WINDOWS_HOME)) {
    add(match.index, match);
    const { name = "", word } = match.groups ?? {};
    // A word that names no person is not the first name of a person, as in `C:\Users\runner and a\b`.
    if (word === undefined || isAnonymous(name) || !isAnonymous(word)) continue;
    const last = candidates.pop()!;
    candidates.push({ ...last, name: word, end: last.nameStart + word.length });
  }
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
    if (isAnonymous(candidate.name)) continue;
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
