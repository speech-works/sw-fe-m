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
      message: "If you discard it, it will not count.",
      stay: "Save & Finish",
      leave: "Discard",
    };
  }
  return {
    canSave: false,
    title: "Leave without saving?",
    message: work ? `Practice for 1 minute or ${work.name === "reply" ? "send" : "make"} 1 ${work.name} to save it.` : "Practice for 1 minute to save it.",
    stay: "Keep practicing",
    leave: "Leave",
  };
}
