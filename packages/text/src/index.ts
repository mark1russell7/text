/**
 * The entry of `@mark1russell7/text`: plain text helpers. The first group is the escapes for HTML, attributes, regular
 * expressions, Markdown and GitHub Actions workflow commands. The other groups are the English word forms, a word
 * search and the text of a thrown value.
 *
 * The entry `@mark1russell7/text/redact` removes secrets from a text, and the entry
 * `@mark1russell7/text/order` has two orders of texts. The entry `@mark1russell7/text/english` adds the list join `listOf`.
 * The entry `@mark1russell7/text/search` adds a ranked search with TF-IDF. The entry `@mark1russell7/text/shell` has the
 * escape of a POSIX shell word.
 */
export { countOf } from "./english.ts";
export { ERROR_CHAIN_DEPTH, errorChain, errorMessage } from "./error.ts";
export { escapeAttribute, escapeHtml, escapeMarkdown, escapeRegExp, escapeWorkflowData, escapeWorkflowProperty } from "./escape.ts";
export { searchKey, wordSearch } from "./search.ts";
