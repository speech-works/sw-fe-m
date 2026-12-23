/**
 * What the box says when someone leaves an unfinished practice (founder pick,
 * 23 Dec 2026). A practice counts after 1 minute, or as soon as they made
 * something. Before that, opening and closing one must not count as a day.
 */
export interface PracticeWork {
  /** "recording", "reply": what one of them is called. */
  name: string;
  done: boolean;
}

export interface LeaveQuestion {
  canSave: boolean;
  title: string;
  message: string;
  /** The orange button, and the quiet one under it. */
  stay: string;
  leave: string;
}

export const COUNTS_AFTER_MS = 60_000;

export function leaveQuestion(practisedMs: number, work?: PracticeWork): LeaveQuestion {
  if (practisedMs >= COUNTS_AFTER_MS || work?.done) {
    return {
      canSave: true,
      title: "Save this practice?",
      message: "You haven't finished this practice yet. Save your progress to keep it, or discard this attempt.",
      stay: "Save & Finish",
      leave: "Discard",
    };
  }
  return {
    canSave: false,
    title: "Leave this practice?",
    message: work ? `It counts after 1 minute or 1 ${work.name}.` : "It counts after 1 minute.",
    stay: "Keep practicing",
    leave: "Leave",
  };
}
