/**
 * The goal harness: one question a program asks before it starts, and the
 * report it will not close without.
 *
 * Every field here is server-owned. The app renders the copy it is given and
 * never composes a question, a verb or a button label of its own.
 */

/**
 * What the user said happened to one goal. Labels come from `reportStyle`.
 * NO_NEED ("No need") is offered by `did_it_no_need` and `did_it_planned`,
 * and closes the goal. PLANNED ("Planned", with a day in `plannedFor`) is
 * offered only by `did_it_planned` (The Art of Disclosure). It keeps the goal
 * open; Home waits for that day, and the server sends a reminder on it.
 */
export type GoalReport = "FULL" | "PARTIAL" | "NONE" | "NO_NEED" | "PLANNED";

/**
 * "deed" for the eight programs that ask what somebody will do.
 * "prediction" for the one that asks what they are afraid will happen.
 */
export type GoalAnswerType = "deed" | "prediction";

/**
 * Which labels the report screen shows. See REPORT_LABELS. `did_it_no_need`
 * is `did_it` plus a fourth answer, "No need" (Art of Disclosure and Hard
 * Conversations).
 */
export type GoalReportStyle =
  | "did_it"
  | "did_it_no_need"
  | "did_it_planned"
  | "still_true"
  | "came_true";

export interface GoalHarness {
  /** The question, exactly as written. Never edited on the device. */
  question: string;
  /** Wraps the answer: "Call {}" plus "the landlord" is "Call the landlord". */
  verb: string;
  /** One word for what they are naming. Drives the cue rule. */
  noun: string;
  /** How many answers. 3 everywhere except Word Swap, which asks 5. */
  count: number;
  /** Tappable examples above the keyboard. Without them the field is blank. */
  cues: string[];
  placeholder: string;
  /** "Which call would you make first?" Their order, never ours. */
  orderPrompt: string;
  /** Shown in grey under the middle report button. */
  smallerExample: string;
  reportPrompt: string;
  reportStyle: GoalReportStyle;
  answerType: GoalAnswerType;
  version: number;
  /** The end-of-day "Did any of these happen?" chips show from this day on. */
  logFromDay?: number;
}

export interface ProgramGoal {
  id: string;
  /** What the user typed, exactly. */
  noun: string;
  /** What they committed to: verb and noun already joined by the server. */
  text: string;
  rank: number;
  report: GoalReport | null;
  reportedAt: string | null;
  closedAt: string | null;
  answerType: GoalAnswerType;
  reportStyle: GoalReportStyle;
  /**
   * The day picked with a PLANNED answer, "YYYY-MM-DD" on the user's own
   * calendar. Null otherwise. Optional because older servers do not send it.
   */
  plannedFor?: string | null;
}

export interface ProgramGoalState {
  /** Null when the program deliberately asks nothing. */
  harness: GoalHarness | null;
  runIndex: number;
  goals: ProgramGoal[];
  /** Ask the three screens. True only before the first module is finished. */
  needsAsk: boolean;
  /** Show the report gate. True only once the work is done. */
  needsReport: boolean;
}

export interface GoalBlock {
  packId: string;
  packTitle: string;
  /**
   * Opens the program and picks its cover. Optional because older servers do
   * not send it; without it the title is plain text.
   */
  catalogKey?: string | null;
  /** When they named these: the run's first goal. Optional, as above. */
  startedAt?: string | null;
  question: string;
  goals: ProgramGoal[];
}

/** Four counts and one sentence. The Home row, and nothing more. */
export interface ReachSummary {
  /** Every goal ever named, across programs and reruns, except "No need". */
  total: number;
  /**
   * Goals answered "No need": decided against, so closed and left out of
   * `total`. Optional because older servers do not send it.
   */
  noNeed?: number;
  /**
   * Deeds they said they did. NEVER predictions: FULL on a prediction means the
   * feared thing happened, and that is not an achievement.
   */
  done: number;
  /** Answered, but not finished. These keep surfacing. */
  waiting: number;
  /**
   * How many were PREDICTIONS rather than deeds. A person whose only program
   * collected fears has no done deed, nothing waiting and nothing unreported,
   * so this is the only thing that separates them from somebody who has never
   * set a goal at all.
   */
  predictions: number;
  /** The newest thing they did, in their own words. */
  latestDone: ProgramGoal | null;
  /** Shown instead when nothing is done yet, so the row is never empty. */
  oldestWaiting: ProgramGoal | null;
  /**
   * The nearest plan whose day has not come yet. `oldestWaiting` leaves these
   * out until their day. Optional because older servers do not send it.
   */
  nextPlanned?: ProgramGoal | null;
  /**
   * The last fallback: a goal from a program still running.
   *
   * For the passive record ROW only. The waiting CARD, which asks "did you do
   * it?", must never use this: that question against a goal on day 2 asks about
   * work the program has not reached yet.
   */
  oldestUnreported: ProgramGoal | null;
}
