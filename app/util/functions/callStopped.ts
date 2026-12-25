import type { CallOutcome } from "../../api/practiceActivities/callOutcome";

/** "calls_down": given back, and our side has now failed more than once in a row. */
export type StoppedState = CallOutcome | "checking" | "calls_down";

export interface StoppedCall {
  title: string;
  body: string;
  /** The call is still theirs, so they can dial again from here. */
  canTryAgain: boolean;
  /** Trying again is not the best next step, so practice is offered first. */
  practiseFirst?: boolean;
}

/**
 * What to say when a call stopped (master plan 13c). It answers the one
 * question they have: do I still have my call?
 */
export function stoppedCall(outcome: StoppedState): StoppedCall {
  const title = "The call stopped";
  if (outcome === "calls_down") {
    return {
      title: "Calls are not working",
      body: "Your call is saved. Try again later.",
      canTryAgain: true,
      practiseFirst: true,
    };
  }
  if (outcome === "given_back") return { title, body: "Your call is still here.", canTryAgain: true };
  if (outcome === "used") return { title, body: "This call counts as used.", canTryAgain: false };
  if (outcome === "checking") return { title, body: "Checking your call.", canTryAgain: false };
  return { title, body: "We are still checking your call. Look again in a few minutes.", canTryAgain: false };
}

let ourFailures = 0;

/**
 * One failure is often a one-off, so the first says only that the call stopped.
 * From the second in a row the problem is ours, and we say so. Kept outside the
 * screen, so going back and opening it again does not start the count over.
 */
export function afterOurFailure(outcome: CallOutcome): StoppedState {
  if (outcome !== "given_back") return outcome;
  ourFailures += 1;
  return ourFailures > 1 ? "calls_down" : outcome;
}

/** A call that really worked. The next failure is a first one again. */
export function callWorked(): void {
  ourFailures = 0;
}

export interface EndMessage<Reason> {
  reason: Reason | null;
  stopped: StoppedState | null;
}

/**
 * What the message box shows. While it fades out both values are already empty,
 * so it keeps the last ones. A new message never keeps a part of the one before:
 * after a dropped call is finished and given back, "dropped" must be gone.
 */
export function endMessage<Reason>(last: EndMessage<Reason>, now: EndMessage<Reason>): EndMessage<Reason> {
  return now.reason !== null || now.stopped ? now : last;
}
