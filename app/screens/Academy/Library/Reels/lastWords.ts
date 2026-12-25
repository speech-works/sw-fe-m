import { Part, YOUR_WORD } from "./cuts";

/** For the end: only the longest thing you said. Words from different moments make no sense in one line. */
export const lastWords = (parts: Part[]) =>
  parts
    .flatMap((p) => p.segs)
    .map((s) => s.say ?? "")
    .filter((words) => words !== YOUR_WORD)
    .reduce((best, words) => (words.length > best.length ? words : best), "");
