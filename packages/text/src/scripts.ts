/** This internal module has the scripts that put no space between two words. */

/** A character of a script with no spaces. The word segmenter finds the words of such a text. */
export const UNSPACED: RegExp = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
