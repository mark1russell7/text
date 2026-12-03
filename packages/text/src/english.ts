/**
 * This module has the English word forms: a count with a noun, a list of parts, the age of a time and a duration. It is
 * the entry `@mark1russell7/text/english`. The root entry has only `countOf`.
 */

/**
 * This function gives a count with a noun, for example "1 site" or "1,024 sites". Only the count 1 takes the singular
 * noun. Each other count takes the plural noun, also 0 and -1. The count has the digit groups of English and at most
 * three decimal places.
 *
 * @param count - The number of things.
 * @param noun - The singular noun.
 * @param plural - The plural noun. The default is the singular noun with the letter "s" at the end.
 * @returns The count, a space and the noun.
 */
export function countOf(count: number, noun: string, plural = `${noun}s`): string {
  return `${count.toLocaleString("en")} ${count === 1 ? noun : plural}`;
}

/** The options of `listOf`. */
export interface ListOptions {
  /** The word before the last part. The default is "and". */
  readonly conjunction?: string;
  /** With true, a comma also goes before the conjunction in a list of three parts or more. The default is false. */
  readonly serialComma?: boolean;
}

/**
 * This function joins the parts into an English list, for example "a", "a and b" or "a, b and c". A comma and a space go
 * between the parts, and the conjunction goes before the last part. No part gives an empty text. The parts do not change.
 *
 * @param parts - The parts of the list, in their order.
 * @param options - The conjunction and the serial comma.
 * @returns The list as one text.
 */
export function listOf(parts: readonly string[], options: ListOptions = {}): string {
  const { conjunction = "and", serialComma = false } = options;
  if (parts.length < 2) return parts[0] ?? "";
  const comma = serialComma && parts.length > 2 ? "," : "";
  return `${parts.slice(0, -1).join(", ")}${comma} ${conjunction} ${parts[parts.length - 1]}`;
}

/** The milliseconds of one minute. */
const MINUTE_MS = 60_000;

/** The most hours that `agoOf` gives. A longer age is a count of days. */
const MOST_HOURS = 47;

/**
 * This function gives the age of a time in words, for example "just now", "5 min ago", "3 h ago" or "2 days ago". It
 * counts whole minutes. An age of less than 1 minute is "just now", and an age of less than 1 hour is a count of
 * minutes. An age of up to 47 hours is a count of hours, and a longer age is a count of days. A time after `now` is
 * "just now", because a clock of a different computer can be early. A time that is not a finite number gives an empty
 * text.
 *
 * @param then - The time, in milliseconds since 1970.
 * @param now - The time of the reader, in milliseconds since 1970.
 * @returns The age in words.
 */
export function agoOf(then: number, now: number): string {
  if (!Number.isFinite(then) || !Number.isFinite(now)) return "";
  const minutes = Math.floor(Math.max(0, now - then) / MINUTE_MS);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes.toLocaleString("en")} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours <= MOST_HOURS) return `${hours.toLocaleString("en")} h ago`;
  return `${countOf(Math.floor(hours / 24), "day")} ago`;
}

/** The units of `durationOf`, the largest first, in seconds. */
const DURATION_UNITS: readonly (readonly [seconds: number, unit: (count: number) => string])[] = [
  [86_400, (count) => countOf(count, "day")],
  [3_600, (count) => `${count.toLocaleString("en")} h`],
  [60, (count) => `${count.toLocaleString("en")} min`],
  [1, (count) => `${count.toLocaleString("en")} s`],
];

/**
 * This function gives a duration in words, for example "45 s", "3 min 12 s", "2 h 5 min" or "3 days 4 h". It counts
 * whole seconds. It gives the largest unit and the next unit, and it drops the next unit when its count is 0. A
 * duration of up to 47 hours is a count of hours, as in `agoOf`, and a longer duration is a count of days. A duration
 * of less than 1 second is "0 s", and a negative duration is "0 s" too. A duration that is not a finite number gives
 * an empty text.
 *
 * @param ms - The duration, in milliseconds.
 * @returns The duration in words.
 */
export function durationOf(ms: number): string {
  if (!Number.isFinite(ms)) return "";
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  const at = seconds >= (MOST_HOURS + 1) * 3_600 ? 0 : DURATION_UNITS.findIndex(([size]) => size < 86_400 && seconds >= size);
  const unit = DURATION_UNITS[at];
  if (unit === undefined) return "0 s";
  const [size, words] = unit;
  const head = words(Math.floor(seconds / size));
  const next = DURATION_UNITS[at + 1];
  if (next === undefined) return head;
  const rest = Math.floor((seconds % size) / next[0]);
  return rest === 0 ? head : `${head} ${next[1](rest)}`;
}
