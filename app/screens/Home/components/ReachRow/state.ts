import { ProgramGoal, ReachSummary } from "../../../../api/programGoals/types";
import { formatPlannedDay } from "../../../Programs/GoalsReport/labels";

/**
 * How bright the row is, and whether it is lit at all.
 *
 * ── THE LIGHT HAS TO EARN ITS WAY ON ───────────────────────────────────────
 * A halo is a celebration, and most of the states below are not celebrations.
 * A green glow over "you have done none of them yet" is the app being pleased
 * with itself at somebody's expense.
 *
 * So the rule is: the halo appears only when something was actually DONE, and
 * strengthens when everything was. Its absence is a signal too.
 *
 * `warm` is the one exception. A program still running has nothing to
 * celebrate and nothing to apologise for, so it takes the brand hue rather than
 * the success one: the row reads as live without claiming an outcome.
 */
export type ReachGlow = "none" | "warm" | "on" | "strong";

export interface ReachRowState {
  /** Which case this is. Only for tests and analytics; nothing renders it. */
  kind:
    | "empty"
    | "running"
    | "none_done"
    | "planned"
    | "some_done"
    | "all_done"
    | "predictions"
    | "no_need";
  eyebrow: string;
  /** The big line. Their sentence, except in the two states that have none. */
  said: string;
  /** One short line under the dots. Empty when the state carries a button. */
  sub: string;
  glow: ReachGlow;
  /** One dot per goal, filled for done. Empty past the point they stop counting. */
  dots: { total: number; done: number };
  /** The empty state is the only one that asks for anything. */
  cta: string | null;
}

/**
 * The last count you can read without counting.
 *
 * Beads are a picture of a SEQUENCE — this one, then this one, then the plain
 * knob where the next goes — and that reading survives about six. Past it the
 * eye stops seeing an order and starts seeing texture, and the row has to be
 * counted rather than glanced at, which is the one job it exists to save you.
 *
 * So past this the same material becomes one continuous bar. Not a different
 * idea: the identical track colour, the identical hue rule, drawn as a length
 * instead of as parts.
 */
export const MAX_DOTS = 6;

const goalText = (g: ProgramGoal | null): string => g?.text ?? "";

/**
 * True when the row would only repeat the plan card below it. The card has the
 * same words and the answer buttons, so the row stands down while the card is
 * showing. Once the card is dismissed for the day, the row is back.
 */
export function rowRepeatsPlanCard(
  summary: ReachSummary | null,
  cardShowing: boolean,
): boolean {
  return (
    cardShowing &&
    summary?.oldestWaiting?.report === "PLANNED" &&
    resolveReachRow(summary)?.kind === "planned"
  );
}

/**
 * ===========================================================================
 * ONE FUNCTION, NINE STATES
 * ---------------------------------------------------------------------------
 * Kept out of the component because the states are the hard part, not the
 * markup: which of them may be lit, which may print a count, and which two have
 * no sentence to show at all. All of that is testable here and invisible in a
 * screenshot.
 *
 * ── WORDS THAT NEVER APPEAR ────────────────────────────────────────────────
 * complete, progress, achievement, streak, score, percent, well done. Counts
 * are written out ("Two done"), never as ratios or percentages: these are real
 * conversations somebody had, not a checklist reaching sixty-seven per cent.
 * ===========================================================================
 */
