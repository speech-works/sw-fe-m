/**
 * Which buttons the practice ending shows (founder pick, 23 Dec 2026: "all
 * options based on user's state"). Pure, so every state can be tested.
 *
 * One orange button first, then only what fits this person right now:
 *   ask the server first   "wait": an empty place, so the others never jump
 *   no buddy               invite one
 *   has a buddy            share this session, until it is shared
 *   no reminder set        set one
 * Inside a program there is only the way back to the day.
 */
export type DoneAction = "explore" | "home" | "done" | "day" | "share" | "invite" | "reminder" | "wait";

export interface DoneState {
  isAborted: boolean;
  inProgram: boolean;
  fromMoodCheck: boolean;
  /** The screen that opened this one says where "Done" goes. */
  hasOnDone: boolean;
  /** null: not known yet. */
  hasBuddy: boolean | null;
  /** There is a finished activity that can be shared. */
  canShare: boolean;
  hasShared: boolean;
  /** A reminder that will still ring. */
  hasReminder: boolean;
}

export function doneActions(s: DoneState): { main: DoneAction; extras: DoneAction[] } {
  if (s.fromMoodCheck) return { main: "home", extras: ["explore"] };
  if (s.inProgram) return { main: "day", extras: [] };

  const extras: DoneAction[] = [];
  if (!s.isAborted) {
    if (s.hasBuddy === null) extras.push("wait");
    else if (!s.hasBuddy) extras.push("invite");
    else if (s.canShare && !s.hasShared) extras.push("share");
  }
  if (!s.hasReminder) extras.push("reminder");
  return { main: s.hasOnDone ? "done" : "explore", extras };
}
