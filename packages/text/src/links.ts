/**
 * The entry `@mark1russell7/text/links`: the web links of a plain text, for a page that shows a message with its links.
 * It is a separate entry, so the root entry keeps its size.
 */

// Each candidate: `http://` or `https://` after a character that is not a letter, a digit or `_`, then each character up
// to white space, `<`, `>`, `"`, a backtick or the punctuation of Chinese and Japanese. The block of that punctuation also has letters and numerals, for example
// U+3005 and U+3007. They are a part of the link.
const CANDIDATE = /\bhttps?:\/\/[^\s<>"`\u3001-\u3004\u3008-\u3020\u3030\u303d-\u303f\uff01\uff08\uff09\uff0c\uff1a\uff1b\uff1f]+/gi;

// The characters that end a sentence, a quote or an emphasis of Markdown. At the end of a candidate, they are not part of the link.
const TRAILING = /[.,:;!?'*_~\u2026\p{Pi}\p{Pf}]/u;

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
    else if (!TRAILING.test(last)) break;
  }
  return end;
}

/**
 * This function finds the web links of a plain text: each URL that starts with `http://` or `https://`.
 *
 * - A link ends at white space, `<`, `>`, `"` or a backtick. It also ends at the punctuation of Chinese and Japanese, for example
 *   at an ideographic full stop, because these languages write no space after it.
 * - The punctuation of a sentence after a link is not part of it: `.`, `,`, `:`, `;`, `!`, `?`, `'`, `*`, `_` and `~`.
 *   The ellipsis `…` and a typographic quote are not part of it too.
 *   So "Open https://example.com/a." gives the link `https://example.com/a`.
 * - A closing bracket `)`, `]` or `}` at the end is part of the link only when the link has its opening bracket. So
 *   "(https://example.com/a)" gives `https://example.com/a`, and `https://example.com/Kind_(type)` keeps its `)`.
 * - A link needs a character after `//`. The scheme can have capital letters.
 *
 * The rules start from the extended autolinks of GitHub Flavored Markdown, for plain text. There are four differences. A link
 * with no scheme, as `www.example.com`, is not a link. The brackets `]` and `}` have the rule of `)`. An entity reference at the end,
 * as `&amp;`, loses only its semicolon. The typographic signs end a link. The function does not check the URL: it finds the text of each link. The indexes are UTF-16 indexes, as in `slice`.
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