export function resolveReachRow(
  summary: ReachSummary | null,
): ReachRowState | null {
  if (!summary) return null;

  const { total, done, waiting, predictions } = summary;

  // 0 · Every goal answered "No need". They are left out of `total`, so
  // without this the row would read as never set and offer the explainer.
  if (total === 0 && (summary.noNeed ?? 0) > 0) {
    return {
      kind: "no_need",
      eyebrow: "REACH",
      said: "You decided none of these need doing",
      sub: "Nothing on your list is waiting.",
      glow: "none",
      dots: { total: 0, done: 0 },
      cta: null,
    };
  }

  // 1 · Never set one. The only state that explains instead of reporting, and
  // the only one with a button. No count: zero of zero is not worth printing.
  if (total === 0) {
    return {
      kind: "empty",
      eyebrow: "REACH",
      said: "What you want to do outside the app",
      sub: "",
      glow: "none",
      dots: { total: 0, done: 0 },
      cta: "See how it works",
    };
  }

  // 2 · Fears, not deeds, and nothing else to go on.
  //
  // Checked before everything below because this person looks empty to every
  // other test: no done deed, nothing waiting, nothing unreported. No green and
  // no praise either — nothing here was done, so the row points at the record.
  if (predictions === total && !summary.latestDone && !summary.oldestWaiting) {
    return {
      kind: "predictions",
      eyebrow: "WHAT YOU EXPECTED",
      said: `You named ${countWord(total)} things you were afraid of`,
      sub: "See what actually happened",
      glow: "none",
      dots: { total: 0, done: 0 },
      cta: null,
    };
  }

  // The beads are DEEDS. The server's `total` also counts predictions, and a
  // prediction can never be "done" (FULL on one means the fear came true), so a
  // bead for each would stay empty for good and "all done" could never show.
  // One Breaking Thought Traps run would leave three dead slots on the row.
  const deeds = Math.max(total - (predictions ?? 0), 0);

  // 3 · Everything they named, done.
  if (done > 0 && done >= deeds) {
    return {
      kind: "all_done",
      eyebrow: deeds === 1 ? "YOU DID IT" : `ALL ${countWord(deeds).toUpperCase()}`,
      said: goalText(summary.latestDone),
      sub: "Everything you set out to do.",
      glow: "strong",
      dots: { total: deeds, done },
      cta: null,
    };
  }

  // 4 · Some done.
  if (done > 0) {
    return {
      kind: "some_done",
      eyebrow: "YOU DID THIS",
      said: goalText(summary.latestDone),
      sub: subForSomeDone(done, deeds),
      glow: "on",
      dots: { total: deeds, done },
      cta: null,
    };
  }

  // 5 · Answered, and none of them done.
  //
  // The state that decides whether anybody trusts this feature. No glow, no
  // count, and the only sentence is permission. "Not yet" is a state, not a
  // debt, and the app has to behave as though it believes that.
  //
  // A plan is the exception: they picked a day, so the row says the day.
  // `oldestWaiting` puts a plan whose day has come first, and leaves out plans
  // still ahead, which `nextPlanned` carries instead.
  const plan =
    summary.oldestWaiting?.report === "PLANNED"
      ? summary.oldestWaiting
      : !summary.oldestWaiting
        ? summary.nextPlanned ?? null
        : null;
  if (waiting > 0 && plan) {
    const due = plan === summary.oldestWaiting;
    return {
      kind: "planned",
      eyebrow: due
        ? "YOUR PLAN FOR TODAY"
        : `PLANNED FOR ${formatPlannedDay(plan.plannedFor).toUpperCase()}`,
      said: goalText(plan),
      sub: due ? "Today is the day you picked." : "You get a reminder that morning.",
      glow: "none",
      // No beads: an empty track under a plan reads as a score of zero.
      dots: { total: 0, done: 0 },
      cta: null,
    };
  }

  if (waiting > 0) {
    return {
      kind: "none_done",
      eyebrow: "STILL ON YOUR LIST",
      said: goalText(summary.oldestWaiting),
      sub: "No rush. They stay here.",
      glow: "none",
      dots: { total: deeds, done: 0 },
      cta: null,
    };
  }

  // 6 · Set, and the program is still running. Nothing answered yet, so the
  // light is the brand hue: live, but claiming nothing.
  return {
    kind: "running",
    eyebrow: "ON YOUR LIST",
    said: goalText(summary.oldestUnreported),
    sub: "You named these before you started.",
    glow: "warm",
    dots: { total: deeds, done: 0 },
    cta: null,
  };
}

/**
 * THE LINE STOPPED COUNTING WHEN THE BEADS STARTED.
 *
 * It used to read "Two done. One still on your list." — which is exactly what
 * the row of beads above it now shows, one filled circle at a time. Two things
 * saying the same number is one of them wasted.
 *
 * So the sentence does the job the beads cannot: it says how to feel about
 * them. The count is a picture; this is the tone.
 */
function subForSomeDone(done: number, total: number): string {
  // The first one carries more than the rest, and saying so is the only
  // encouragement here that is true of everybody: for people whose problem is
  // avoidance, starting IS the expensive part.
  if (done === 1) return "The first one is the hardest.";
  if (done === total) return "Everything you set out to do.";
  return "They keep. Take your time.";
}

const WORDS = [
  "no",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];

/** Small numbers read better as words in a sentence. Past ten, use the figure. */
export function countWord(n: number): string {
  return WORDS[n] ?? String(n);
}

