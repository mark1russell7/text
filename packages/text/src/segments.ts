/**
 * This internal module has the segmenters of the package and the scripts with no spaces. A segmenter is costly to make, so the
 * module makes each one time, at its first use.
 */

const segmenters = new Map<string, Intl.Segmenter>();

/**
 * This function gives the segmenter of a granularity. The rules of a word can change with the locale, and the rules of a grapheme do not.
 *
 * @param granularity - The parts of the segmenter.
 * @param locale - The locale. The default is the locale of the runtime.
 * @returns The segmenter. Each call with the same values gives the same one.
 */
export function segmenterOf(granularity: "grapheme" | "word", locale?: string): Intl.Segmenter {
  const key = `${locale ?? ""}/${granularity}`;
  let segmenter = segmenters.get(key);
  if (segmenter === undefined) segmenters.set(key, (segmenter = new Intl.Segmenter(locale, { granularity })));
  return segmenter;
}
