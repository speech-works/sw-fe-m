import { Cut, Part, Step, YOUR_WORD } from "./cuts";

/** What you tapped, by name. Lives as long as the screen and is saved nowhere. */
export type Picks = Record<string, number>;

/** The step with your own words in it, or null when it has nothing to say without them. */
export function yours(step: Step, picks: Picks): Step | null {
  const i = step.of === undefined ? undefined : picks[step.of];
  const mine =
    i === undefined
      ? step
      : {
          ...step,
          say: step.says?.[i] ?? step.say,
          cue: step.cues?.[i] ?? step.cue,
        };
  return mine.say || mine.do || mine.ask ? mine : null;
}

/** Everything to do where this cut stops. Empty: the video goes straight on. */
export const stepsOf = (cut: Cut, picks: Picks): Step[] =>
  [cut, ...(cut.then ?? [])].flatMap((step) => yours(step, picks) ?? []);

/** Something to say, to do, or to choose for later. Other questions belong to the whole video. */
const isPractice = (step: Step) =>
  !!(step.say || step.do || step.says || step.ask?.keep);

/** The short version: only your turns, each with the sentence that leads to it. */
export const justPractice = (parts: Part[]): Part[] =>
  parts
    .map((part) => ({
      ...part,
      segs: part.segs
        .filter((cut) => [cut, ...(cut.then ?? [])].some(isPractice))
        .map((cut) => ({ ...cut, a: cut.from ?? cut.a })),
    }))
    .filter((part) => part.segs.length > 0)
    .map((part, i) => (i === 0 ? { ...part, title: "Just practice" } : part));

/** Where the end should show your pick and not the longest thing you said. */
const LAST: Record<string, { name: string; of: string; words: string[] }> = {
  HIERARCHY_EXPOSURE: {
    name: "Your first rung",
    of: "rung",
    words: ["Order in a shop", "Call a stranger", "Read aloud, alone"],
  },
};

/** One thing of yours for the end. Words from different moments make no sense in one line. */
export function lastWords(
  techniqueId: string,
  parts: Part[],
  picks: Picks,
): { name: string; words: string } {
  const last = LAST[techniqueId];
  if (last && picks[last.of] !== undefined)
    return { name: last.name, words: last.words[picks[last.of]] };
  const words = parts
    .flatMap((part) => part.segs)
    .flatMap((cut) => stepsOf(cut, picks))
    .map((step) => (step.open ? "" : (step.say ?? "")))
    // "..." waits for words of your own, so alone it says nothing.
    .filter((said) => said !== YOUR_WORD && !said.endsWith("..."))
    .reduce((best, said) => (said.length > best.length ? said : best), "");
  return { name: "Your words", words };
}
