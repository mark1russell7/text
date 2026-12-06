/**
 * The entry `@mark1russell7/text/links`: the web links of a plain text, for a page that shows a message with its links.
 * It is a separate entry, so the root entry keeps its size.
 */

// Each candidate: `http://` or `https://` after a character that is not a letter, a digit or `_`, then each character up
// to white space, `<`, `>`, `"` or a backtick.
const CANDIDATE = /\bhttps?:\/\/[^\s<>"`]+/gi;

// The characters that end a sentence, a quote or an emphasis of Markdown. At the end of a candidate, they are not part of the link.
const TRAILING = ".,:;!?'*_~";

// Each closing bracket and its opening bracket. At the end of a candidate, a closing bracket with no opening bracket is not part of the link.
const CLOSING: Readonly<Record<string, string>> = { ")": "(", "]": "[", "}": "{" };

/** A web link of a plain text: its URL and its place in the text. */
export interface TextLink {
  /** The URL: the text from `start` to `end`. */
  readonly url: string;
  /** The index of the first character of the link in the text. */
  readonly start: number;
  /** The index after the last character of the link in the text. */
  readonly end: number;
}

/** This function gives the length of a candidate with no sentence punctuation and no unmatched closing bracket at its end. */
function linkLength(candidate: string): number {
  const counts: Record<string, number> = {};
  for (const character of candidate) counts[character] = (counts[character] ?? 0) + 1;
  let end = candidate.length;
  for (; end > 0; end--) {
    const last = candidate[end - 1] as string;
    const opening = CLOSING[last];
    if (opening !== undefined && (counts[last] as number) > (counts[opening] ?? 0)) counts[last] = (counts[last] as number) - 1;
    else if (!TRAILING.includes(last)) break;
  }
  return end;
}

/**
 * This function finds the web links of a plain text: each URL that starts with `http://` or `https://`.
 *
 * - A link ends at white space, `<`, `>`, `"` or a backtick.
 * - The punctuation of a sentence after a link is not part of it: `.`, `,`, `:`, `;`, `!`, `?`, `'`, `*`, `_` and `~`.
 *   So "Open https://example.com/a." gives the link `https://example.com/a`.
 * - A closing bracket `)`, `]` or `}` at the end is part of the link only when the link has its opening bracket. So
 *   "(https://example.com/a)" gives `https://example.com/a`, and `https://example.com/Kind_(type)` keeps its `)`.
 * - A link needs a character after `//`. The scheme can have capital letters.
 *
 * The rules are those of the extended autolinks of GitHub Flavored Markdown, for plain text. The function does not
 * check the URL: it finds the text of each link. The indexes are UTF-16 indexes, as in `slice`.
 *
 * @param text - The plain text.
 * @returns Each link, in the order of the text. The links do not overlap.
 */
export function textLinks(text: string): TextLink[] {
  const links: TextLink[] = [];
  for (const match of text.matchAll(CANDIDATE)) {
    const url = match[0].slice(0, linkLength(match[0]));
    if (url.length > url.indexOf("//") + 2) links.push({ url, start: match.index, end: match.index + url.length });
  }
  return links;
}
