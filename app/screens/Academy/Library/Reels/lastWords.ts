import { Part, YOUR_WORD } from "./cuts";

/** For the end: only the longest thing you said. Words from different moments make no sense in one line. */
export const lastWords = (parts: Part[]) =>
  parts
    .flatMap((p) => p.segs)
    .flatMap((s) => [s, ...(s.then ?? [])])
    .map((s) => s.say ?? "")
    // "..." waits for words of your own, so alone it says nothing.
    .filter((words) => words !== YOUR_WORD && !words.endsWith("..."))
    .reduce((best, words) => (words.length > best.length ? words : best), "");
